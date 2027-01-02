import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type TraceBatch = {
  id: string;
  batch_code: string;
  manufactured_date: string;
  current_stage: string;
  status: string;
  input_weight_kg: number;
  output_weight_kg: number | null;
};

export type TraceDispatch = {
  id: string;
  dispatch_code: string;
  batch_id: string;
  batch_code: string;
  grade: string;
  quantity: number;
  unit: string;
  destination: string;
  vehicle_number: string;
  packed_date: string;
  status: string;
  remarks: string | null;
  created_at: string;
};

export type TraceCollection = {
  id: string;
  collection_code: string | null;
  farmer_id: string;
  farmer_name: string;
  farmer_code: string | null;
  tea_land_id: string;
  land_name: string;
  registration_number: string | null;
  land_location: string;
  land_address: string;
  sector_id: string | null;
  sector_name: string | null;
  collection_date: string;
  plucked_date: string | null;
  weight_kg: number;
  phi_status: string | null;
  phi_safe_date: string | null;
  factory_review_status: string | null;
  factory_review_reason: string | null;
};

export type TraceSprayRecord = {
  id: string;
  farmer_id: string;
  tea_land_id: string;
  land_name: string;
  chemical_type: string;
  product_name: string;
  quantity: number;
  unit: string;
  application_date: string;
  phi_days: number | null;
  effective_phi_days: number | null;
  phi_safe_date: string | null;
  status: string;
  sectors: { id: string; name: string }[];
};

export type TraceInspection = {
  id: string;
  visit_code: string;
  inspector_id: string;
  inspector_name: string;
  farmer_id: string;
  farmer_name: string;
  tea_land_id: string;
  land_name: string;
  visit_date: string;
  visit_time: string | null;
  advice_category: string;
  advice_text: string;
  follow_up_required: boolean;
  next_visit_date: string | null;
  status: string;
  record_status: string;
};

export type FactoryTraceability = {
  matchedType: 'collection' | 'batch' | 'dispatch';
  matchedCode: string;
  batches: TraceBatch[];
  dispatches: TraceDispatch[];
  collections: TraceCollection[];
  sprayRecords: TraceSprayRecord[];
  inspections: TraceInspection[];
};

export async function getFactoryTraceability(code: string): Promise<FactoryTraceability> {
  try {
    const response = await authClient.get<{ success: boolean; trace: FactoryTraceability }>(
      '/factory-officer/traceability',
      { params: { code } },
    );
    return response.data.trace;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load traceability details.');
  }
}
