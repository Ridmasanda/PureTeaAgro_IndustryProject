import { isAxiosError } from 'axios';

import { authClient } from '@/services/auth-api';

export type AgrochemicalType = 'Fertilizer' | 'Pesticide';

export type AgrochemicalSector = {
  id: string;
  name: string;
  area: number;
};

export type AgrochemicalApplication = {
  id: string;
  landId: string;
  landName: string;
  chemicalType: AgrochemicalType;
  productName: string;
  quantity: number;
  unit: string;
  applicationDate: string;
  phiDays: number | null;
  minimumGapDays: number | null;
  timeOfDay: string;
  reason: string;
  status: 'pending' | 'verified' | 'rejected';
  createdAt: string;
  sectors: AgrochemicalSector[];
};

export type CreateAgrochemicalApplicationInput = {
  landId: string;
  sectorIds: string[];
  chemicalType: AgrochemicalType;
  productName: string;
  quantity: number;
  unit: string;
  applicationDate: string;
  timeOfDay: string;
  reason: string;
};

function getErrorMessage(error: unknown, fallback: string): Error {
  if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return new Error(error.response.data.message);
  }
  return new Error(fallback);
}

export async function createAgrochemicalApplication(
  input: CreateAgrochemicalApplicationInput,
): Promise<AgrochemicalApplication> {
  try {
    const response = await authClient.post<{
      success: boolean;
      application: AgrochemicalApplication;
    }>('/agrochemical-applications', input);
    return response.data.application;
  } catch (error) {
    throw getErrorMessage(error, 'Could not save this application. Check your connection and try again.');
  }
}

export async function getMyAgrochemicalApplications(
  sectorId?: string,
): Promise<AgrochemicalApplication[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      applications: AgrochemicalApplication[];
    }>('/agrochemical-applications/mine', {
      params: sectorId ? { sectorId } : undefined,
    });
    return response.data.applications;
  } catch (error) {
    throw getErrorMessage(error, 'Could not load agrochemical applications. Check your connection and try again.');
  }
}
