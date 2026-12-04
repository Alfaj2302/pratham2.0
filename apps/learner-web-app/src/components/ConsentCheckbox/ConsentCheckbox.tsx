import {
  Box,
  Checkbox,
  FormControlLabel,
  Typography,
} from '@mui/material';
import { useTranslation } from '@shared-lib';

// Pathways in Education Consent Form and Privacy Notice, one per age group and language:
// /files/pathways_consent_form_{above|below}_18_{language}.pdf
// Add a language code here once both of its PDFs are in public/files.
const CONSENT_FORM_LANGUAGES = ['en', 'hi', 'mr'];
const FALLBACK_CONSENT_FORM_LANGUAGE = 'en';

const getConsentFormUrl = (isMinor: boolean, language: string) => {
  const pdfLanguage = CONSENT_FORM_LANGUAGES.includes(language)
    ? language
    : FALLBACK_CONSENT_FORM_LANGUAGE;
  const ageGroup = isMinor ? 'below_18' : 'above_18';
  return `/files/pathways_consent_form_${ageGroup}_${pdfLanguage}.pdf`;
};

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  // Under 18: consent is given by the parent/legal guardian on the child's behalf
  isMinor: boolean;
};

// Personal data consent shown below the form, styled like the consent on the
// registration Create Account step.
const ConsentCheckbox = ({ checked, onChange, isMinor }: Props) => {
  // language comes from context, so switching it re-renders with the matching PDF
  const { t, language } = useTranslation();
  const beforeLinkText = t(
    isMinor
      ? 'LEARNER_APP.EDIT_PROFILE.PERSONAL_DATA_CONSENT_MINOR_BEFORE_LINK'
      : 'LEARNER_APP.EDIT_PROFILE.PERSONAL_DATA_CONSENT_ADULT_BEFORE_LINK'
  );
  // Most languages finish the sentence after the link, so each age group has its own tail
  const afterLinkText = t(
    isMinor
      ? 'LEARNER_APP.EDIT_PROFILE.PERSONAL_DATA_CONSENT_MINOR_AFTER_LINK'
      : 'LEARNER_APP.EDIT_PROFILE.PERSONAL_DATA_CONSENT_ADULT_AFTER_LINK'
  );
  const consentFormUrl = getConsentFormUrl(isMinor, language);

  return (
    <Box mt={2}>
      <FormControlLabel
        control={
          <Checkbox
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            sx={{ alignSelf: 'flex-start', mt: -1 }}
          />
        }
        label={
          <Typography variant="h3">
            {beforeLinkText}{' '}
            <Typography
              component="span"
              fontWeight="bold"
              color="#0071E3"
              onClick={(e) => {
                // Opening the PDF shouldn't toggle the checkbox
                e.preventDefault();
                window.open(consentFormUrl, '_blank', 'noopener,noreferrer');
              }}
              sx={{ cursor: 'pointer' }}
            >
              {t('LEARNER_APP.EDIT_PROFILE.CONSENT_FORM_AND_PRIVACY_NOTICE')}
            </Typography>
            {/^[.,।]/.test(afterLinkText) ? '' : ' '}
            {afterLinkText}
          </Typography>
        }
        sx={{ alignItems: 'flex-start', mr: 0 }}
      />
    </Box>
  );
};

export default ConsentCheckbox;
