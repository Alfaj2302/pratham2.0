// @ts-nocheck
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { debounce } from 'lodash';
import { Box, Button, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlinedIcon from '@mui/icons-material/UnarchiveOutlined';
import DynamicForm from '@/components/DynamicForm/DynamicForm';
import PaginatedTable from '@/components/PaginatedTable/PaginatedTable';
import CenteredLoader from '@/components/CenteredLoader/CenteredLoader';
import ConfirmationPopup from '@/components/ConfirmationPopup';
import AddEditDonorModal from '@/components/AddEditDonorModal';
import ResetFiltersButton from '@/components/ResetFiltersButton/ResetFiltersButton';
import { showToastMessage } from '@/components/Toastify';
import {
  MasterDonorSearchSchema,
  MasterDonorSearchUISchema,
} from '@/constant/Forms/MasterDonorSearch';
import editIcon from '../../public/images/editIcon.svg';
import Image from 'next/image';
import {
  searchDonors,
  updateDonorStatus,
  DonorStatus,
  parseDonorLogo,
} from '@/services/DonorService';
import {
  pageActionBarSx,
  pageTableSectionSx,
} from '@/utils/filterTableActionsForAcademicYear';

const getDonorLogo = (row: any): string | undefined =>
  parseDonorLogo(row?.donorLogo)[0];

const Donor = () => {
  const { t } = useTranslation();
  const [pageLimit, setPageLimit] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState(0);
  const [prefilledFormData, setPrefilledFormData] = useState({});
  const [response, setResponse] = useState(null);
  const [openModal, setOpenModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [editData, setEditData] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [isStatusUpdating, setIsStatusUpdating] = useState(false);
  const formRef = useRef(null);

  const fetchList = async (data: any) => {
    try {
      const resp = await searchDonors(data);
      setResponse({ result: resp?.result });
    } catch (error) {
      console.error('Error fetching donor list', error);
      showToastMessage(t('COMMON.SOMETHING_WENT_WRONG'), 'error');
      setResponse({ result: { data: [], total: 0 } });
    }
  };

  useEffect(() => {
    if (response?.result?.total !== 0) {
      void searchData(prefilledFormData, 0);
    }
  }, [pageLimit]);

  const debouncedGetList = useCallback(
    debounce((data) => {
      void fetchList(data);
    }, 1000),
    []
  );

  const searchData = async (formData: any = {}, newPage = 0) => {
    const registeredDonorName = formData?.registeredDonorName?.trim();

    setCurrentPage(newPage);
    setResponse(null);

    // Only send the name filter when the user has typed something.
    const data = {
      ...(registeredDonorName && { registeredDonorName }),
      page: newPage + 1,
      limit: pageLimit,
    };

    if (registeredDonorName) {
      debouncedGetList(data);
    } else {
      debouncedGetList.cancel();
      await fetchList(data);
    }
  };

  const SubmitaFunction = async (formData: any) => {
    setPrefilledFormData(formData);
    await searchData(formData, 0);
  };

  const updatedUiSchema = {
    ...MasterDonorSearchUISchema,
    'ui:submitButtonOptions': {
      norender: true,
    },
  };

  const handlePageChange = (newPage: number) => {
    void searchData(prefilledFormData, newPage);
  };

  const handleRowsPerPageChange = (newRowsPerPage: number) => {
    setPageLimit(newRowsPerPage);
  };

  const refreshList = () => {
    void searchData(prefilledFormData, currentPage);
  };

  const handleAddNew = () => {
    setIsEdit(false);
    setEditData(null);
    setOpenModal(true);
  };

  const handleEdit = (row: any) => {
    setIsEdit(true);
    setEditData(row);
    setOpenModal(true);
  };

  const isArchived = (row: any) => row?.status === DonorStatus.ARCHIVED;

  const handleConfirmStatusChange = async () => {
    if (!statusTarget || isStatusUpdating) {
      return;
    }
    const nextStatus = isArchived(statusTarget)
      ? DonorStatus.ACTIVE
      : DonorStatus.ARCHIVED;
    setIsStatusUpdating(true);
    try {
      await updateDonorStatus({
        donorId: statusTarget.donorId,
        status: nextStatus,
      });
      showToastMessage(
        nextStatus === DonorStatus.ARCHIVED
          ? t('COMMON.DONOR_ARCHIVED_SUCCESSFULLY')
          : t('COMMON.DONOR_RESTORED_SUCCESSFULLY'),
        'success'
      );
      refreshList();
    } catch (error) {
      console.error('Error updating donor status', error);
      showToastMessage(t('COMMON.SOMETHING_WENT_WRONG'), 'error');
    } finally {
      setIsStatusUpdating(false);
      setStatusTarget(null);
    }
  };

  const columns = [
    {
      keys: ['image'],
      label: t('MASTER.DONOR_LOGO'),
      minWidth: 100,
      render: (row) => {
        const logo = getDonorLogo(row);
        return logo ? (
          <Box
            component="img"
            src={logo}
            alt={row.registeredDonorName}
            sx={{ width: 48, height: 48, objectFit: 'contain' }}
          />
        ) : (
          '-'
        );
      },
    },
    {
      keys: ['registeredDonorName'],
      label: t('MASTER.DONOR_NAME'),
      minWidth: 200,
      render: (row) => row.registeredDonorName,
    },
    {
      keys: ['certificateDonorName'],
      label: t('MASTER.CERTIFICATE_DONOR_NAME'),
      minWidth: 200,
      render: (row) => row.certificateDonorName,
    },
    {
      keys: ['status'],
      label: t('COMMON.STATUS'),
      minWidth: 100,
      render: (row) => (
        <Typography
          component="span"
          variant="body2"
          sx={{ color: isArchived(row) ? 'error.main' : 'success.main' }}
        >
          {isArchived(row) ? t('COMMON.ARCHIVED') : t('COMMON.ACTIVE')}
        </Typography>
      ),
    },
  ];

  const actionIconSx = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: '10px',
  };

  const actions = [
    {
      icon: (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: '10px',
          }}
          title={t('COMMON.EDIT')}
        >
          <Image src={editIcon} alt="" />
        </Box>
      ),
      callback: handleEdit,
      show: (row: any) => !isArchived(row),
    },
    {
      icon: (
        <Box sx={actionIconSx} title={t('COMMON.ARCHIVE')}>
          <ArchiveOutlinedIcon color="error" />
        </Box>
      ),
      callback: (row: any) => setStatusTarget(row),
      show: (row: any) => !isArchived(row),
    },
    {
      icon: (
        <Box sx={actionIconSx} title={t('COMMON.RESTORE')}>
          <UnarchiveOutlinedIcon color="success" />
        </Box>
      ),
      callback: (row: any) => setStatusTarget(row),
      show: (row: any) => isArchived(row),
    },
  ];

  return (
    <>
      <Box display={'flex'} flexDirection={'column'} gap={2}>
        {/* Search + actions: one row from md (900px) up, stacked below it. */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'stretch', md: 'center' },
            gap: 2,
            mt: 2
          }}
        >
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              // DynamicForm hardcodes Grid item xs={12} md={4} lg={3} per
              // field; override so the single search field is full width
              // below md (900px) and capped at 350px from md up.
              '& .MuiGrid-item': {
                flexBasis: '100%',
                maxWidth: { xs: '100%', md: '350px' },
                // Drop DynamicForm's mb:-40px / spacing padding and RJSF's
                // inline marginBottom so the box is exactly the field's
                // height and centres against the buttons.
                padding: '0 !important',
                marginBottom: '0 !important',
              },
              // Grid spacing's negative margins and RJSF's inline marginTop.
              '& .MuiGrid-container': {
                margin: '0 !important',
                width: '100% !important',
              },
            }}
          >
            <DynamicForm
              schema={MasterDonorSearchSchema}
              uiSchema={updatedUiSchema}
              SubmitaFunction={SubmitaFunction}
              isCallSubmitInHandle={true}
              prefilledFormData={prefilledFormData || {}}
              ref={formRef}
            />
          </Box>

          <Box
            sx={{
              ...pageActionBarSx,
              mt: 0,
              flexShrink: 0,
            }}
          >
            <ResetFiltersButton
              searchStoreKey="donor"
              formRef={formRef}
              SubmitaFunction={SubmitaFunction}
              setPrefilledFormData={setPrefilledFormData}
              defaultFilter={{}}
            />
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              color="primary"
              sx={{ textTransform: 'none', fontSize: '14px', width: '200px' }}
              onClick={handleAddNew}
            >
              {t('COMMON.ADD_DONOR')}
            </Button>
          </Box>
        </Box>

        {response != null ? (
          <>
            {response?.result?.data?.length > 0 ? (
              <Box sx={pageTableSectionSx}>
                <PaginatedTable
                  count={response?.result?.total}
                  data={response?.result?.data}
                  columns={columns}
                  actions={actions}
                  onPageChange={handlePageChange}
                  onRowsPerPageChange={handleRowsPerPageChange}
                  defaultPage={currentPage}
                  defaultRowsPerPage={pageLimit}
                />
              </Box>
            ) : (
              <Box
                display="flex"
                justifyContent="center"
                alignItems="center"
                height="20vh"
              >
                <Typography marginTop="10px" textAlign={'center'}>
                  {t('COMMON.NO_DONOR_FOUND')}
                </Typography>
              </Box>
            )}
          </>
        ) : (
          <CenteredLoader />
        )}
      </Box>

      {openModal && (
        <AddEditDonorModal
          open={openModal}
          onClose={() => setOpenModal(false)}
          isEdit={isEdit}
          editData={editData}
          onSuccess={refreshList}
        />
      )}

      <ConfirmationPopup
        open={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        title={
          isArchived(statusTarget)
            ? t('COMMON.CONFIRM_RESTORE_DONOR')
            : t('COMMON.CONFIRM_ARCHIVE_DONOR')
        }
        secondary={t('COMMON.CANCEL')}
        centerPrimary={
          isArchived(statusTarget) ? t('COMMON.RESTORE') : t('COMMON.ARCHIVE')
        }
        onClickPrimary={handleConfirmStatusChange}
      />
    </>
  );
};

export async function getStaticProps({ locale }: any) {
  return {
    props: {
      ...(await serverSideTranslations(locale, ['common'])),
    },
  };
}

export default Donor;
