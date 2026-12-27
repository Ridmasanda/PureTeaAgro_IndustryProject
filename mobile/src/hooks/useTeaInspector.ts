import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { authUserQueryKey, getStoredUser } from '@/services/auth-api';
import * as teaInspectorApi from '@/services/teaInspector';
import type {
  AlertsQuery,
  ChangePasswordInput,
  FarmersQuery,
  NotificationSettings,
  ProfileUpdate,
  SupportTicketInput,
  VisitInput,
  VisitsQuery,
} from '@/services/teaInspector';

export const teaInspectorQueryKeys = {
  all: ['teaInspector'] as const,
  dashboard: ['teaInspector', 'dashboard'] as const,
  areas: ['teaInspector', 'areas'] as const,
  farmers: ['teaInspector', 'farmers'] as const,
  farmer: (id: string) => ['teaInspector', 'farmer', id] as const,
  farmerLands: (id: string) => ['teaInspector', 'farmerLands', id] as const,
  agrochemicalRecords: (id: string, limit?: number) =>
    ['teaInspector', 'agrochemicalRecords', id, limit] as const,
  visits: ['teaInspector', 'visits'] as const,
  visit: (id: string) => ['teaInspector', 'visits', 'detail', id] as const,
  recentVisits: ['teaInspector', 'visits', 'recent'] as const,
  todayVisits: ['teaInspector', 'visits', 'today'] as const,
  upcomingVisits: ['teaInspector', 'visits', 'upcoming'] as const,
  followUpsDue: ['teaInspector', 'visits', 'followUpsDue'] as const,
  alerts: ['teaInspector', 'alerts'] as const,
  unreadCount: ['teaInspector', 'unreadCount'] as const,
  me: ['teaInspector', 'me'] as const,
  notificationSettings: ['teaInspector', 'notificationSettings'] as const,
  faqs: ['teaInspector', 'faqs'] as const,
};

export function useDashboard() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.dashboard,
    queryFn: teaInspectorApi.getDashboard,
  });
}

export function useAreas() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.areas,
    queryFn: teaInspectorApi.getAreas,
  });
}

export function useFarmers(filters: FarmersQuery = {}) {
  return useQuery({
    queryKey: [...teaInspectorQueryKeys.farmers, filters],
    queryFn: () => teaInspectorApi.listFarmers(filters),
  });
}

export function useFarmer(id: string) {
  return useQuery({
    queryKey: teaInspectorQueryKeys.farmer(id),
    queryFn: () => teaInspectorApi.getFarmer(id),
    enabled: Boolean(id),
  });
}

export function useFarmerLands(id: string) {
  return useQuery({
    queryKey: teaInspectorQueryKeys.farmerLands(id),
    queryFn: () => teaInspectorApi.getFarmerLands(id),
    enabled: Boolean(id),
  });
}

export function useAgrochemicalRecords(id: string, limit?: number) {
  return useQuery({
    queryKey: teaInspectorQueryKeys.agrochemicalRecords(id, limit),
    queryFn: () => teaInspectorApi.getAgrochemicalRecords(id, limit),
    enabled: Boolean(id),
  });
}

export function useVisits(filters: VisitsQuery = {}) {
  return useQuery({
    queryKey: [...teaInspectorQueryKeys.visits, filters],
    queryFn: () => teaInspectorApi.listVisits(filters),
  });
}

export function useVisit(id: string) {
  return useQuery({
    queryKey: teaInspectorQueryKeys.visit(id),
    queryFn: () => teaInspectorApi.getVisit(id),
    enabled: Boolean(id),
  });
}

export function useRecentVisits() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.recentVisits,
    queryFn: teaInspectorApi.getRecentVisits,
  });
}

export function useTodayVisits() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.todayVisits,
    queryFn: teaInspectorApi.getTodayVisits,
  });
}

export function useUpcomingVisits() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.upcomingVisits,
    queryFn: teaInspectorApi.getUpcomingVisits,
  });
}

export function useFollowUpsDue() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.followUpsDue,
    queryFn: teaInspectorApi.getFollowUpsDue,
  });
}

export function useCreateVisit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: VisitInput) => teaInspectorApi.createVisit(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visits }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.alerts }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.unreadCount }),
      ]);
    },
  });
}

export function useUpdateVisit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, visit }: { id: string; visit: VisitInput }) =>
      teaInspectorApi.updateVisit(id, visit),
    onSuccess: async (visit) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visits }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visit(visit.id) }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.alerts }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.unreadCount }),
      ]);
    },
  });
}

export function useCompleteFollowUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, adviceText }: { id: string; adviceText?: string }) =>
      teaInspectorApi.completeFollowUp(id, adviceText),
    onSuccess: async (visit) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visits }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visit(visit.id) }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.alerts }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.unreadCount }),
      ]);
    },
  });
}

export function useVisitProofs(id: string) {
  return useQuery({
    queryKey: [...teaInspectorQueryKeys.visit(id), 'proofs'],
    queryFn: () => teaInspectorApi.listVisitProofs(id),
    enabled: Boolean(id),
  });
}

export function useReviewCorrectiveProof() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      proofId,
      status,
      reviewerNote,
      visitId,
    }: {
      proofId: string;
      status: 'accepted' | 'rejected';
      reviewerNote: string;
      visitId: string;
    }) => teaInspectorApi.reviewCorrectiveProof(proofId, status, reviewerNote),
    onSuccess: async (_proof, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [...teaInspectorQueryKeys.visit(variables.visitId), 'proofs'],
        }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visit(variables.visitId) }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.visits }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.dashboard }),
      ]);
    },
  });
}

export function useAlerts(filters: AlertsQuery = {}) {
  return useQuery({
    queryKey: [...teaInspectorQueryKeys.alerts, filters],
    queryFn: () => teaInspectorApi.listAlerts(filters),
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.unreadCount,
    queryFn: teaInspectorApi.getUnreadCount,
  });
}

export function useMarkAlertRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => teaInspectorApi.markAlertRead(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.alerts }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.unreadCount }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.dashboard }),
      ]);
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: teaInspectorApi.markAllRead,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.alerts }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.unreadCount }),
        queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.dashboard }),
      ]);
    },
  });
}

export function useMe() {
  const authUserQuery = useQuery({
    queryKey: authUserQueryKey,
    queryFn: getStoredUser,
    staleTime: Infinity,
  });
  const userId = authUserQuery.data?.role === 'tea-inspector'
    ? authUserQuery.data._id
    : null;
  const profileQuery = useQuery({
    queryKey: [...teaInspectorQueryKeys.me, userId],
    queryFn: teaInspectorApi.getMe,
    enabled: Boolean(userId),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });
  const sessionError = authUserQuery.isSuccess && !userId
    ? new Error('No signed-in tea inspector was found. Please log in again.')
    : null;

  return {
    ...profileQuery,
    isLoading: authUserQuery.isLoading || profileQuery.isFetching,
    isError: authUserQuery.isError || profileQuery.isError || Boolean(sessionError),
    error: authUserQuery.error ?? profileQuery.error ?? sessionError,
  };
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profile: ProfileUpdate) => teaInspectorApi.updateMe(profile),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: teaInspectorQueryKeys.me });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (passwords: ChangePasswordInput) => teaInspectorApi.changePassword(passwords),
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.notificationSettings,
    queryFn: teaInspectorApi.getNotificationSettings,
  });
}

export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: NotificationSettings) =>
      teaInspectorApi.updateNotificationSettings(settings),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: teaInspectorQueryKeys.notificationSettings,
      });
    },
  });
}

export function useCreateSupportTicket() {
  return useMutation({
    mutationFn: (ticket: SupportTicketInput) => teaInspectorApi.createSupportTicket(ticket),
  });
}

export function useFaqs() {
  return useQuery({
    queryKey: teaInspectorQueryKeys.faqs,
    queryFn: teaInspectorApi.getFaqs,
    staleTime: Infinity,
  });
}
