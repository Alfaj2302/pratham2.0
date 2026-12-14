import { patch, post } from './RestClient';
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
