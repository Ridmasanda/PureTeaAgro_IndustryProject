import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type ProcessingStage =
  | 'Withering'
  | 'Rolling'
  | 'Fermentation'
  | 'Drying'
  | 'Sorting'
  | 'Completed';

export type ProcessingBatchSource = {
  collectionId: string;
  collectionCode: string | null;
  farmerId: string;
  farmerName: string;
  landName: string;
  sourceName: string | null;
  collectionDate: string;
  weightKg: number;
  quantityKg: number;
  phiStatus: 'VALID' | 'FLAGGED' | 'UNVERIFIED';
};

export type ProcessingBatchHistory = {
  id: string;
  stage: ProcessingStage;
  recordedAt: string;
  quantityKg: number;
  remarks: string;
  recordedBy: string;
  recordedByName: string;
};

export type ProcessingBatch = {
  id: string;
  batchCode: string;
  factoryId: string;
  manufacturedDate: string;
  responsibleOfficerId: string;
  responsibleOfficerName: string;
  currentStage: ProcessingStage;
  status: 'Processing' | 'Completed';
  inputWeightKg: number;
  outputWeightKg: number | null;
  currentQuantityKg: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  phiIssue: boolean;
  dispatchBlocked: boolean;
  sourceCollections: ProcessingBatchSource[];
  stageHistory: ProcessingBatchHistory[];
};

export type EligibleProcessingCollection = {
  id: string;
  collectionCode: string | null;
  farmerId: string;
  farmerName: string;
  landName: string;
  sourceName: string | null;
  collectionDate: string;
  weightKg: number;
  usedWeightKg: number;
  remainingWeightKg: number;
  phiStatus: 'VALID';
  factoryReviewStatus: 'confirmed';
};

export type ProcessingBatchOptions = {
  factoryName: string | null;
  responsibleOfficerName: string;
};

const apiPrefix = '/factory-officer/processing-batches';

async function request<T>(promise: Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    const response = await promise;
    return response.data;
  } catch (error) {
    throw getApiErrorMessage(error, fallback);
  }
}

export async function getProcessingBatchOptions(): Promise<ProcessingBatchOptions> {
  return request(
    authClient.get(`${apiPrefix}/options`),
    'Could not load the logged-in officer and factory details.',
  );
}

export async function getEligibleProcessingCollections(): Promise<EligibleProcessingCollection[]> {
  const response = await request<{ success: boolean; collections: EligibleProcessingCollection[] }>(
    authClient.get(`${apiPrefix}/collections/eligible`),
    'Could not load eligible green leaf collections.',
  );
  return response.collections;
}

export async function getProcessingBatches(): Promise<ProcessingBatch[]> {
  const response = await request<{ success: boolean; batches: ProcessingBatch[] }>(
    authClient.get(apiPrefix),
    'Could not load tea processing batches.',
  );
  return response.batches;
}

export async function getProcessingBatch(batchId: string): Promise<ProcessingBatch> {
  const response = await request<{ success: boolean; batch: ProcessingBatch }>(
    authClient.get(`${apiPrefix}/${encodeURIComponent(batchId)}`),
    'Could not load this processing batch.',
  );
  return response.batch;
}

export async function createProcessingBatch(input: {
  collectionId: string;
  quantityKg: number;
  manufacturedDate: string;
}): Promise<ProcessingBatch> {
  const response = await request<{ success: boolean; batch: ProcessingBatch }>(
    authClient.post(apiPrefix, input),
    'Could not create the processing batch.',
  );
  return response.batch;
}

export async function updateProcessingBatchStage(
  batchId: string,
  input: { recordedAt: string; quantityKg: number; remarks: string },
): Promise<ProcessingBatch> {
  const response = await request<{ success: boolean; batch: ProcessingBatch }>(
    authClient.patch(`${apiPrefix}/${encodeURIComponent(batchId)}/stages`, input),
    'Could not update the processing stage.',
  );
  return response.batch;
}
