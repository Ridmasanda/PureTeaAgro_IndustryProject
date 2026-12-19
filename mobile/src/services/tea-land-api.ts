import { isAxiosError } from 'axios';

import { authClient } from '@/services/auth-api';

export type TeaLandSector = {
  id: string;
  name: string;
  area: number;
  teaVariety: string;
  plantAge: string;
  boundaryPoints: { x: number; y: number }[];
  status?: string;
  createdAt?: string;
};

export type TeaLand = {
  id: string;
  landName: string;
  registrationNumber: string | null;
  address: string;
  district: string;
  division: string;
  area: number;
  ownership: string | null;
  location: string;
  teaVariety: string | null;
  teaBushes: number | null;
  irrigation: string | null;
  status: string;
  createdAt: string;
  sectors: TeaLandSector[];
};

export type CreateTeaLandInput = Pick<
  TeaLand,
  'landName' | 'registrationNumber' | 'address' | 'district' | 'division' | 'area' | 'ownership'
  | 'location' | 'teaVariety' | 'teaBushes' | 'irrigation'
> & {
  sectors: Omit<TeaLandSector, 'id' | 'createdAt' | 'status'>[];
};

function getErrorMessage(error: unknown, fallback: string): Error {
  if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return new Error(error.response.data.message);
  }
  return new Error(fallback);
}

export async function createTeaLand(input: CreateTeaLandInput): Promise<TeaLand> {
  try {
    const response = await authClient.post<{ success: boolean; teaLand: TeaLand }>('/tea-lands', input);
    return response.data.teaLand;
  } catch (error) {
    throw getErrorMessage(error, 'Could not save this tea land. Check your connection and try again.');
  }
}

export async function getMyTeaLands(): Promise<TeaLand[]> {
  try {
    const response = await authClient.get<{ success: boolean; teaLands: TeaLand[] }>('/tea-lands/mine');
    return response.data.teaLands;
  } catch (error) {
    throw getErrorMessage(error, 'Could not load your tea lands. Check your connection and try again.');
  }
}

export async function getTeaLand(landId: string): Promise<TeaLand> {
  try {
    const response = await authClient.get<{ success: boolean; teaLand: TeaLand }>(`/tea-lands/${landId}`);
    return response.data.teaLand;
  } catch (error) {
    throw getErrorMessage(error, 'Could not load this tea land. Check your connection and try again.');
  }
}

export async function createTeaLandSector(
  landId: string,
  sector: Omit<TeaLandSector, 'id' | 'createdAt'>,
): Promise<TeaLandSector> {
  try {
    const response = await authClient.post<{ success: boolean; sector: TeaLandSector }>(`/tea-lands/${landId}/sectors`, sector);
    return response.data.sector;
  } catch (error) {
    throw getErrorMessage(error, 'Could not save this sector. Check your connection and try again.');
  }
}
