import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';

function DetailRow({
  icon,
  label,
  value,
  badge,
}: {
  icon: 'phone' | 'home' | 'map-marker';
  label: string;
  value: string;
  badge?: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}>
        <MaterialCommunityIcons name={icon} size={16} color="#248A57" />
      </View>
      <View style={styles.detailCopy}>
        <ThemedText style={styles.detailLabel}>{label}</ThemedText>
        <ThemedText type="smallBold" style={styles.detailValue}>
          {value}
        </ThemedText>
      </View>
      {badge && (
        <View style={styles.sectorBadge}>
          <ThemedText style={styles.sectorText}>{badge}</ThemedText>
        </View>
      )}
    </View>
  );
}

function ActivityStat({ icon, label, value }: { icon: 'calendar-outline' | 'leaf' | 'shield-check-outline'; label: string; value: string }) {
  return (
    <View style={styles.activityStat}>
      <View style={styles.activityIcon}>
        <MaterialCommunityIcons name={icon} size={15} color="#168D58" />
      </View>
      <View style={styles.activityCopy}>
        <ThemedText style={styles.activityLabel}>{label}</ThemedText>
        <ThemedText type="smallBold" style={styles.activityValue}>{value}</ThemedText>
      </View>
    </View>
  );
}

export default function FieldOfficerFarmerDetailsScreen() {
  const params = useLocalSearchParams<{ name?: string; id?: string; area?: string; avatar?: string }>();
  const name = params.name ?? 'Nimal Perera';
  const id = params.id ?? 'F001';
  const area = params.area ?? '3.5 ha';
  const isWoman = params.avatar === 'woman';

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView bounces={false} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityLabel="Go back to farmers" accessibilityRole="button" onPress={() => router.back()} style={styles.headerButton}>
                <MaterialCommunityIcons name="arrow-left" size={22} color="#233A4B" />
              </Pressable>
              <ThemedText type="smallBold" style={styles.headerTitle}>Farmer Details</ThemedText>
              <Pressable accessibilityLabel="More farmer options" accessibilityRole="button" style={styles.headerButton}>
                <MaterialCommunityIcons name="dots-vertical" size={21} color="#16834B" />
              </Pressable>
              <BrandHeaderLogo />
            </View>

            <View style={styles.profile}>
              <View style={styles.profileAvatar}>
                <View style={[styles.avatarHair, isWoman && styles.avatarHairWoman]} />
                <View style={styles.avatarFace} />
                <View style={styles.avatarShirt} />
              </View>
              <View style={styles.profileCopy}>
                <ThemedText type="smallBold" style={styles.name}>{name}</ThemedText>
                <ThemedText style={styles.id}>Farmer ID: {id}</ThemedText>
                <View style={styles.statusBadge}>
                  <View style={styles.statusDot} />
                  <ThemedText style={styles.statusText}>Active</ThemedText>
                </View>
              </View>
            </View>

            <ThemedText type="smallBold" style={styles.sectionTitle}>
              <MaterialCommunityIcons name="phone" size={16} color="#16834B" /> Contact Information
            </ThemedText>
            <View style={styles.detailsCard}>
              <DetailRow icon="phone" label="Phone" value="071 234 5678" />
              <View style={styles.divider} />
              <DetailRow icon="map-marker" label="Location" value="Kandy" />
            </View>

            <ThemedText type="smallBold" style={styles.sectionTitle}>
              <MaterialCommunityIcons name="leaf" size={17} color="#16834B" /> Tea Land Summary
            </ThemedText>
            <View style={styles.landSummaryCard}>
              <View style={styles.landSummaryIcon}>
                <MaterialCommunityIcons name="greenhouse" size={23} color="#18844F" />
              </View>
              <View style={styles.landSummaryCopy}>
                <ThemedText type="smallBold" style={styles.landArea}>
                  {area.replace(/ ha$/i, '')} Hectares
                </ThemedText>
                <ThemedText style={styles.landType}>(1 Tea Land)</ThemedText>
                <View style={styles.landLocation}>
                  <MaterialCommunityIcons name="map-marker" size={15} color="#18844F" />
                  <ThemedText style={styles.landLocationText}>Kandy</ThemedText>
                </View>
              </View>
            </View>

            <View style={styles.activityTitleRow}>
              <ThemedText type="smallBold" style={[styles.sectionTitle, styles.activitySectionTitle]}>
                <MaterialCommunityIcons name="history" size={17} color="#16834B" /> Recent Activity
              </ThemedText>
              <Pressable
                accessibilityLabel="View all field diary activity"
                accessibilityRole="button"
                onPress={() => router.push('./field-officer-diary-history')}
                style={styles.viewAllButton}>
                <ThemedText type="smallBold" style={styles.viewAllText}>View All</ThemedText>
                <MaterialCommunityIcons name="arrow-right" size={16} color="#16834B" />
              </Pressable>
            </View>
            <View style={styles.activityCard}>
              <ActivityStat icon="calendar-outline" label="Last Visit" value="25 Sep 2026" />
              <ActivityStat icon="leaf" label="Last Collection" value="245 kg" />
            </View>

            <Pressable
              accessibilityLabel="Record Field Visit"
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/field-officer-field-visit',
                  params: { name, id, area },
                })
              }
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="calendar-plus-outline" size={17} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.primaryText}>Record Field Visit</ThemedText>
            </Pressable>
            <Pressable
              accessibilityLabel="View Tea Land"
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/tea-land-details',
                  params: { name, id, area },
                })
              }
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="map-outline" size={17} color="#177A4B" />
              <ThemedText type="smallBold" style={styles.secondaryText}>View Tea Land</ThemedText>
            </Pressable>
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" active />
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
  icon: 'home' | 'account-group-outline' | 'leaf' | 'clipboard-text-outline' | 'account-outline';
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
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.32)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 13 },
  header: {
    minHeight: 50,
    marginHorizontal: 4,
    marginTop: 4,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.34)',
  },
  headerButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: '#10251A', fontSize: 17, lineHeight: 23 },
  profile: {
    minHeight: 98,
    marginHorizontal: 10,
    marginTop: 9,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderWidth: 1,
    borderColor: 'rgba(222,236,225,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  profileAvatar: { width: 70, height: 70, borderRadius: 36, backgroundColor: '#C8EFD5', borderWidth: 2, borderColor: '#F5FFF7', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  avatarHair: { position: 'absolute', top: 11, width: 31, height: 22, borderRadius: 17, backgroundColor: '#257B48' },
  avatarHairWoman: { width: 37, height: 40, top: 8, borderRadius: 20 },
  avatarFace: { width: 23, height: 24, borderRadius: 12, backgroundColor: '#E8B68A', marginBottom: 17 },
  avatarShirt: { position: 'absolute', bottom: 0, width: 48, height: 23, borderRadius: 24, backgroundColor: '#186A3E' },
  profileCopy: { flex: 1, marginLeft: 13 },
  name: { color: '#111111', fontSize: 18, lineHeight: 23 },
  id: { color: '#111111', fontSize: 13, lineHeight: 17, marginTop: 1 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: 12, backgroundColor: 'rgba(214,248,222,0.96)', paddingHorizontal: 9, paddingVertical: 4, marginTop: 5 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#1A9B5D', marginRight: 5 },
  statusText: { color: '#1A6635', fontSize: 11, lineHeight: 15, fontWeight: '700' },
  detailsCard: { marginHorizontal: 11, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(221,235,224,0.9)', paddingHorizontal: 11, paddingVertical: 4 },
  detailRow: { minHeight: 47, flexDirection: 'row', alignItems: 'center' },
  detailIcon: { width: 33, height: 33, borderRadius: 17, backgroundColor: 'rgba(226,246,233,0.95)', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  detailCopy: { flex: 1 },
  detailLabel: { color: '#202020', fontSize: 11, lineHeight: 15 },
  detailValue: { color: '#111111', fontSize: 14, lineHeight: 19 },
  sectorBadge: { borderRadius: 10, backgroundColor: '#E0F7E9', borderWidth: 1, borderColor: '#B9ECCE', paddingHorizontal: 8, paddingVertical: 4 },
  sectorText: { color: '#20824F', fontSize: 11, lineHeight: 14 },
  divider: { height: 1, backgroundColor: 'rgba(215,231,219,0.9)', marginLeft: 43 },
  sectionTitle: { color: '#163B27', fontSize: 14, lineHeight: 19, marginHorizontal: 14, marginTop: 12, marginBottom: 7 },
  landSummaryCard: {
    minHeight: 80,
    marginHorizontal: 11,
    borderRadius: 13,
    backgroundColor: 'rgba(237,250,241,0.84)',
    borderWidth: 1,
    borderColor: 'rgba(209,233,216,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  landSummaryIcon: { width: 43, height: 43, borderRadius: 22, backgroundColor: 'rgba(215,243,224,0.95)', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  landSummaryCopy: { flex: 1 },
  landArea: { color: '#111111', fontSize: 15, lineHeight: 20 },
  landType: { color: '#111111', fontSize: 12, lineHeight: 16 },
  landLocation: { flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  landLocationText: { color: '#111111', fontSize: 12, lineHeight: 16, marginLeft: 2 },
  activityTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 1 },
  activitySectionTitle: { marginTop: 12, marginBottom: 7 },
  viewAllButton: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: 5, paddingLeft: 8, marginRight: 13 },
  viewAllText: { color: '#12663B', fontSize: 12, lineHeight: 17 },
  activityCard: { flexDirection: 'row', marginHorizontal: 11, gap: 7 },
  activityStat: { flex: 1, minHeight: 67, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(221,235,224,0.9)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 6 },
  activityIcon: { width: 32, height: 32, borderRadius: 17, backgroundColor: 'rgba(226,247,234,0.96)', alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1 },
  activityLabel: { color: '#202020', fontSize: 10, lineHeight: 14 },
  activityValue: { color: '#111111', fontSize: 12, lineHeight: 16, marginTop: 2 },
  primaryButton: { minHeight: 47, marginHorizontal: 11, borderRadius: 11, backgroundColor: '#087338', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 13 },
  primaryText: { color: '#FFFFFF', fontSize: 14, lineHeight: 19 },
  secondaryButton: { minHeight: 45, marginHorizontal: 11, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.84)', borderWidth: 1, borderColor: '#8FC5A1', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 },
  secondaryText: { color: '#177A4B', fontSize: 14, lineHeight: 19 },
  pressed: { opacity: 0.82 },
  bottomNavigation: { height: 57, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 54 },
  bottomLabel: { color: '#9CA6B3', fontSize: 8, lineHeight: 11 },
  bottomLabelActive: { color: '#16834B', fontWeight: '700' },
});
