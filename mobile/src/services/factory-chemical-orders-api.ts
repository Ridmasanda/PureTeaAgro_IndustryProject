import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type FactoryChemical = {
  id: string;
  chemicalType: string;
  productName: string;
  activeIngredient: string;
};

export type FactoryChemicalOrderItem = {
  id?: string;
  approvedAgrochemicalId: string;
  chemicalType?: string;
  productName?: string;
  quantity: number;
  unit: 'kg' | 'L' | 'g' | 'ml' | 'packs';
  expectedUsagePeriod: string;
  remarks: string;
};

export type FactoryChemicalOrder = {
  id: string;
  status: 'Draft' | 'Submitted';
  remarks: string;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdByName: string;
  canEdit: boolean;
  items: FactoryChemicalOrderItem[];
};

export type FactoryChemicalStock = {
  id: string;
  approvedAgrochemicalId: string;
  chemicalType: string;
  productName: string;
  quantity: number;
  unit: FactoryChemicalOrderItem['unit'];
};

export type FactoryChemicalDistribution = {
  id: string;
  date: string;
  activity: string;
  productName: string;
  quantity: number;
  unit: FactoryChemicalOrderItem['unit'];
  fieldOfficerId: string;
  fieldOfficerName: string;
  teaLandId: string;
  landName: string;
  remarks: string;
  createdAt: string;
};

export type ChemicalOrderInput = {
  remarks: string;
  items: FactoryChemicalOrderItem[];
};

export type ChemicalDistributionInput = {
  stockId: string;
  fieldOfficerId: string;
  teaLandId: string;
  quantity: number;
  activity: string;
  date: string;
  remarks: string;
};

const apiPrefix = '/factory-officer/chemical-orders';

async function request<T>(promise: Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    const response = await promise;
    return response.data;
  } catch (error) {
    throw getApiErrorMessage(error, fallback);
  }
}

export async function getFactoryChemicalOrderOptions() {
  return request<{
    success: boolean;
    chemicals: FactoryChemical[];
    fieldOfficers: { id: string; fullName: string; employeeId: string | null }[];
    teaLands: { id: string; landName: string; farmerName: string }[];
  }>(
    authClient.get(`${apiPrefix}/options`),
    'Could not load approved chemicals and factory assignment options.',
  );
}

export async function getFactoryChemicalOrders(): Promise<FactoryChemicalOrder[]> {
  const response = await request<{ success: boolean; orders: FactoryChemicalOrder[] }>(
    authClient.get(`${apiPrefix}/orders`),
    'Could not load chemical orders.',
  );
  return response.orders;
}

export async function getFactoryChemicalOrder(orderId: string): Promise<FactoryChemicalOrder> {
  const response = await request<{ success: boolean; order: FactoryChemicalOrder }>(
    authClient.get(`${apiPrefix}/orders/${encodeURIComponent(orderId)}`),
    'Could not load this chemical order.',
  );
  return response.order;
}

export async function createFactoryChemicalOrder(
  order: ChemicalOrderInput,
): Promise<FactoryChemicalOrder> {
  const response = await request<{ success: boolean; order: FactoryChemicalOrder }>(
    authClient.post(`${apiPrefix}/orders`, order),
    'Could not create the chemical order.',
  );
  return response.order;
}

export async function updateFactoryChemicalOrder(
  orderId: string,
  order: ChemicalOrderInput,
): Promise<FactoryChemicalOrder> {
  const response = await request<{ success: boolean; order: FactoryChemicalOrder }>(
    authClient.patch(`${apiPrefix}/orders/${encodeURIComponent(orderId)}`, order),
    'Could not update the chemical order.',
  );
  return response.order;
}

export async function submitFactoryChemicalOrder(orderId: string): Promise<FactoryChemicalOrder> {
  const response = await request<{ success: boolean; order: FactoryChemicalOrder }>(
    authClient.post(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/submit`),
    'Could not submit the chemical order.',
  );
  return response.order;
}

export async function getFactoryChemicalStock(): Promise<FactoryChemicalStock[]> {
  const response = await request<{ success: boolean; stock: FactoryChemicalStock[] }>(
    authClient.get(`${apiPrefix}/stock`),
    'Could not load approved factory stock.',
  );
  return response.stock;
}

export async function getFactoryChemicalDistributions(): Promise<FactoryChemicalDistribution[]> {
  const response = await request<{
    success: boolean;
    distributions: FactoryChemicalDistribution[];
  }>(
    authClient.get(`${apiPrefix}/distributions`),
    'Could not load chemical distribution records.',
  );
  return response.distributions;
}

export async function createFactoryChemicalDistribution(
  distribution: ChemicalDistributionInput,
): Promise<FactoryChemicalDistribution> {
  const response = await request<{
    success: boolean;
    distribution: FactoryChemicalDistribution;
  }>(
    authClient.post(`${apiPrefix}/distributions`, distribution),
    'Could not record the chemical distribution.',
  );
  return response.distribution;
}
