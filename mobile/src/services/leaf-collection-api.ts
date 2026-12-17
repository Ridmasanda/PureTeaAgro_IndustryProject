import axios from 'axios';

import { authClient } from '@/services/auth-api';

export type CollectionFarmer = {
  id: string;
  fullName: string;
  mobile: string | null;
  address: string | null;
  district: string | null;
};

export type FarmerTeaLand = {
  id: string;
  farmerId: string;
  landName: string;
  registrationNumber: string | null;
  address: string;
  district: string;
  area: number;
  ownership: string | null;
  location: string;
  teaVariety: string | null;
  teaBushes: number | null;
  irrigation: string | null;
  status: string;
  sectors: {
    id: string;
    name: string;
    area: number;
    teaVariety: string;
    plantAge: number | null;
  }[];
};

export type LeafCollector = {
  id: string;
  fullName: string;
  mobile: string | null;
  district: string | null;
  employeeId: string | null;
  factory: string | null;
  vehicleNumber: string;
};

export type LeafCollection = {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerDistrict: string | null;
  landId: string;
  landName: string;
  collectorId: string;
  collectorName: string;
  collectorEmployeeId: string | null;
  vehicleNumber: string;
  collectionDate: string;
  collectionTime: string;
  weightKg: number;
  quality: 'Good' | 'Average' | 'Poor';
  remarks: string | null;
  createdAt: string;
};

export type CreateLeafCollectionInput = {
  farmerId: string;
  landId: string;
  collectorId: string;
  vehicleNumber: string;
  collectionDate: string;
  collectionTime: string;
  weightKg: number;
  quality: LeafCollection['quality'];
  remarks?: string;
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

export async function getCollectionFarmers(search = ''): Promise<CollectionFarmer[]> {
  const response = await request(
    () => authClient.get<ApiResponse<{ farmers: CollectionFarmer[] }>>('/leaf-collections/farmers', {
      params: { search },
    }),
    'Unable to load farmers. Check your connection and try again.',
  );
  return response.farmers;
}

export async function getFarmerTeaLands(farmerId: string): Promise<FarmerTeaLand[]> {
  const response = await request(
    () => authClient.get<ApiResponse<{ lands: FarmerTeaLand[] }>>(
      `/leaf-collections/farmers/${encodeURIComponent(farmerId)}/lands`,
    ),
    'Unable to load this farmer’s tea lands.',
  );
  return response.lands;
}

export async function getLeafCollectors(vehicleNumber = ''): Promise<LeafCollector[]> {
  const response = await request(
    () => authClient.get<ApiResponse<{ collectors: LeafCollector[] }>>('/leaf-collections/collectors', {
      params: vehicleNumber.trim() ? { vehicleNumber: vehicleNumber.trim() } : undefined,
    }),
    'Unable to load leaf collectors.',
  );
  return response.collectors;
}

export async function saveLeafCollection(
  input: CreateLeafCollectionInput,
): Promise<LeafCollection> {
  const response = await request(
    () => authClient.post<ApiResponse<{ collection: LeafCollection }>>('/leaf-collections', input),
    'Unable to save the leaf collection.',
  );
  if (!response.success || !response.collection?.id) {
    throw new Error('The server did not confirm that the collection was saved.');
  }
  return response.collection;
}

export async function getMyLeafCollections(): Promise<LeafCollection[]> {
  const response = await request(
    () => authClient.get<ApiResponse<{ collections: LeafCollection[] }>>('/leaf-collections/mine'),
    'Unable to load your collection history.',
  );
  return response.collections;
}