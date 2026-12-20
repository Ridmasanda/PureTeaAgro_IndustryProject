import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { useAlerts, useMarkAlertRead, useMarkAllRead, useUnreadCount } from '@/hooks/useTeaInspector';
import type { AlertType, InspectorAlert as ApiAlert } from '@/services/teaInspector';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type DashboardTab = 'Home' | 'Farmers' | 'Visits' | 'Alerts' | 'Profile';
type AlertTone = 'green' | 'amber' | 'blue';
type AlertPresentation = {
  badge: string;
  icon: IconName;
  tone: AlertTone;
};

const alertPresentation: Record<AlertType, AlertPresentation> = {
  upcoming_visit: { badge: 'Upcoming', icon: 'calendar-check', tone: 'green' },
  follow_up_due: { badge: 'Important', icon: 'alert', tone: 'amber' },
  agricultural_advisory: { badge: 'Advisory', icon: 'leaf', tone: 'green' },
  approved_chemical_guidance: { badge: 'Guidance', icon: 'flask-outline', tone: 'blue' },
  system: { badge: 'System', icon: 'cog', tone: 'blue' },
};

const tabs: { label: DashboardTab; icon: IconName }[] = [
  { label: 'Home', icon: 'home' },
  { label: 'Farmers', icon: 'account-group-outline' },
  { label: 'Visits', icon: 'calendar-month-outline' },
  { label: 'Alerts', icon: 'bell-outline' },
  { label: 'Profile', icon: 'account-outline' },
];

function AlertCard({
  alert,
  onPress,
  disabled,
}: {
  alert: ApiAlert;
  onPress: () => void;
  disabled: boolean;
}) {
  const presentation = alertPresentation[alert.type];
  const iconColor = presentation.tone === 'green' ? '#10A976' : presentation.tone === 'amber' ? '#E99810' : '#3682F2';
  const createdAt = new Date(alert.createdAt);
  const formattedDate = Number.isNaN(createdAt.getTime())
    ? alert.createdAt
    : createdAt.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${alert.title}${!alert.isRead ? ', unread' : ''}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.alertCard, !alert.isRead && styles.alertCardUnread, pressed && styles.pressed]}>
      <View style={[styles.alertIconBox, styles[`alertIconBox_${presentation.tone}`]]}>
        <MaterialCommunityIcons name={presentation.icon} size={17} color={iconColor} />
      </View>
      <View style={styles.alertContent}>
        <View style={styles.alertHeading}>
          <ThemedText type="smallBold" style={styles.alertTitle}>{alert.title}</ThemedText>
          <View style={[styles.alertBadge, styles[`alertBadge_${presentation.tone}`]]}>
            <ThemedText type="smallBold" style={[styles.alertBadgeText, styles[`alertBadgeText_${presentation.tone}`]]}>
              {presentation.badge}
            </ThemedText>
          </View>
        </View>
        <ThemedText type="small" style={styles.alertMessage}>{alert.message}</ThemedText>
        <View style={styles.alertFooter}>
          <ThemedText type="small" style={styles.alertDate}>{formattedDate}</ThemedText>
          {!alert.isRead ? (
            <View style={styles.unreadBadge}>
              <ThemedText type="smallBold" style={styles.unreadBadgeText}>Unread</ThemedText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export default function TeaInspectorAlertsScreen() {
  const { fullName, inspectorId, district, mobile, organization } = useLocalSearchParams<{
    fullName?: string;
    inspectorId?: string;
    district?: string;
    mobile?: string;
    organization?: string;
  }>();
  const [actionError, setActionError] = useState('');
  const alertsQuery = useAlerts({ page: 1, pageSize: 50 });
  const unreadCountQuery = useUnreadCount();
  const markAlertReadMutation = useMarkAlertRead();
  const markAllReadMutation = useMarkAllRead();
  const unreadCount = unreadCountQuery.data ?? 0;
  const refetchAlerts = alertsQuery.refetch;
  const refetchUnreadCount = unreadCountQuery.refetch;

  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => {
      void refetchAlerts();
      void refetchUnreadCount();
    }, 60_000);
    return () => clearInterval(timer);
  }, [refetchAlerts, refetchUnreadCount]));

  const navigateToTab = (tab: Exclude<DashboardTab, 'Alerts'>) => {
    if (tab === 'Farmers') {
      router.replace({
        pathname: './tea-inspector-farmers',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    if (tab === 'Visits') {
      router.replace({
        pathname: './tea-inspector-visits',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    if (tab === 'Profile') {
      router.replace({
        pathname: './tea-inspector-profile',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    router.replace({
      pathname: './tea-inspector-dashboard',
      params: { tab, fullName, inspectorId, district, mobile, organization },
    });
  };

  const openAlert = async (alert: ApiAlert) => {
    setActionError('');
    try {
      if (!alert.isRead) await markAlertReadMutation.mutateAsync(alert.id);
      if (alert.relatedVisitId) {
        router.push({
          pathname: './tea-inspector-visits',
          params: { fullName, inspectorId, district, mobile, organization, visitId: alert.relatedVisitId },
        });
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not mark this alert as read.');
    }
  };

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.background}>
      <View pointerEvents="none" style={styles.backgroundWash} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <ThemedText type="smallBold" style={styles.headerTitle}>Alerts</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mark all alerts as read"
            disabled={!unreadCount || markAllReadMutation.isPending}
            onPress={() => {
              setActionError('');
              markAllReadMutation.mutate(undefined, {
                onError: (error) => setActionError(error.message),
              });
            }}
            style={({ pressed }) => [
              styles.markReadButton,
              (!unreadCount || markAllReadMutation.isPending) && styles.markReadButtonDisabled,
              pressed && styles.pressed,
            ]}>
            {markAllReadMutation.isPending
              ? <ActivityIndicator size="small" color="#168454" />
              : <MaterialCommunityIcons name="check-all" size={12} color={unreadCount ? '#168454' : '#82938A'} />}
            <ThemedText type="smallBold" style={[styles.markReadText, (!unreadCount || markAllReadMutation.isPending) && styles.markReadTextDisabled]}>
              {markAllReadMutation.isPending ? 'Marking...' : 'Mark All as Read'}
            </ThemedText>
          </Pressable>
          <BrandHeaderLogo />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={alertsQuery.isRefetching || unreadCountQuery.isRefetching}
              onRefresh={() => {
                void Promise.all([alertsQuery.refetch(), unreadCountQuery.refetch()]);
              }}
              tintColor="#07815A"
            />
          }
          showsVerticalScrollIndicator={false}>
          {actionError ? <View style={styles.errorBox}><ThemedText type="small" style={styles.errorText}>{actionError}</ThemedText></View> : null}
          <View style={styles.alertsList}>
            {alertsQuery.isLoading ? (
              <View style={styles.emptyState}><ActivityIndicator size="small" color="#087B56" /></View>
            ) : alertsQuery.isError ? (
              <View style={styles.emptyState}>
                <ThemedText type="small" style={styles.errorText}>
                  {alertsQuery.error instanceof Error ? alertsQuery.error.message : 'Could not load alerts.'}
                </ThemedText>
                <Pressable accessibilityRole="button" onPress={() => { void alertsQuery.refetch(); }} style={styles.retryButton}>
                  <ThemedText type="smallBold" style={styles.retryButtonText}>Retry</ThemedText>
                </Pressable>
              </View>
            ) : alertsQuery.data?.alerts.length ? (
              alertsQuery.data.alerts.map((alert) => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  disabled={markAlertReadMutation.isPending}
                  onPress={() => { void openAlert(alert); }}
                />
              ))
            ) : (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="bell-check-outline" size={28} color="#83A194" />
                <ThemedText type="small" style={styles.emptyText}>No alerts</ThemedText>
              </View>
            )}
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          {tabs.map(({ label, icon }) => {
            const selected = label === 'Alerts';
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={label}
                key={label}
                onPress={() => {
                  if (!selected) navigateToTab(label);
                }}
                style={styles.tabButton}>
                <View>
                  <MaterialCommunityIcons name={icon} size={20} color={selected ? '#07815A' : '#99A9BA'} />
                  {label === 'Alerts' && unreadCount > 0 ? <View style={styles.tabNotificationDot} /> : null}
                </View>
                <ThemedText type="small" style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
                  {label}
                </ThemedText>
                {selected ? <View style={styles.activeTabIndicator} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.homeIndicator} />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#F6FAF6',
  },
  backgroundWash: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,255,255,0.53)',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    height: 55,
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: '#1D2D43',
    fontSize: 17,
    lineHeight: 22,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandIcon: {
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#12A567',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    color: '#14704C',
    fontSize: 9,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingBottom: 13,
  },
  markReadButton: {
    minHeight: 24,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#1AA56F',
    backgroundColor: 'rgba(255,255,255,0.94)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 4,
  },
  markReadButtonDisabled: {
    borderColor: '#D5E1D9',
  },
  markReadText: {
    color: '#168454',
    fontSize: 8,
    lineHeight: 11,
  },
  markReadTextDisabled: {
    color: '#82938A',
  },
  alertsList: {
    gap: 8,
  },
  emptyState: {
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyText: {
    color: '#73867C',
    fontSize: 9,
  },
  errorBox: {
    borderRadius: 8,
    backgroundColor: '#FFF1EF',
    padding: 8,
    marginBottom: 8,
  },
  errorText: {
    color: '#B5473F',
    textAlign: 'center',
    fontSize: 8,
  },
  retryButton: {
    minHeight: 26,
    borderRadius: 7,
    backgroundColor: '#087B56',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  alertCard: {
    minHeight: 74,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.96)',
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 9,
    gap: 9,
    shadowColor: '#263B31',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  alertCardUnread: {
    borderWidth: 1,
    borderColor: '#BDE8CE',
  },
  alertIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  alertIconBox_green: {
    backgroundColor: '#DFF7EC',
  },
  alertIconBox_amber: {
    backgroundColor: '#FFF1C9',
  },
  alertIconBox_blue: {
    backgroundColor: '#E1EEFF',
  },
  alertContent: {
    flex: 1,
    gap: 2,
  },
  alertHeading: {
    minHeight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  alertTitle: {
    flex: 1,
    color: '#253449',
    fontSize: 9,
    lineHeight: 13,
  },
  alertBadge: {
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  alertBadge_green: {
    backgroundColor: '#E1F6EA',
  },
  alertBadge_amber: {
    backgroundColor: '#FFF1D8',
  },
  alertBadge_blue: {
    backgroundColor: '#EAF2FF',
  },
  alertBadgeText: {
    fontSize: 6,
    lineHeight: 9,
  },
  alertBadgeText_green: {
    color: '#168454',
  },
  alertBadgeText_amber: {
    color: '#C77B08',
  },
  alertBadgeText_blue: {
    color: '#3975C6',
  },
  readState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  readDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  unreadDot: {
    backgroundColor: '#F29400',
  },
  readDotMuted: {
    backgroundColor: '#BDC8D2',
  },
  readLabel: {
    fontSize: 7,
    lineHeight: 10,
  },
  unreadLabel: {
    color: '#C77B08',
  },
  readLabelMuted: {
    color: '#A0ADBA',
  },
  alertMessage: {
    color: '#6B7D91',
    fontSize: 8,
    lineHeight: 12,
  },
  alertDate: {
    color: '#96A5B3',
    fontSize: 7,
    lineHeight: 10,
    marginTop: 2,
  },
  alertFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },
  unreadBadge: {
    borderRadius: 7,
    backgroundColor: '#FFF1D8',
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  unreadBadgeText: {
    color: '#C77B08',
    fontSize: 6,
    lineHeight: 9,
  },
  bottomBar: {
    minHeight: 54,
    paddingHorizontal: 7,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226,234,231,0.9)',
    backgroundColor: 'rgba(255,255,255,0.96)',
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tabButton: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    position: 'relative',
  },
  tabLabel: {
    color: '#99A9BA',
    fontSize: 8,
    lineHeight: 12,
  },
  tabLabelSelected: {
    color: '#087B56',
    fontWeight: '700',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -3,
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#087B56',
  },
  tabNotificationDot: {
    position: 'absolute',
    right: -2,
    top: 0,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E94552',
  },
  homeIndicator: {
    alignSelf: 'center',
    width: 92,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#9BA4AE',
    marginTop: 4,
    marginBottom: 5,
  },
  pressed: {
    opacity: 0.82,
  },
});
