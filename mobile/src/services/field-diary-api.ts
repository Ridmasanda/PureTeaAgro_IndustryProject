import axios from 'axios';

import { authClient } from '@/services/auth-api';

export type FieldDiaryRecord = {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerDistrict: string | null;
  landId: string;
  landName: string;
  date: string;
  activity: string;
  visitType: string | null;
  advice: string | null;
  followUpDate: string | null;
  workers: number;
  workingHours: number;
  remarks: string;
  status: 'Completed' | 'Pending';
  createdAt: string;
};

export type CreateFieldDiaryInput = {
  farmerId: string;
  landId: string;
  date: string;
  activity: string;
  visitType: string;
  workers: number;
  workingHours: number;
  remarks?: string;
  advice?: string;
  followUpDate?: string;
};

type ApiResponse<T> = {
  success: boolean;
} & T;

async function request<T>(
  operation: () => Promise<{ data: ApiResponse<T> }>,
  fallback: string,
): Promise<ApiResponse<T>> {
  try {
    return (await operation()).data;
  } catch (error) {
    if (axios.isAxiosError(error) && typeof error.response?.data?.message === 'string') {
      throw new Error(error.response.data.message);
    }
    throw new Error(fallback);
  }
}

export async function getFieldDiaryRecords(
  from?: string,
  to?: string,
): Promise<FieldDiaryRecord[]> {
  const response = await request(
    () => authClient.get<ApiResponse<{ records: FieldDiaryRecord[] }>>('/field-diaries/mine', {
      params: from || to ? { from, to } : undefined,
    }),
    'Unable to load field diary history.',
  );
  return response.records;
}

export async function createFieldDiary(
  input: CreateFieldDiaryInput,
): Promise<FieldDiaryRecord> {
  const response = await request(
    () => authClient.post<ApiResponse<{ record: FieldDiaryRecord }>>('/field-diaries', input),
    'Unable to save the field diary.',
  );
  return response.record;
}