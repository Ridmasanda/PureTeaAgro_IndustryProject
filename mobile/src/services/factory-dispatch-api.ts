import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type FactoryDispatch = {
  id: string;
  dispatchCode: string;
  factoryId: string;
  batchId: string;
  batchCode: string;
  grade: string;
  quantity: number;
  unit: 'kg';
  destination: string;
  vehicleNumber: string;
  packedDate: string;
  status: 'Pending' | 'Dispatched';
  remarks: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  dispatchBlocked: boolean;
};

export type DispatchableBatch = {
  id: string;
  batchCode: string;
  manufacturedDate: string;
  outputWeightKg: number;
  reservedWeightKg: number;
  remainingWeightKg: number;
};

export type DispatchFilters = {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  grade?: string;
};

const apiPrefix = '/factory-officer/dispatches';

async function request<T>(promise: Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    const response = await promise;
    return response.data;
  } catch (error) {
    throw getApiErrorMessage(error, fallback);
  }
}

export async function getFactoryDispatches(
  filters: DispatchFilters,
): Promise<FactoryDispatch[]> {
  const response = await request<{
    success: boolean;
    dispatches: FactoryDispatch[];
  }>(
    authClient.get(apiPrefix, { params: filters }),
    'Could not load tea dispatch records.',
  );
  return response.dispatches;
}

export async function getDispatchableBatches(): Promise<DispatchableBatch[]> {
  const response = await request<{
    success: boolean;
    batches: DispatchableBatch[];
  }>(
    authClient.get(`${apiPrefix}/eligible-batches`),
    'Could not load completed batches eligible for dispatch.',
  );
  return response.batches;
}

export async function createFactoryDispatch(input: {
  batchId: string;
  grade: string;
  quantity: number;
  unit: 'kg';
  destination: string;
  vehicleNumber: string;
  packedDate: string;
  remarks: string;
}): Promise<FactoryDispatch> {
  const response = await request<{
    success: boolean;
    dispatch: FactoryDispatch;
  }>(
    authClient.post(apiPrefix, input),
    'Could not create the dispatch record.',
  );
  return response.dispatch;
}

export async function markFactoryDispatchDispatched(
  dispatchId: string,
): Promise<FactoryDispatch> {
  const response = await request<{
    success: boolean;
    dispatch: FactoryDispatch;
  }>(
    authClient.patch(`${apiPrefix}/${encodeURIComponent(dispatchId)}/dispatched`),
    'Could not mark this dispatch as dispatched.',
  );
  return response.dispatch;
}
