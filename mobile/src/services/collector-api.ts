import { isAxiosError } from 'axios';

import { authClient } from '@/services/auth-api';
import type { TeaLand } from '@/services/tea-land-api';

export type Collector = {
  id: string;
  fullName: string;
  mobile: string | null;
  district: string;
};

export async function getCollectorsForTeaLand(landId: string): Promise<Collector[]> {
  try {
    const response = await authClient.get<{ success: boolean; collectors: Collector[] }>(
      `/collectors/for-land/${landId}`,
    );
    return response.data.collectors;
  } catch (error) {
    if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
      throw new Error(error.response.data.message);
    }
    throw new Error('Could not load collectors. Check your connection and try again.');
  }
}

export async function getAssignedFarmerTeaLands(farmerId: string): Promise<TeaLand[]> {
  try {
    const response = await authClient.get<{ success: boolean; teaLands: TeaLand[] }>(
      `/collectors/me/assigned-farmers/${encodeURIComponent(farmerId)}/tea-lands`,
    );
    return response.data.teaLands;
  } catch (error) {
    if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
      throw new Error(error.response.data.message);
    }
    throw new Error('Could not load this farmer’s tea lands. Check your connection and try again.');
  }
}
