// @ts-nocheck
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DynamicForm from '@/components/DynamicForm/DynamicForm';
import { fetchForm } from '@/components/DynamicForm/DynamicFormCallback';
import { FormContext } from '@/components/DynamicForm/DynamicFormConstant';
import SimpleModal from '@/components/SimpleModal';
import CenteredLoader from '@/components/CenteredLoader/CenteredLoader';
import { showToastMessage } from '@/components/Toastify';
import {
  createDonor,
  parseDonorLogo,
  readDonor,
  updateDonor,
} from '@/services/DonorService';

// S3 folder donor logos are uploaded to (presigned-url `foldername`).
const DONOR_UPLOAD_FOLDER = 'donor';

interface AddEditDonorModalProps {
  open: boolean;
  onClose: () => void;
  isEdit?: boolean;
  /** Donor row from the search API (edit mode); only its donorId is used. */
  editData?: any;
  onSuccess: () => void;
}

interface DonorFormFields {
  donorName?: string;
  certificateDonorName?: string;
  logo?: string;
}

/**
 * Work out which form-API field holds which donor attribute, so the API
 * names (registeredDonorName / certificateDonorName / donorLogo) do not have
 * to match the form's field names:
 *  - logo: the file-upload field
 *  - certificate name: the API key itself, else the field titled "...Certificate..."
 *  - donor name (registeredDonorName): the API key itself, else the remaining text field
 */
const resolveDonorFormFields = (schema: any): DonorFormFields => {
  const properties = schema?.properties ?? {};
  const keys = Object.keys(properties);
  const isCertificate = (key: string) =>
    /certificate/i.test(key) || /certificate/i.test(properties[key]?.title ?? '');

  const logo = keys.find((key) => properties[key]?.field_type === 'file');
  const textKeys = keys.filter((key) => key !== logo);
  const certificateDonorName = textKeys.includes('certificateDonorName')
    ? 'certificateDonorName'
    : textKeys.find(isCertificate);
  const donorName = textKeys.includes('registeredDonorName')
    ? 'registeredDonorName'
    : textKeys.find((key) => key !== certificateDonorName && !isCertificate(key));

  return { donorName, certificateDonorName, logo };
};

const toImageArray = (value: any): string[] => {
  if (Array.isArray(value)) {
    return value.filter(Boolean);
  }
  return value ? [value] : [];
};

const AddEditDonorModal: React.FC<AddEditDonorModalProps> = ({
  open,
  onClose,
  isEdit = false,
  editData,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const [addSchema, setAddSchema] = useState(null);
  const [addUiSchema, setAddUiSchema] = useState(null);
  const [donor, setDonor] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const donorId = editData?.donorId;

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;

    const loadForm = async () => {
      const formUrl = `${process.env.NEXT_PUBLIC_MIDDLEWARE_URL}/form/read?context=${FormContext.donor.context}&contextType=${FormContext.donor.contextType}`;
      const responseForm = await fetchForm([
        {
          fetchUrl: formUrl,
          header: {
            tenantid: localStorage.getItem('tenantId'),
          },
        },
      ]);
      const schema = responseForm?.schema ?? null;
      const uiSchema = responseForm?.uiSchema ?? null;
      if (!schema || !uiSchema) {
        throw new Error('Donor form configuration not found');
      }
      // Point the shared file-upload widget at the donor S3 folder; every
      // other option (formats, limits, required) comes from the form API.
      const { logo } = resolveDonorFormFields(schema);
      if (logo && uiSchema[logo]) {
        uiSchema[logo] = {
          ...uiSchema[logo],
          'ui:options': {
            ...(uiSchema[logo]['ui:options'] ?? {}),
            uploadFolder: DONOR_UPLOAD_FOLDER,
          },
        };
      }
      return { schema, uiSchema };
    };

    // Edit mode: always prefill from the Donor Read API, not the list row.
    const loadDonor = async () => {
      if (!isEdit) {
        return null;
      }
      if (!donorId) {
        throw new Error('Missing donorId');
      }
      const resp = await readDonor(donorId);
      const record = resp?.result;
      if (!record) {
        throw new Error('Donor not found');
      }
      return record;
    };

    const load = async () => {
      try {
        const [form, donorRecord] = await Promise.all([loadForm(), loadDonor()]);
        if (cancelled) {
          return;
        }
        setDonor(donorRecord);
        setAddSchema(form.schema);
        setAddUiSchema(form.uiSchema);
      } catch (error) {
        console.error('Error loading donor form', error);
        if (!cancelled) {
          showToastMessage(t('COMMON.SOMETHING_WENT_WRONG'), 'error');
          onClose();
        }
      }
    };
    load();

    return () => {
      cancelled = true;
    };
  }, [open, isEdit, donorId]);

  const formFields = useMemo(() => resolveDonorFormFields(addSchema), [addSchema]);

  const prefilledFormData = useMemo(() => {
    if (!isEdit || !donor) {
      return {};
    }
    const { donorName, certificateDonorName, logo } = formFields;
    const images = parseDonorLogo(donor.donorLogo);
    return {
      ...(donorName && { [donorName]: donor.registeredDonorName }),
      ...(certificateDonorName && {
        [certificateDonorName]: donor.certificateDonorName,
      }),
      ...(logo && images.length > 0 && { [logo]: images }),
    };
  }, [isEdit, donor, formFields]);

  const handleSubmit = async (cleanedData: any) => {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      const { donorName, certificateDonorName, logo } = formFields;
      // Only uploaded S3 URLs ever reach formData (the widget stores nothing
      // on a failed upload), so this is safe to send as-is.
      const images = logo ? toImageArray(cleanedData[logo]) : [];
      const basePayload = {
        registeredDonorName: cleanedData[donorName]?.trim(),
        certificateDonorName: cleanedData[certificateDonorName]?.trim(),
      };

      if (isEdit) {
        // An unchanged logo stays in formData from the prefill, so it is
        // preserved; an explicitly removed logo is sent as an empty array.
        await updateDonor({
          donorId,
          ...basePayload,
          image: images,
        });
        showToastMessage(t('COMMON.DONOR_UPDATED_SUCCESSFULLY'), 'success');
      } else {
        await createDonor({
          ...basePayload,
          ...(images.length > 0 && { image: images }),
        });
        showToastMessage(t('COMMON.DONOR_CREATED_SUCCESSFULLY'), 'success');
      }
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error saving donor', error);
      showToastMessage(
        error?.response?.data?.params?.errmsg ||
          t('COMMON.SOMETHING_WENT_WRONG'),
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReady = addSchema && addUiSchema && (!isEdit || donor);

  return (
    <SimpleModal
      open={open}
      onClose={onClose}
      showFooter={true}
      primaryText={isEdit ? t('COMMON.UPDATE') : t('COMMON.SUBMIT')}
      primaryDisabled={isSubmitting || !isReady}
      id="dynamic-form-id"
      modalTitle={isEdit ? t('COMMON.UPDATE_DONOR') : t('COMMON.ADD_DONOR')}
      isFullwidth={false}
      modalWidth="60%"
    >
      {isReady ? (
        <DynamicForm
          schema={addSchema}
          uiSchema={addUiSchema}
          FormSubmitFunction={handleSubmit}
          prefilledFormData={prefilledFormData}
          hideSubmit={true}
        />
      ) : (
        <CenteredLoader />
      )}
    </SimpleModal>
  );
};

export default AddEditDonorModal;
