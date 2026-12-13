import { isAxiosError } from 'axios';

import { authClient } from '@/services/auth-api';

export type ApprovedAgrochemical = {
  id: string;
  chemicalType: 'Fertilizer' | 'Pesticide';
  productName: string;
  activeIngredient: string;
  phiDays: number | null;
  minimumGapDays: number | null;
  minimumGapLabel: string | null;
  isActive: boolean;
};

export async function getApprovedAgrochemicals(): Promise<ApprovedAgrochemical[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      chemicals: ApprovedAgrochemical[];
    }>('/approved-agrochemicals');
    return response.data.chemicals;
  } catch (error) {
    if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
      throw new Error(error.response.data.message);
    }
    throw new Error('Could not load approved chemicals. Check your connection and try again.');
  }
}
