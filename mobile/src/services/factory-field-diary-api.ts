import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type FactoryFieldDiary = {
  id: string;
  fieldOfficerId: string;
  fieldOfficerName: string;
  fieldOfficerEmployeeId: string | null;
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

export type FactoryFieldDiaryOfficer = {
  id: string;
  fullName: string;
  employeeId: string | null;
};

export type FactoryFieldDiaryFarmer = {
  id: string;
  fullName: string;
  farmerCode: string | null;
};

export type FactoryFieldDiaryFilters = {
  dateFrom?: string;
  dateTo?: string;
  officerId?: string;
  farmerId?: string;
  search?: string;
};

const apiPrefix = '/factory-officer/field-diaries';

export async function getFactoryFieldDiaries(
  filters: FactoryFieldDiaryFilters,
): Promise<FactoryFieldDiary[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      records: FactoryFieldDiary[];
    }>(apiPrefix, { params: filters });
    return response.data.records;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load Field Officer diaries.');
  }
}

export async function getFactoryFieldDiaryOfficers(): Promise<FactoryFieldDiaryOfficer[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      officers: FactoryFieldDiaryOfficer[];
    }>(`${apiPrefix}/officers`);
    return response.data.officers;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load Field Officers for this factory.');
  }
}

export async function getFactoryFieldDiaryFarmers(): Promise<FactoryFieldDiaryFarmer[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      farmers: FactoryFieldDiaryFarmer[];
    }>(`${apiPrefix}/farmers`);
    return response.data.farmers;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load farmers for this factory.');
  }
}

export async function getFactoryFieldDiary(
  diaryId: string,
): Promise<FactoryFieldDiary> {
  try {
    const response = await authClient.get<{
      success: boolean;
      record: FactoryFieldDiary;
    }>(`${apiPrefix}/${encodeURIComponent(diaryId)}`);
    return response.data.record;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load this Field Officer diary.');
  }
}
