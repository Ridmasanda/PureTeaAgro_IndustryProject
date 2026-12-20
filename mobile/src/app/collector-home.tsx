import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { CollectorDashboardShell } from '@/app/collector-dashboard-shell';
import {
  getCollectorDashboardStats,
  type CollectorDashboardStats,
} from '@/services/green-leaf-collection-api';

function QuickAction({
  icon,
  title,
  subtitle,
  route,
  primary = false,
}: {
  icon: 'leaf' | 'account-group' | 'clock-outline';
  title: string;
  subtitle: string;
  route: '/collector-new-collection' | '/collector-collection-history' | '/collector-farmers';
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(route)}
      style={({ pressed }) => [
        styles.actionCard,
        primary && styles.primaryAction,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.actionIcon, primary && styles.primaryActionIcon]}>
        <MaterialCommunityIcons name={icon} size={20} color={primary ? '#FFFFFF' : '#237A3A'} />
      </View>
      <ThemedText type="smallBold" style={[styles.actionTitle, primary && styles.primaryActionText]}>
        {title}
      </ThemedText>
      <ThemedText type="small" style={[styles.actionSubtitle, primary && styles.primaryActionText]}>
        {subtitle}
      </ThemedText>
      <MaterialCommunityIcons
        name="chevron-right"
        size={15}
        color={primary ? '#FFFFFF' : '#38734A'}
        style={styles.actionArrow}
      />
    </Pressable>
  );
}

export default function CollectorHomeScreen() {
  const [dashboardStats, setDashboardStats] = useState<CollectorDashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setIsLoading(true);
      setLoadError('');

      getCollectorDashboardStats()
        .then((stats) => {
          if (isActive) setDashboardStats(stats);
        })
        .catch((error: unknown) => {
          if (isActive) {
            setLoadError(error instanceof Error ? error.message : 'Could not load dashboard statistics.');
          }
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, []),
  );

  const formatWeight = (weight: number) => `${weight.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })} kg`;
  const valueOrLoading = (value: string) => isLoading ? '...' : value;
  const today = new Date();
  const dateValue = today.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const stats = [
    {
      icon: 'leaf' as const,
      label: "Today's Collections",
      value: valueOrLoading(dashboardStats ? formatWeight(dashboardStats.todayWeightKg) : '—'),
      note: 'On Track for Today',
      layout: 'featured',
    },
    {
      icon: 'calendar-month' as const,
      label: 'Today',
      value: dateValue,
      layout: 'date',
    },
    {
      icon: 'flask-outline' as const,
      label: 'Total Weight Collected',
      value: valueOrLoading(dashboardStats ? formatWeight(dashboardStats.totalWeightKg) : '—'),
      layout: 'small',
    },
    {
      icon: 'account-tie-hat-outline' as const,
      label: 'Assigned Farmers',
      value: valueOrLoading(dashboardStats ? String(dashboardStats.assignedFarmers) : '—'),
      note: dashboardStats ? 'active farmers' : undefined,
      layout: 'small',
    },
  ];

  return (
    <CollectorDashboardShell activeTab="Home">
      <ImageBackground
        source={require('@/assets/images/background.png')}
        resizeMode="cover"
        imageStyle={styles.heroImage}
        style={styles.hero}>
        <View style={styles.heroOverlay} />
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <MaterialCommunityIcons name="leaf" size={23} color="#FFFFFF" />
            </View>
            <ThemedText type="smallBold" style={styles.brandText}>PureTeaAgro</ThemedText>
          </View>
          <Pressable
            accessibilityLabel="Open notifications"
            accessibilityRole="button"
            onPress={() => router.push('/collector-notifications')}
            style={({ pressed }) => [styles.bellButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="bell" size={15} color="#1D6539" />
            <View style={styles.unreadDot} />
          </Pressable>
        </View>
        <View style={styles.heroContent}>
          <View style={styles.welcome}>
            <ThemedText type="small" style={styles.greeting}>Good Morning,</ThemedText>
            <ThemedText type="smallBold" style={styles.name}>Collector</ThemedText>
            <ThemedText type="small" style={styles.area}>
              <MaterialCommunityIcons name="account" size={13} color="#FFFFFF" /> Tea Collector
            </ThemedText>
          </View>
          <Pressable
            accessibilityLabel="Open collector profile"
            accessibilityRole="button"
            onPress={() => router.push('/collector-profile')}
            style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="account-hard-hat" size={31} color="#26743A" />
          </Pressable>
        </View>
      </ImageBackground>

      <View style={styles.dashboardContent}>
        <View style={styles.statsGrid}>
          {stats.map((stat) => (
            <View
              key={stat.label}
              style={[
                styles.statCard,
                stat.layout === 'featured' && styles.featuredStatCard,
                stat.layout === 'date' && styles.dateStatCard,
              ]}>
              <View style={[
                styles.statIcon,
                stat.layout === 'featured' && styles.featuredStatIcon,
                stat.layout === 'date' && styles.dateStatIcon,
              ]}>
                <MaterialCommunityIcons name={stat.icon} size={24} color="#21803A" />
              </View>
              <View style={[
                styles.statDetails,
                stat.layout === 'date' && styles.dateStatDetails,
              ]}>
                <ThemedText type="small" style={styles.statLabel}>{stat.label}</ThemedText>
                <ThemedText
                  type="smallBold"
                  style={[styles.statValue, stat.layout === 'date' && styles.dateStatValue]}>
                  {stat.value}
                </ThemedText>
                {stat.note && <ThemedText type="small" style={styles.statNote}>{stat.note}</ThemedText>}
              </View>
            </View>
          ))}
        </View>
        {loadError ? (
          <ThemedText accessibilityRole="alert" type="small" style={styles.loadError}>
            {loadError}
          </ThemedText>
        ) : null}

        <View style={styles.sectionHeading}>
          <ThemedText type="smallBold" style={styles.sectionTitle}>Quick Actions</ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/collector-collection-history')}
            style={styles.viewAll}>
            <ThemedText type="smallBold" style={styles.viewAllText}>View All</ThemedText>
            <MaterialCommunityIcons name="chevron-right" size={17} color="#316D42" />
          </Pressable>
        </View>

        <View style={styles.actions}>
          <QuickAction
            icon="leaf"
            title="Record"
            subtitle="Collection"
            route="/collector-new-collection"
            primary
          />
          <QuickAction icon="account-group" title="View Assigned" subtitle="Farmers" route="/collector-farmers" />
          <QuickAction icon="clock-outline" title="View Collection" subtitle="History" route="/collector-collection-history" />
        </View>

        <View style={styles.sectionHeading}>
          <ThemedText type="smallBold" style={styles.sectionTitle}>Recent Activity</ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/collector-collection-history')}
            style={styles.viewAll}>
            <ThemedText type="smallBold" style={styles.viewAllText}>See All</ThemedText>
            <MaterialCommunityIcons name="chevron-right" size={17} color="#316D42" />
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/collector-collection-history')}
          style={({ pressed }) => [styles.activityCard, pressed && styles.pressed]}>
          <View style={styles.activityIcon}>
            <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
          </View>
          <View style={styles.activityText}>
            <ThemedText type="smallBold" style={styles.activityTitle}>Collection Recorded</ThemedText>
            <ThemedText type="small" style={styles.activityDetail}>Today</ThemedText>
          </View>
          <ThemedText type="smallBold" style={styles.activityWeight}>
            {dashboardStats ? formatWeight(dashboardStats.todayWeightKg) : '—'}
          </ThemedText>
          <MaterialCommunityIcons name="chevron-right" size={18} color="#39785B" />
        </Pressable>
      </View>
    </CollectorDashboardShell>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.86 },
  hero: {
    minHeight: 236,
    flexDirection: 'column',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 22,
    marginHorizontal: -16,
    marginTop: -4,
    marginBottom: 0,
    overflow: 'hidden',
  },
  heroImage: { opacity: 0.82 },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8,94,48,0.58)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginRight: 7,
  },
  brandText: { color: '#FFFFFF', fontSize: 18, lineHeight: 23 },
  heroContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 13,
  },
  welcome: { flex: 1, minWidth: 0 },
  greeting: { color: '#FFFFFF', fontSize: 16, lineHeight: 22 },
  name: { color: '#FFFFFF', fontSize: 29, lineHeight: 35 },
  area: { color: '#E7F4EA', fontSize: 12, lineHeight: 17, marginTop: 3 },
  bellButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderWidth: 1,
    borderColor: '#D8EBDD',
  },
  unreadDot: {
    position: 'absolute',
    right: 5,
    top: 4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#E45743',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  avatarButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E1F3DB',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  dashboardContent: {
    flexGrow: 1,
    marginHorizontal: -16,
    marginTop: -10,
    paddingHorizontal: 20,
    paddingTop: 13,
    paddingBottom: 14,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.97)',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    marginTop: 0,
  },
  statCard: {
    width: '49%',
    minHeight: 112,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#D8EEE1',
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 11,
    paddingTop: 9,
    paddingBottom: 7,
  },
  featuredStatCard: {
    width: '66%',
    minHeight: 84,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  dateStatCard: {
    width: '32%',
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E4F6E0',
    marginBottom: 4,
  },
  featuredStatIcon: {
    marginRight: 11,
    marginBottom: 0,
  },
  dateStatIcon: {
    marginBottom: 3,
  },
  statDetails: { flex: 1, minWidth: 0 },
  dateStatDetails: { alignItems: 'center' },
  loadError: {
    color: '#A34B42',
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
    marginTop: 8,
  },
  statLabel: { color: '#466452', fontSize: 12, lineHeight: 16 },
  statValue: { color: '#145C3A', fontSize: 22, lineHeight: 27 },
  dateStatValue: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
  statNote: { color: '#75877A', fontSize: 11, lineHeight: 15 },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 13,
    marginBottom: 7,
  },
  sectionTitle: { color: '#1D5335', fontSize: 17 },
  viewAll: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  viewAllText: { color: '#426E50', fontSize: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 7 },
  actionCard: {
    width: '32%',
    minHeight: 104,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDEEE0',
    backgroundColor: 'rgba(247,253,246,0.96)',
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  primaryAction: {
    backgroundColor: '#168B3E',
    borderColor: '#168B3E',
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 20,
    backgroundColor: '#E6F6E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  primaryActionIcon: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  actionTitle: { color: '#244B30', fontSize: 12, lineHeight: 16 },
  actionSubtitle: { color: '#697B6E', fontSize: 11, lineHeight: 15 },
  primaryActionText: { color: '#FFFFFF' },
  actionArrow: { position: 'absolute', right: 3, bottom: 7 },
  activityCard: {
    minHeight: 58,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0ECE2',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  activityIcon: {
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: '#168B3E',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  activityText: { flex: 1, minWidth: 0 },
  activityTitle: { color: '#31533B', fontSize: 12, lineHeight: 16 },
  activityDetail: { color: '#7A8C80', fontSize: 11, lineHeight: 14 },
  activityWeight: { color: '#31533B', fontSize: 12, marginRight: 7 },
});
