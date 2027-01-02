import { isAxiosError } from 'axios';

import { authClient } from '@/services/auth-api';

export type GreenLeafCollectionInput = {
  farmerId: string;
  teaLandId: string;
  pluckedDate: string;
  collectionDate: string;
  collectionTime: string;
  weight: number;
  vehicleNumber: string;
  factoryDestination: string;
  qualityDetails: {
    leafQuality: 'Good' | 'Average' | 'Poor';
    moisture: number;
    remarks: string | null;
    photoUrl?: string | null;
  };
};

export type GreenLeafCollection = {
  id: string;
  collectionCode: string | null;
  collectorId: string | null;
  farmerId: string;
  farmerCode: string | null;
  farmerName: string | null;
  teaLandId: string;
  landName: string | null;
  factoryId: string | null;
  pluckedDate: string | null;
  collectionDate: string;
  collectionTime: string;
  weightKg: number;
  vehicleNumber: string | null;
  factoryDestination: string;
  qualityDetails: {
    leafQuality: 'Good' | 'Average' | 'Poor';
    moisture: number;
    remarks: string | null;
    photoUrl: string | null;
  };
  status: 'recorded';
  factoryReviewStatus: 'pending' | 'confirmed' | 'held' | 'rejected';
  factoryReviewReason: string | null;
  phiStatus: 'VALID' | 'FLAGGED' | 'UNVERIFIED';
  phiSafeDate: string | null;
  leafCollectionId: string | null;
  createdAt: string;
};

export type CollectorDashboardStats = {
  todayWeightKg: number;
  totalWeightKg: number;
  assignedFarmers: number;
};

function getApiError(error: unknown, fallback: string): Error {
  if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return new Error(error.response.data.message);
  }
  return new Error(fallback);
}

export async function createGreenLeafCollection(
  input: GreenLeafCollectionInput,
): Promise<GreenLeafCollection> {
  try {
    const response = await authClient.post<{
      success: boolean;
      collection: GreenLeafCollection;
    }>('/green-leaf-collections', input);
    return response.data.collection;
  } catch (error) {
    throw getApiError(error, 'Could not save this collection. Check your connection and try again.');
  }
}

export async function getMyGreenLeafCollections(): Promise<GreenLeafCollection[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      collections: GreenLeafCollection[];
    }>('/green-leaf-collections/mine');
    return response.data.collections;
  } catch (error) {
    throw getApiError(error, 'Could not load collection history. Check your connection and try again.');
  }
}

export async function getCollectorDashboardStats(): Promise<CollectorDashboardStats> {
  const now = new Date();
  const localDate = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');

  try {
    const response = await authClient.get<{
      success: boolean;
      stats: CollectorDashboardStats;
    }>('/green-leaf-collections/mine/stats', {
      params: { date: localDate },
    });
    return response.data.stats;
  } catch (error) {
    throw getApiError(error, 'Could not load dashboard statistics. Check your connection and try again.');
  }
}
