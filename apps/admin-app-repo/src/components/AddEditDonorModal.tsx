// @ts-nocheck
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DynamicForm from '@/components/DynamicForm/DynamicForm';
import { fetchForm } from '@/components/DynamicForm/DynamicFormCallback';
import { FormContext } from '@/components/DynamicForm/DynamicFormConstant';
import SimpleModal from '@/components/SimpleModal';
import CenteredLoader from '@/components/CenteredLoader/CenteredLoader';
import { showToastMessage } from '@/components/Toastify';
import { createDonor, updateDonor } from '@/services/DonorService';

// S3 folder donor logos are uploaded to (presigned-url `foldername`).
const DONOR_UPLOAD_FOLDER = 'donor';

interface AddEditDonorModalProps {
  open: boolean;
  onClose: () => void;
  isEdit?: boolean;
  /** Raw donor row from the search API (edit mode only). */
  editData?: any;
  onSuccess: () => void;
}

/** Name of the form's file-upload field (the donor logo), as sent by the form API. */
const getFileFieldName = (schema: any): string | undefined =>
  Object.keys(schema?.properties ?? {}).find(
    (key) => schema.properties[key]?.field_type === 'file'
  );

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
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    const fetchData = async () => {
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
        showToastMessage(t('COMMON.SOMETHING_WENT_WRONG'), 'error');
        return;
      }
      // Point the shared file-upload widget at the donor S3 folder; every
      // other option (formats, limits, required) comes from the form API.
      const fileField = getFileFieldName(schema);
      if (fileField && uiSchema[fileField]) {
        uiSchema[fileField] = {
          ...uiSchema[fileField],
          'ui:options': {
            ...(uiSchema[fileField]['ui:options'] ?? {}),
            uploadFolder: DONOR_UPLOAD_FOLDER,
          },
        };
      }
      setAddSchema(schema);
      setAddUiSchema(uiSchema);
    };
    fetchData();
  }, [open]);

  const fileFieldName = useMemo(() => getFileFieldName(addSchema), [addSchema]);

  const prefilledFormData = useMemo(() => {
    if (!isEdit || !editData) {
      return {};
    }
    const images = toImageArray(editData.image);
    return {
      registeredDonorName: editData.registeredDonorName,
      certificateDonorName: editData.certificateDonorName,
      ...(fileFieldName && images.length > 0 && { [fileFieldName]: images }),
    };
  }, [isEdit, editData, fileFieldName]);

  const handleSubmit = async (cleanedData: any) => {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      // Only uploaded S3 URLs ever reach formData (the widget stores nothing
      // on a failed upload), so this is safe to send as-is.
      const images = fileFieldName ? toImageArray(cleanedData[fileFieldName]) : [];
      const basePayload = {
        registeredDonorName: cleanedData.registeredDonorName?.trim(),
        certificateDonorName: cleanedData.certificateDonorName?.trim(),
      };

      if (isEdit) {
        // An unchanged logo stays in formData from the prefill, so it is
        // preserved; an explicitly removed logo is sent as an empty array.
        await updateDonor({
          donorId: editData?.donorId,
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

  return (
    <SimpleModal
      open={open}
      onClose={onClose}
      showFooter={true}
      primaryText={isEdit ? t('COMMON.UPDATE') : t('COMMON.SUBMIT')}
      primaryDisabled={isSubmitting || !addSchema}
      id="dynamic-form-id"
      modalTitle={isEdit ? t('COMMON.UPDATE_DONOR') : t('COMMON.ADD_DONOR')}
      isFullwidth={false}
      modalWidth="60%"
    >
      {addSchema && addUiSchema ? (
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
