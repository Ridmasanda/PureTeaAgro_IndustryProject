import { isAxiosError } from 'axios';

import { authClient } from '@/services/auth-api';

export type HarvestEligibility = {
  landId: string;
  sectorId: string;
  status: 'Ready' | 'Waiting' | 'Fallow' | 'Unknown';
  pluckDate: string | null;
  sprayAgainDate: string | null;
  waitingPeriodDays: number | null;
  daysRemaining: number | null;
  reason: string | null;
  limitingApplication: {
    productName: string;
    applicationDate: string;
  } | null;
};

export async function getMyHarvestEligibility(): Promise<HarvestEligibility[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      eligibilities: HarvestEligibility[];
    }>('/harvest-eligibility/mine');
    return response.data.eligibilities;
  } catch (error) {
    if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
      throw new Error(error.response.data.message);
    }
    throw new Error('Could not load harvest eligibility. Check your connection and try again.');
  }
}
