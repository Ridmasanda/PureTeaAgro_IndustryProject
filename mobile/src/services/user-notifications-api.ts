import { authClient, getApiErrorMessage } from '@/services/auth-api';

export type UserNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export async function getMyNotifications(): Promise<UserNotification[]> {
  try {
    const response = await authClient.get<{
      success: boolean;
      notifications: UserNotification[];
    }>('/notifications/mine');
    return response.data.notifications;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not load notifications.');
  }
}

export async function markMyNotificationRead(
  notificationId: string,
): Promise<UserNotification> {
  try {
    const response = await authClient.patch<{
      success: boolean;
      notification: UserNotification;
    }>(`/notifications/${encodeURIComponent(notificationId)}/read`);
    return response.data.notification;
  } catch (error) {
    throw getApiErrorMessage(error, 'Could not update this notification.');
  }
}
