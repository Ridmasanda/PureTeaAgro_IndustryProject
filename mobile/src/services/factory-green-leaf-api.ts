import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type FactoryReviewStatus = 'pending' | 'confirmed' | 'held' | 'rejected';
export type PhiStatus = 'VALID' | 'FLAGGED' | 'UNVERIFIED';
export type LeafQuality = 'Good' | 'Average' | 'Poor';

export type FactoryGreenLeafCollection = {
  id: string;
  collectionCode: string | null;
  collectorId: string | null;
  collectorName?: string | null;
  farmerId: string;
  farmerCode: string | null;
  farmerName: string | null;
  teaLandId: string;
  landName: string | null;
  factoryId: string | null;
  collectionDate: string;
  pluckedDate: string | null;
  collectionTime: string;
  weightKg: number;
  vehicleNumber: string | null;
  factoryDestination: string;
  qualityDetails: {
    leafQuality: LeafQuality;
    moisture: number;
    remarks: string | null;
    photoUrl: string | null;
  };
  status: 'recorded';
  factoryReviewStatus: FactoryReviewStatus;
  factoryReviewReason: string | null;
  phiStatus: PhiStatus;
  phiSafeDate: string | null;
  leafCollectionId: string | null;
  createdAt: string;
};

export type FactoryFarmer = {
  id: string;
  farmerCode: string | null;
  fullName: string;
  district: string | null;
};

export type FactoryFarmerLand = {
  id: string;
  landName: string;
};

export type FactoryGreenLeafFilters = {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  farmerId?: string;
  status?: FactoryReviewStatus;
  phiStatus?: PhiStatus;
};

export type SelfDeliveryInput = {
  farmerId: string;
  teaLandId: string;
  pluckedDate: string;
  collectionDate: string;
  collectionTime: string;
  weight: number;
  leafQuality: LeafQuality;
  moisture: number;
  remarks: string | null;
};

const apiPrefix = '/factory-officer/green-leaf-collections';

export async function getFactoryGreenLeafCollections(
  filters: FactoryGreenLeafFilters,
): Promise<FactoryGreenLeafCollection[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      collections: FactoryGreenLeafCollection[];
    }>(apiPrefix, { params: filters });
    return response.data.collections;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load the Green Leaf Book.');
  }
}

export async function getFactoryGreenLeafCollection(
  collectionId: string,
): Promise<FactoryGreenLeafCollection> {
  try {
    const response = await authClient.get<{
      success: boolean;
      collection: FactoryGreenLeafCollection;
    }>(`${apiPrefix}/${encodeURIComponent(collectionId)}`);
    return response.data.collection;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load this green leaf delivery.');
  }
}

export async function reviewFactoryGreenLeafCollection(
  collectionId: string,
  decision: 'confirmed' | 'held' | 'rejected',
  reason: string,
): Promise<FactoryGreenLeafCollection> {
  try {
    const response = await authClient.patch<{
      success: boolean;
      collection: FactoryGreenLeafCollection;
    }>(`${apiPrefix}/${encodeURIComponent(collectionId)}/review`, { decision, reason });
    return response.data.collection;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not save the delivery review.');
  }
}

export async function getFactoryFarmers(search = ''): Promise<FactoryFarmer[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      farmers: FactoryFarmer[];
    }>(`${apiPrefix}/farmers`, { params: { search } });
    return response.data.farmers;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load farmers assigned to this factory.');
  }
}

export async function getFactoryFarmerLands(
  farmerId: string,
): Promise<FactoryFarmerLand[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      lands: FactoryFarmerLand[];
    }>(`${apiPrefix}/farmers/${encodeURIComponent(farmerId)}/lands`);
    return response.data.lands;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load the farmer’s tea lands.');
  }
}

export async function createFactorySelfDelivery(
  input: SelfDeliveryInput,
): Promise<FactoryGreenLeafCollection> {
  try {
    const response = await authClient.post<{
      success: boolean;
      collection: FactoryGreenLeafCollection;
    }>(`${apiPrefix}/self-deliveries`, input);
    return response.data.collection;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not save the self-delivery.');
  }
}
