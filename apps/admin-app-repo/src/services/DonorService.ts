import { get, patch, post } from './RestClient';
import { API_ENDPOINTS } from '@/utils/API/APIEndpoints';

export const DonorStatus = {
  ACTIVE: 'active',
  ARCHIVED: 'archived',
};

export interface DonorSearchParam {
  registeredDonorName?: string;
  certificateDonorName?: string;
  page?: number;
  limit?: number;
}

export interface DonorPayload {
  registeredDonorName: string;
  certificateDonorName: string;
  image?: string[];
}

export interface DonorUpdatePayload extends Partial<DonorPayload> {
  donorId: string;
}

export const searchDonors = async (data: DonorSearchParam): Promise<any> => {
  try {
    const response = await post(API_ENDPOINTS.donorSearch, data);
    return response?.data;
  } catch (error) {
    console.error('Error searching donors', error);
    throw error;
  }
};

export const readDonor = async (donorId: string): Promise<any> => {
  try {
    const response = await get(
      API_ENDPOINTS.donorRead(encodeURIComponent(donorId))
    );
    return response?.data;
  } catch (error) {
    console.error('Error reading donor', error);
    throw error;
  }
};

export const createDonor = async (data: DonorPayload): Promise<any> => {
  try {
    const response = await post(API_ENDPOINTS.donorCreate, data);
    return response?.data;
  } catch (error) {
    console.error('Error creating donor', error);
    throw error;
  }
};

export const updateDonor = async (data: DonorUpdatePayload): Promise<any> => {
  try {
    const response = await patch(API_ENDPOINTS.donorUpdate, data);
    return response?.data;
  } catch (error) {
    console.error('Error updating donor', error);
    throw error;
  }
};

export const updateDonorStatus = async (data: {
  donorId: string;
  status: string;
}): Promise<any> => {
  try {
    const response = await patch(API_ENDPOINTS.donorStatus, data);
    return response?.data;
  } catch (error) {
    console.error('Error updating donor status', error);
    throw error;
  }
};

/**
 * The API returns `donorLogo` as a JSON-encoded string array
 * (e.g. '["https://.../donor/logo.png"]'); normalise it to string[].
 */
export const parseDonorLogo = (donorLogo: unknown): string[] => {
  if (Array.isArray(donorLogo)) {
    return donorLogo.filter(
      (url): url is string => typeof url === 'string' && url.length > 0
    );
  }
  if (typeof donorLogo !== 'string' || !donorLogo.trim()) {
    return [];
  }
  try {
    return parseDonorLogo(JSON.parse(donorLogo));
  } catch {
    // Plain URL string rather than JSON
    return [donorLogo];
  }
};
