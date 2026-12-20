import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type AdviceCategory =
  | 'approved_chemicals'
  | 'safe_chemical_application'
  | 'phi_waiting_period'
  | 'fertilizer_use'
  | 'pest_management'
  | 'other';

export type VisitStatus = 'completed' | 'follow_up_required';
export type VisitFilterStatus = 'all' | VisitStatus;
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
type VisitHour = `0${Digit}` | `1${Digit}` | `2${'0' | '1' | '2' | '3'}`;
type VisitMinuteTens = '0' | '1' | '2' | '3' | '4' | '5';
export type VisitTime = `${VisitHour}:${VisitMinuteTens}${Digit}`;

export type DashboardVisit = {
  visitId: string;
  farmerName: string;
  landCode: string;
  location: string | null;
  time: string | null;
};

export type InspectorDashboard = {
  inspectorName: string;
  assignedFarmersCount: number;
  upcomingVisitsCount: number;
  pendingFollowUpsCount: number;
  unreadAlertsCount: number;
  todaysVisits: DashboardVisit[];
};

export type FarmerListItem = {
  id: string;
  name: string;
  farmerCode: string | null;
  village: string | null;
  teaLandsCount: number;
  lastVisitDate: string | null;
};

export type FarmersQuery = {
  search?: string;
  area?: string;
  page?: number;
  pageSize?: number;
};

export type FarmersPage = {
  items: FarmerListItem[];
  total: number;
  page: number;
};

export type Farmer = {
  id: string;
  name: string;
  farmerCode: string | null;
  phone: string | null;
  village: string | null;
  teaLandsCount: number;
};

export type TeaLandSector = {
  id: string;
  name: string;
  areaHectares: number;
};

export type FarmerLand = {
  id: string;
  landCode: string;
  sizeHectares: number;
  location: string;
  sectors: TeaLandSector[];
};

export type AgrochemicalRecord = {
  id: string;
  chemicalName: string;
  chemicalType: 'Fertilizer' | 'Pesticide';
  quantity: number;
  unit: string;
  applicationDate: string;
  waitingDaysRemaining: number | null;
  waitingPeriodLabel: string;
};

export type Visit = {
  id: string;
  visitCode: string;
  farmerId: string;
  farmerName: string;
  farmerCode: string | null;
  teaLandId: string;
  landCode: string;
  location: string | null;
  visitDate: string;
  visitTime: string | null;
  adviceCategory: AdviceCategory;
  adviceText: string;
  followUpRequired: boolean;
  nextVisitDate: string | null;
  status: VisitStatus;
  recordStatus: string;
};

export type VisitInput = {
  farmerId: string;
  teaLandId: string;
  visitDate: string;
  adviceCategory: AdviceCategory;
  adviceText: string;
  followUpRequired: boolean;
  nextVisitDate?: string;
  visitTime?: VisitTime | '';
};

export type VisitsQuery = {
  status?: VisitFilterStatus;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type VisitsPage = {
  items: Visit[];
  total: number;
  page: number;
  pageSize: number;
};

export type AlertType =
  | 'upcoming_visit'
  | 'follow_up_due'
  | 'agricultural_advisory'
  | 'approved_chemical_guidance'
  | 'system';

export type InspectorAlert = {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  isRead: boolean;
  relatedVisitId: string | null;
  createdAt: string;
};

export type AlertsQuery = {
  page?: number;
  pageSize?: number;
};

export type AlertsPage = {
  alerts: InspectorAlert[];
  total: number;
  page: number;
  pageSize: number;
};

export type InspectorProfile = {
  fullName: string;
  employeeId: string | null;
  phone: string | null;
  email: string;
  organization: string | null;
  district: string | null;
  designation: string | null;
  approvalStatus: 'pending' | 'approved' | 'rejected' | null;
};

export type ProfileUpdate = Partial<Pick<InspectorProfile, 'fullName' | 'email'>> & {
  phone?: string;
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export type NotificationSettings = {
  push_enabled: boolean;
  email_enabled: boolean;
  visit_reminders: boolean;
  advisory_alerts: boolean;
};

export type SupportTicketInput = {
  subject: string;
  message: string;
};

export type SupportTicket = {
  id: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

export type SupportFaq = {
  question: string;
  answer: string;
};

export type CorrectiveProof = {
  id: string;
  visitId: string;
  farmerId: string;
  inspectorId: string;
  proofUrl: string | null;
  fileName: string | null;
  note: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  reviewerNote: string | null;
  uploadedAt: string;
  reviewedAt: string | null;
};

type ApiEnvelope<T> = {
  success: boolean;
} & T;

async function request<T>(
  operation: () => Promise<{ data: T }>,
  fallback: string,
): Promise<T> {
  try {
    const response = await operation();
    return response.data;
  } catch (error) {
    throw getApiErrorMessage(error, fallback);
  }
}

const apiPrefix = '/tea-inspector';

export async function getDashboard(): Promise<InspectorDashboard> {
  const response = await request(
    () => authClient.get<ApiEnvelope<InspectorDashboard>>(`${apiPrefix}/dashboard`),
    'Could not load the inspector dashboard. Check your connection and try again.',
  );
  return {
    inspectorName: response.inspectorName,
    assignedFarmersCount: response.assignedFarmersCount,
    upcomingVisitsCount: response.upcomingVisitsCount,
    pendingFollowUpsCount: response.pendingFollowUpsCount,
    unreadAlertsCount: response.unreadAlertsCount,
    todaysVisits: response.todaysVisits,
  };
}

export async function listFarmers(filters: FarmersQuery = {}): Promise<FarmersPage> {
  const response = await request(
    () => authClient.get<ApiEnvelope<FarmersPage>>(`${apiPrefix}/farmers`, { params: filters }),
    'Could not load assigned farmers. Check your connection and try again.',
  );
  return { items: response.items, total: response.total, page: response.page };
}

export async function getAreas(): Promise<string[]> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ areas: string[] }>>(`${apiPrefix}/areas`),
    'Could not load inspector areas. Check your connection and try again.',
  );
  return response.areas;
}

export async function getFarmer(id: string): Promise<Farmer> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ farmer: Farmer }>>(
      `${apiPrefix}/farmers/${encodeURIComponent(id)}`,
    ),
    'Could not load farmer details. Check your connection and try again.',
  );
  return response.farmer;
}

export async function getFarmerLands(id: string): Promise<FarmerLand[]> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ items: FarmerLand[] }>>(
      `${apiPrefix}/farmers/${encodeURIComponent(id)}/lands`,
    ),
    'Could not load the farmer’s tea lands. Check your connection and try again.',
  );
  return response.items;
}

export async function getAgrochemicalRecords(
  id: string,
  limit?: number,
): Promise<AgrochemicalRecord[]> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ items: AgrochemicalRecord[] }>>(
      `${apiPrefix}/farmers/${encodeURIComponent(id)}/agrochemical-records`,
      { params: limit === undefined ? undefined : { limit } },
    ),
    'Could not load agrochemical records. Check your connection and try again.',
  );
  return response.items;
}

export async function createVisit(input: VisitInput): Promise<Visit> {
  const response = await request(
    () => authClient.post<ApiEnvelope<{ visit: Visit }>>(`${apiPrefix}/visits`, input),
    'Could not create the visit. Check your connection and try again.',
  );
  return response.visit;
}

export async function updateVisit(id: string, input: VisitInput): Promise<Visit> {
  const response = await request(
    () => authClient.put<ApiEnvelope<{ visit: Visit }>>(
      `${apiPrefix}/visits/${encodeURIComponent(id)}`,
      input,
    ),
    'Could not update the visit. Check your connection and try again.',
  );
  return response.visit;
}

export async function completeFollowUp(id: string, adviceText = ''): Promise<Visit> {
  const response = await request(
    () => authClient.patch<ApiEnvelope<{ visit: Visit }>>(
      `${apiPrefix}/visits/${encodeURIComponent(id)}/complete-follow-up`,
      { adviceText },
    ),
    'Could not complete the follow-up. Check your connection and try again.',
  );
  return response.visit;
}

export async function listVisitProofs(id: string): Promise<CorrectiveProof[]> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ proofs: CorrectiveProof[] }>>(
      `${apiPrefix}/visits/${encodeURIComponent(id)}/proofs`,
    ),
    'Could not load corrective proof.',
  );
  return response.proofs;
}

export async function reviewCorrectiveProof(
  proofId: string,
  status: 'accepted' | 'rejected',
  reviewerNote: string,
): Promise<CorrectiveProof> {
  const response = await request(
    () => authClient.patch<ApiEnvelope<{ proof: CorrectiveProof }>>(
      `${apiPrefix}/proofs/${encodeURIComponent(proofId)}/review`,
      { status, reviewerNote },
    ),
    'Could not review the corrective proof.',
  );
  return response.proof;
}

export async function getVisit(id: string): Promise<Visit> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ visit: Visit }>>(
      `${apiPrefix}/visits/${encodeURIComponent(id)}`,
    ),
    'Could not load visit details. Check your connection and try again.',
  );
  return response.visit;
}

export async function listVisits(filters: VisitsQuery = {}): Promise<VisitsPage> {
  const response = await request(
    () => authClient.get<ApiEnvelope<VisitsPage>>(`${apiPrefix}/visits`, { params: filters }),
    'Could not load visits. Check your connection and try again.',
  );
  return {
    items: response.items,
    total: response.total,
    page: response.page,
    pageSize: response.pageSize,
  };
}

async function getPresetVisits(path: string): Promise<Visit[]> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ visits: Visit[] }>>(`${apiPrefix}/visits/${path}`),
    'Could not load visits. Check your connection and try again.',
  );
  return response.visits;
}

export function getRecentVisits(): Promise<Visit[]> {
  return getPresetVisits('recent');
}

export function getTodayVisits(): Promise<Visit[]> {
  return getPresetVisits('today');
}

export function getUpcomingVisits(): Promise<Visit[]> {
  return getPresetVisits('upcoming');
}

export function getFollowUpsDue(): Promise<Visit[]> {
  return getPresetVisits('follow-ups-due');
}

export async function listAlerts(filters: AlertsQuery = {}): Promise<AlertsPage> {
  const response = await request(
    () => authClient.get<ApiEnvelope<AlertsPage>>(`${apiPrefix}/alerts`, { params: filters }),
    'Could not load alerts. Check your connection and try again.',
  );
  return {
    alerts: response.alerts,
    total: response.total,
    page: response.page,
    pageSize: response.pageSize,
  };
}

export async function getUnreadCount(): Promise<number> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ unreadCount: number }>>(
      `${apiPrefix}/alerts/unread-count`,
    ),
    'Could not load the unread alert count. Check your connection and try again.',
  );
  return response.unreadCount;
}

export async function markAlertRead(id: string): Promise<InspectorAlert> {
  const response = await request(
    () => authClient.patch<ApiEnvelope<{ alert: InspectorAlert }>>(
      `${apiPrefix}/alerts/${encodeURIComponent(id)}/read`,
    ),
    'Could not mark the alert as read. Check your connection and try again.',
  );
  return response.alert;
}

export async function markAllRead(): Promise<number> {
  const response = await request(
    () => authClient.post<ApiEnvelope<{ updatedCount: number }>>(
      `${apiPrefix}/alerts/mark-all-read`,
    ),
    'Could not mark alerts as read. Check your connection and try again.',
  );
  return response.updatedCount;
}

export async function getMe(): Promise<InspectorProfile> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ user: InspectorProfile }>>(`${apiPrefix}/me`),
    'Could not load your profile. Check your connection and try again.',
  );
  return response.user;
}

export async function updateMe(input: ProfileUpdate): Promise<InspectorProfile> {
  const response = await request(
    () => authClient.put<ApiEnvelope<{ user: InspectorProfile }>>(`${apiPrefix}/me`, input),
    'Could not update your profile. Check your connection and try again.',
  );
  return response.user;
}

export async function changePassword(input: ChangePasswordInput): Promise<string> {
  const response = await request(
    () => authClient.put<ApiEnvelope<{ message: string }>>(
      `${apiPrefix}/me/password`,
      input,
    ),
    'Could not change your password. Check your connection and try again.',
  );
  return response.message;
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ settings: NotificationSettings }>>(
      `${apiPrefix}/me/notification-settings`,
    ),
    'Could not load notification settings. Check your connection and try again.',
  );
  return response.settings;
}

export async function updateNotificationSettings(
  settings: NotificationSettings,
): Promise<NotificationSettings> {
  const response = await request(
    () => authClient.put<ApiEnvelope<{ settings: NotificationSettings }>>(
      `${apiPrefix}/me/notification-settings`,
      settings,
    ),
    'Could not update notification settings. Check your connection and try again.',
  );
  return response.settings;
}

export async function createSupportTicket(input: SupportTicketInput): Promise<SupportTicket> {
  const response = await request(
    () => authClient.post<ApiEnvelope<{ ticket: SupportTicket }>>(
      `${apiPrefix}/support/tickets`,
      input,
    ),
    'Could not create a support ticket. Check your connection and try again.',
  );
  return response.ticket;
}

export async function getFaqs(): Promise<SupportFaq[]> {
  const response = await request(
    () => authClient.get<ApiEnvelope<{ faqs: SupportFaq[] }>>(`${apiPrefix}/support/faqs`),
    'Could not load support FAQs. Check your connection and try again.',
  );
  return response.faqs;
}
