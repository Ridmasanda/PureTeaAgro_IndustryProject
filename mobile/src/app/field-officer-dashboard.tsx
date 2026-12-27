import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps } from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Metric = {
  icon: IconName;
  label: string;
  value: string;
  suffix?: string;
  tone: 'green' | 'yellow' | 'mint' | 'red';
};

const metrics: Metric[] = [
  { icon: 'account-group-outline', label: 'Farmers', value: '12', tone: 'green' },
  { icon: 'clipboard-text-outline', label: 'Pending Field Visits', value: '4', tone: 'yellow' },
  { icon: 'leaf', label: 'Leaf Collection', value: '1,240', suffix: ' kg', tone: 'mint' },
  { icon: 'alert-circle', label: 'Issues', value: '2', tone: 'red' },
];

const activities: { icon: IconName; title: string; detail: string; tone: 'green' | 'yellow' }[] = [
  { icon: 'check', title: 'Field visit completed', detail: 'Nimal Perera · 25 Sep 202', tone: 'green' },
  { icon: 'leaf', title: 'Collection recorded', detail: 'COL-00125 · 245 kg', tone: 'green' },
  { icon: 'alert-outline', title: 'Inspection required', detail: 'Tea land - Kandy', tone: 'yellow' },
];

function MetricCard({ metric }: { metric: Metric }) {
  return (
    <View style={[styles.metricCard, styles[`${metric.tone}Card`]]}>
      <View style={[styles.metricIcon, styles[`${metric.tone}Icon`]]}>
        <MaterialCommunityIcons name={metric.icon} size={17} color={styles[`${metric.tone}IconColor`].color} />
      </View>
      <ThemedText style={styles.metricLabel}>{metric.label}</ThemedText>
      <ThemedText type="smallBold" style={styles.metricValue}>
        {metric.value}
        {metric.suffix && <ThemedText style={styles.metricSuffix}>{metric.suffix}</ThemedText>}
      </ThemedText>
    </View>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}>
      <View style={styles.actionIcon}>
        <MaterialCommunityIcons name={icon} size={17} color="#FFFFFF" />
      </View>
      <ThemedText type="small" style={styles.actionLabel}>
        {label}
      </ThemedText>
      <MaterialCommunityIcons name="chevron-right" size={21} color="#FFFFFF" />
    </Pressable>
  );
}

export default function FieldOfficerDashboardScreen() {
  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View style={styles.hero}>
              <View style={styles.topBar}>
                <View style={styles.brand}>
                  <Image source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.logo} />
                  <View>
                    <ThemedText type="smallBold" style={styles.brandName}>PureTeaAgro</ThemedText>
                    <ThemedText style={styles.roleName}>Field Officer</ThemedText>
                  </View>
                </View>
                <Pressable
                  accessibilityLabel="Notifications"
                  accessibilityRole="button"
                  onPress={() => router.push('./field-officer-notifications')}
                  style={styles.notificationButton}>
                  <MaterialCommunityIcons name="bell-outline" size={23} color="#17633D" />
                  <View style={styles.notificationDot} />
                </Pressable>
              </View>

              <View style={styles.greeting}>
                <ThemedText style={styles.goodMorning}>Good Morning,</ThemedText>
                <ThemedText type="smallBold" style={styles.officerName}>
                  Field Officer
                </ThemedText>
                <View style={styles.dateBadge}>
                  <MaterialCommunityIcons name="calendar-blank-outline" size={14} color="#397458" />
                  <ThemedText style={styles.dateText}>
                    Today · {new Date().toLocaleDateString(undefined, {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </ThemedText>
                </View>
              </View>
            </View>

            <ThemedText type="smallBold" style={styles.sectionHeading}>
              <MaterialCommunityIcons name="lightning-bolt" size={15} color="#16804A" /> Today&apos;s Work
            </ThemedText>

            <View style={styles.metricsGrid}>
              {metrics.map((metric) => (
                <MetricCard key={metric.label} metric={metric} />
              ))}
            </View>

              <ThemedText type="smallBold" style={styles.sectionHeading}>
                <MaterialCommunityIcons name="lightning-bolt" size={17} color="#16804A" /> Quick Actions
              </ThemedText>
              <View style={styles.actions}>
                <QuickAction
                  icon="clipboard-edit-outline"
                  label="Record Field Diary"
                  onPress={() => router.push('./field-officer-diary')}
                />
                <QuickAction
                  icon="leaf"
                  label="Record Leaf Collection"
                  onPress={() => router.push('./field-officer-collections')}
                />
                <QuickAction
                  icon="clipboard-list-outline"
                  label="View Leaf Collections"
                  onPress={() => router.push('./field-officer-collection-history')}
                />
                <QuickAction
                  icon="account-group-outline"
                  label="View Farmers"
                  onPress={() => router.push('/field-officer-farmers')}
                />
              </View>

              <View style={styles.activityTitleRow}>
                <ThemedText type="smallBold" style={[styles.sectionHeading, styles.activitySectionHeading]}>
                  <MaterialCommunityIcons name="history" size={17} color="#16804A" /> Recent Activity
                </ThemedText>
                <Pressable
                  accessibilityLabel="View all field diary activity"
                  accessibilityRole="button"
                  onPress={() => router.push('./field-officer-diary-history')}
                  style={styles.viewAllButton}>
                  <ThemedText type="smallBold" style={styles.viewAllText}>View All</ThemedText>
                  <MaterialCommunityIcons name="arrow-right" size={15} color="#16834B" />
                </Pressable>
              </View>
              <View style={styles.activityList}>
                {activities.map((activity) => (
                  <View key={activity.title} style={styles.activityRow}>
                    <View style={[styles.activityIcon, activity.tone === 'yellow' && styles.activityIconYellow]}>
                      <MaterialCommunityIcons
                        name={activity.icon}
                        size={18}
                        color={activity.tone === 'yellow' ? '#DB8A00' : '#1A9A5E'}
                      />
                    </View>
                    <View style={styles.activityDetails}>
                      <ThemedText type="smallBold" style={styles.activityTitle}>
                        {activity.title}
                      </ThemedText>
                      <ThemedText style={styles.activityDetail}>{activity.detail}</ThemedText>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={20} color="#78A18D" />
                  </View>
                ))}
              </View>
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" active />
            <BottomTab
              icon="account-group-outline"
              label="Farmers"
              onPress={() => router.push('/field-officer-farmers')}
            />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function BottomTab({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.bottomTab}>
      <MaterialCommunityIcons name={icon} size={18} color={active ? '#16834B' : '#A2AABA'} />
      <ThemedText style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.37)',
  },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  scrollContent: { paddingBottom: 10 },
  hero: { paddingHorizontal: 13, paddingTop: 4, paddingBottom: 15 },
  topBar: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  logo: { width: 44, height: 44 },
  brandName: { color: '#155B35', fontSize: 17, lineHeight: 21 },
  roleName: { color: '#355C49', fontSize: 12, lineHeight: 16 },
  notificationButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(246,255,249,0.88)',
    borderWidth: 1,
    borderColor: '#CDE5D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E75252',
  },
  greeting: { marginTop: 7 },
  goodMorning: { color: '#284D3A', fontSize: 19, lineHeight: 25, fontWeight: '600' },
  officerName: { color: '#123D28', fontSize: 27, lineHeight: 32, fontWeight: '800' },
  dateBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E2EEE5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 7,
  },
  dateText: { color: '#426553', fontSize: 12, lineHeight: 16, fontWeight: '600' },
  dashboardPanel: {
    marginHorizontal: 3,
    paddingHorizontal: 11,
    paddingTop: 11,
    paddingBottom: 12,
  },
  sectionHeading: {
    color: '#16452A',
    fontSize: 15,
    lineHeight: 21,
    marginTop: 14,
    marginBottom: 8,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  metricCard: {
    width: '48.5%',
    minHeight: 91,
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
  },
  greenCard: { backgroundColor: 'rgba(233, 247, 238, 0.98)', borderColor: '#D6EDDE' },
  yellowCard: { backgroundColor: 'rgba(255, 249, 234, 0.98)', borderColor: '#F4E4BE' },
  mintCard: { backgroundColor: 'rgba(234, 249, 241, 0.98)', borderColor: '#D4EDDF' },
  redCard: { backgroundColor: 'rgba(255, 241, 241, 0.98)', borderColor: '#F2DADA' },
  metricIcon: {
    width: 29,
    height: 29,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  greenIcon: { backgroundColor: '#D0EFE0' },
  yellowIcon: { backgroundColor: '#FFEAB5' },
  mintIcon: { backgroundColor: '#D0F1E1' },
  redIcon: { backgroundColor: '#FFD9D9' },
  greenIconColor: { color: '#17814A' },
  yellowIconColor: { color: '#B37B0D' },
  mintIconColor: { color: '#17814A' },
  redIconColor: { color: '#D73C3C' },
  metricLabel: { color: '#527160', fontSize: 11, lineHeight: 14 },
  metricValue: { color: '#164A2D', fontSize: 20, lineHeight: 24 },
  metricSuffix: { color: '#164A2D', fontSize: 12, lineHeight: 17 },
  actions: { gap: 7 },
  actionButton: {
    minHeight: 43,
    borderRadius: 12,
    backgroundColor: '#168448',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  actionIcon: {
    width: 28,
    height: 28,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  actionLabel: { flex: 1, color: '#FFFFFF', fontSize: 14, lineHeight: 19, fontWeight: '600' },
  actionPressed: { opacity: 0.82 },
  activityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.82)',
  },
  activitySectionHeading: { marginTop: 0, marginBottom: 0 },
  viewAllButton: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 5, paddingLeft: 8 },
  viewAllText: { color: '#12663B', fontSize: 12, lineHeight: 17 },
  activityList: { gap: 6 },
  activityRow: {
    minHeight: 53,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(213,232,218,0.85)',
    backgroundColor: 'rgba(255,255,255,0.84)',
  },
  activityIcon: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: '#D9F3E4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  activityIconYellow: { backgroundColor: '#FFF0C6' },
  activityDetails: { flex: 1 },
  activityTitle: { color: '#173D29', fontSize: 13, lineHeight: 18 },
  activityDetail: { color: '#455F4F', fontSize: 11, lineHeight: 15 },
  bottomNavigation: {
    height: 57,
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopWidth: 1,
    borderTopColor: '#E4E8E6',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 54 },
  bottomLabel: { color: '#9CA6B3', fontSize: 8, lineHeight: 11 },
  bottomLabelActive: { color: '#16834B', fontWeight: '700' },
});
