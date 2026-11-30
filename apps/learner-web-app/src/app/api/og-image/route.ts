import { NextRequest, NextResponse } from 'next/server';

// Content thumbnails are stored with an invalid `Content-Encoding: UTF-8`, which
// strict preview crawlers refuse to decode. Re-serve the bytes from our own
// domain with correct headers; Node's fetch ignores the bogus encoding.

const FALLBACK_IMAGE = '/images/image_ver.png';
const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 8000;

// Suffix allowlist, so this cannot be used as an open proxy to arbitrary hosts.
const ALLOWED_HOST_SUFFIXES = [
  '.prathamdigital.org',
  '.prathamopenschool.org',
  '.amazonaws.com',
];

const isAllowed = (url: URL) =>
  (url.protocol === 'https:' || url.protocol === 'http:') &&
  ALLOWED_HOST_SUFFIXES.some((suffix) =>
    url.hostname.toLowerCase().endsWith(suffix)
  );

export async function GET(request: NextRequest) {
  const fallback = new URL(FALLBACK_IMAGE, request.nextUrl.origin);
  const source = request.nextUrl.searchParams.get('u');
  if (!source) return NextResponse.redirect(fallback);

  let target: URL;
  try {
    target = new URL(source);
  } catch {
    return NextResponse.redirect(fallback);
  }
  if (!isAllowed(target)) return NextResponse.redirect(fallback);

  try {
    const upstream = await fetch(target.toString(), {
      headers: { 'Accept-Encoding': 'identity', Accept: 'image/*' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });

    const type = upstream.headers.get('content-type') ?? '';
    if (!upstream.ok || !type.startsWith('image/')) {
      return NextResponse.redirect(fallback);
    }

    const body = new Uint8Array(await upstream.arrayBuffer());
    if (body.byteLength === 0 || body.byteLength > MAX_BYTES) {
      return NextResponse.redirect(fallback);
    }

    // Deliberately no Content-Encoding: that bad header is what we are stripping.
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Content-Length': String(body.byteLength),
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    });
  } catch {
    return NextResponse.redirect(fallback);
  }
}
