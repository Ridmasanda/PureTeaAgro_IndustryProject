import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type FactoryReportType =
  | 'green_leaf'
  | 'chemical_usage'
  | 'production'
  | 'tea_dispatch'
  | 'phi_traceability'
  | 'field_diary';

export type FactoryReportFilters = {
  dateFrom?: string;
  dateTo?: string;
  farmerId?: string;
  fieldOfficerId?: string;
  batchId?: string;
  farmer?: string;
  fieldOfficer?: string;
  batch?: string;
  search?: string;
  grade?: string;
  status?: string;
  phiStatus?: string;
  code?: string;
};

export type FactoryReportColumn = {
  key: string;
  label: string;
};

export type FactoryReportSection = {
  title: string;
  columns: FactoryReportColumn[];
  rows: Record<string, unknown>[];
};

export type FactoryReport = {
  reportType: FactoryReportType;
  title: string;
  filters: FactoryReportFilters;
  sections: FactoryReportSection[];
  generatedAt?: string;
};

export type FactoryReportSubmission = {
  id: string;
  factoryId: string;
  createdBy: string;
  createdByName: string | null;
  reportType: FactoryReportType;
  status: 'Draft' | 'Submitted' | 'Verified' | 'Approved' | 'Returned';
  filters: FactoryReportFilters;
  snapshot: FactoryReport;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  canSubmit: boolean;
};

const apiPrefix = '/factory-officer/reports';

async function request<T>(promise: Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    const response = await promise;
    return response.data;
  } catch (error) {
    throw getApiErrorMessage(error, fallback);
  }
}

export async function getFactoryReport(
  reportType: FactoryReportType,
  filters: FactoryReportFilters,
): Promise<FactoryReport> {
  const response = await request<{ success: boolean; report: FactoryReport }>(
    authClient.get(`${apiPrefix}/${reportType}`, { params: filters }),
    'Could not load the factory report.',
  );
  return response.report;
}

export async function createFactoryReportDraft(
  reportType: FactoryReportType,
  filters: FactoryReportFilters,
): Promise<FactoryReportSubmission> {
  const response = await request<{ success: boolean; submission: FactoryReportSubmission }>(
    authClient.post(`${apiPrefix}/submissions`, { reportType, filters }),
    'Could not save the report draft.',
  );
  return response.submission;
}

export async function submitFactoryReportDraft(
  submissionId: string,
): Promise<FactoryReportSubmission> {
  const response = await request<{ success: boolean; submission: FactoryReportSubmission }>(
    authClient.post(`${apiPrefix}/submissions/${encodeURIComponent(submissionId)}/submit`),
    'Could not submit the report draft.',
  );
  return response.submission;
}

export async function getFactoryReportSubmissions(): Promise<FactoryReportSubmission[]> {
  const response = await request<{
    success: boolean;
    submissions: FactoryReportSubmission[];
  }>(
    authClient.get(`${apiPrefix}/submissions`),
    'Could not load factory report submissions.',
  );
  return response.submissions;
}

export async function getFactoryReportSubmission(
  submissionId: string,
): Promise<FactoryReportSubmission> {
  const response = await request<{
    success: boolean;
    submission: FactoryReportSubmission;
  }>(
    authClient.get(`${apiPrefix}/submissions/${encodeURIComponent(submissionId)}`),
    'Could not load this report snapshot.',
  );
  return response.submission;
}
