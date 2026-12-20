import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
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
import { getTeaLand, type TeaLand } from '@/services/tea-land-api';

const landSectors = {
  'green-valley': [
    { id: '1', name: 'Sector 1 - Upper Slope', size: '2.0 ha', status: 'Ready for Plucking', icon: 'sprout', color: '#10A56A' },
    { id: '2', name: 'Sector 2 - River Side', size: '2.5 ha', status: 'PHI Restricted', icon: 'water', color: '#F6A21A' },
    { id: '3', name: 'Sector 3 - Road Front', size: '2.0 ha', status: 'Pruned / Follow', icon: 'target', color: '#73849A' },
  ],
  'sunrise-estate': [
    { id: '1', name: 'Sector 1 - Upper Estate', size: '4.0 ha', status: 'Ready for Plucking', icon: 'sprout', color: '#10A56A' },
    { id: '2', name: 'Sector 2 - River Slope', size: '4.3 ha', status: 'PHI Restricted', icon: 'water', color: '#F6A21A' },
    { id: '3', name: 'Sector 3 - Estate Road', size: '4.0 ha', status: 'Pruned / Follow', icon: 'target', color: '#73849A' },
  ],
  'silver-leaf': [
    { id: '1', name: 'Sector 1 - Upper Garden', size: '1.0 ha', status: 'Ready for Plucking', icon: 'sprout', color: '#10A56A' },
    { id: '2', name: 'Sector 2 - Creek Side', size: '1.2 ha', status: 'PHI Restricted', icon: 'water', color: '#F6A21A' },
    { id: '3', name: 'Sector 3 - Lower Garden', size: '1.0 ha', status: 'Pruned / Follow', icon: 'target', color: '#73849A' },
  ],
} as const;

type DemoLandId = keyof typeof landSectors;

function isDemoLandId(id: string): id is DemoLandId {
  return Object.prototype.hasOwnProperty.call(landSectors, id);
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: 'account-outline' | 'map-marker' | 'ruler-square' | 'card-account-details-outline';
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <MaterialCommunityIcons name={icon} size={19} color="#16834B" />
      </View>
      <View style={styles.infoCopy}>
        <ThemedText style={styles.infoLabel}>{label}</ThemedText>
        <ThemedText type="smallBold" style={styles.infoValue}>{value}</ThemedText>
      </View>
    </View>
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

export default function TeaLandDetailsScreen() {
  const params = useLocalSearchParams<{
    name?: string;
    id?: string;
    area?: string;
    landId?: string;
    landName?: string;
    role?: string;
    databaseLand?: string;
    division?: string;
    registrationNumber?: string;
    location?: string;
  }>();
  const farmerName = params.name ?? 'Farmer';
  const farmerId = params.id ?? '—';
  const landId = params.landId ?? 'green-valley';
  const isDatabaseLand = params.databaseLand === 'true';
  const [databaseLand, setDatabaseLand] = useState<TeaLand | null>(null);
  const [loadError, setLoadError] = useState('');
  const area = databaseLand ? String(databaseLand.area) : params.area ?? '3.5';
  const demoSectors = isDemoLandId(landId) ? landSectors[landId] : [];
  const sectors = databaseLand
    ? databaseLand.sectors.map((sector) => ({
        id: sector.id,
        name: sector.name,
        size: `${sector.area.toFixed(1)} ha · ${sector.teaVariety}${sector.plantAge ? ` · ${sector.plantAge} years` : ''}`,
        status: sector.status ?? 'Saved',
        icon: 'target' as const,
        color: '#73849A',
      }))
    : demoSectors;
  const landName = databaseLand?.landName ?? params.landName ?? `${params.name ?? 'Green Valley'} Tea Land`;
  const landDivision = databaseLand?.division.trim() || params.division?.trim() || 'Division A';
  const landLocation = databaseLand?.location.trim()
    || databaseLand?.address.trim()
    || params.location?.trim()
    || databaseLand?.district.trim()
    || 'Kandy';
  const areaNumber = area.replace(/\s*(hectares|ha)$/i, '');
  const areaLabel = `${areaNumber} hectares`;
  const areaValue = `${areaNumber} ha`;
  const registrationNumber = databaseLand?.registrationNumber ?? (params.registrationNumber || (isDemoLandId(landId) ? {
    'green-valley': 'REG-12345',
    'sunrise-estate': 'REG-12346',
    'silver-leaf': 'REG-12347',
  }[landId] : null));
  const [selectedSectorId, setSelectedSectorId] = useState('');
  const selectedSector = selectedSectorId || sectors[0]?.id || '';
  const selectedSectorInfo = sectors.find((sector) => sector.id === selectedSector);
  const selectedSectorRestricted = selectedSectorInfo?.status === 'PHI Restricted';
  const selectedSectorReady = selectedSectorInfo?.status === 'Ready for Plucking';
  const isFarmer = params.role === 'farmer';
  const assignedArea = databaseLand?.sectors.reduce((total, sector) => total + sector.area, 0)
    ?? (isDemoLandId(landId) ? landSectors[landId].reduce((total, sector) => total + Number.parseFloat(sector.size), 0) : 0);

  useFocusEffect(useCallback(() => {
    if (!isDatabaseLand) return undefined;
    let active = true;
    getTeaLand(landId).then((loadedLand) => {
      if (active) {
        setDatabaseLand(loadedLand);
        setLoadError('');
      }
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Could not load this tea land.');
    });
    return () => { active = false; };
  }, [isDatabaseLand, landId]));

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView bounces={false} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.headerButton}>
                <MaterialCommunityIcons name="arrow-left" size={22} color="#233A4B" />
              </Pressable>
              <View style={styles.headerCopy}>
                <ThemedText type="smallBold" numberOfLines={1} ellipsizeMode="tail" style={styles.headerTitle}>{landName}</ThemedText>
                <ThemedText style={styles.headerSubtitle}>{areaLabel}</ThemedText>
              </View>
              <BrandHeaderLogo />
            </View>

            <View style={styles.landIdCard}>
              <View style={styles.landIdArtwork}>
                <MaterialCommunityIcons name="leaf" size={45} color="#168A4D" />
              </View>
              <View style={styles.landIdCopy}>
                <ThemedText style={styles.landIdLabel}>Land ID</ThemedText>
                <ThemedText type="smallBold" style={styles.landIdValue}>{registrationNumber ?? '—'}</ThemedText>
              </View>
            </View>

            <ThemedText type="smallBold" style={styles.sectionTitle}>
              <MaterialCommunityIcons name="file-document-outline" size={17} color="#16834B" /> Land Information
            </ThemedText>
            <View style={styles.informationCard}>
              <InfoRow icon="account-outline" label="Farmer Name" value={farmerName} />
              <InfoRow icon="map-marker" label="Division" value={landDivision} />
              <InfoRow icon="ruler-square" label="Land Size" value={areaValue} />
              <InfoRow icon="map-marker" label="Location" value={landLocation} />
            </View>

            {!!loadError && <ThemedText type="small" style={styles.loadError}>{loadError}</ThemedText>}

            <ThemedText type="smallBold" style={styles.sectionTitle}>
              <MaterialCommunityIcons name="sprout" size={17} color="#16834B" /> Cultivation Status
            </ThemedText>
            <View style={[styles.cultivationCard, selectedSectorRestricted && styles.cultivationCardRestricted]}>
              <View style={[styles.cultivationIcon, selectedSectorRestricted && styles.cultivationIconRestricted]}>
                <MaterialCommunityIcons
                  name={selectedSectorRestricted ? 'alert' : selectedSectorReady ? 'check' : 'sprout'}
                  size={20}
                  color={selectedSectorRestricted ? '#B76B00' : '#FFFFFF'}
                />
              </View>
              <View style={styles.cultivationCopy}>
                <ThemedText type="smallBold" style={styles.cultivationStatus}>
                  {selectedSectorInfo?.status ?? 'No sectors available'}
                </ThemedText>
                <ThemedText style={styles.cultivationDetail}>
                  {selectedSectorInfo?.name ?? 'Add a sector to see its cultivation status.'}
                </ThemedText>
              </View>
            </View>

            <View style={styles.sectorHeading}>
              <View>
                <ThemedText type="smallBold" style={styles.sectorHeadingText}>Tea Land Sectors</ThemedText>
                <ThemedText style={styles.sectorCount}>{sectors.length} sectors · {areaLabel}</ThemedText>
              </View>
              {isFarmer && isDatabaseLand && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({
                    pathname: '/farmer-add-sector',
                    params: { landId, landName, landArea: area, assignedArea: String(assignedArea) },
                  })}
                  style={styles.addSectorButton}>
                  <MaterialCommunityIcons name="plus" size={13} color="#FFF" />
                  <ThemedText type="smallBold" style={styles.addSectorText}>Add Sector</ThemedText>
                </Pressable>
              )}
            </View>

            <View style={styles.landMap}>
              <View style={[styles.mapSector, styles.mapSectorTop]} />
              <View style={[styles.mapSector, styles.mapSectorLeft]} />
              <View style={[styles.mapSector, styles.mapSectorRight]} />
              {sectors.map((sector, index) => (
                <Pressable
                  key={sector.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${sector.name}`}
                  onPress={() => setSelectedSectorId(sector.id)}
                  style={[
                    styles.mapButton,
                    index % 3 === 0 ? styles.mapButtonOne : index % 3 === 1 ? styles.mapButtonTwo : styles.mapButtonThree,
                    selectedSector === sector.id && styles.mapButtonSelected,
                  ]}>
                  <ThemedText type="smallBold" style={styles.mapLabel}>{sector.name.split(' - ')[0]}</ThemedText>
                </Pressable>
              ))}
              <View style={styles.mapCompass}>
                <MaterialCommunityIcons name="navigation" size={16} color="#16834B" />
              </View>
            </View>

            <View style={styles.detailsCard}>
              <View style={styles.detailRow}>
                <MaterialCommunityIcons name="ruler-square" size={15} color="#95A9A0" />
                <ThemedText style={styles.detailLabel}>Total Land Size</ThemedText>
                <ThemedText type="smallBold" numberOfLines={1} style={styles.detailValue}>{areaValue}</ThemedText>
              </View>
              <View style={styles.detailRow}>
                <MaterialCommunityIcons name="card-account-details-outline" size={15} color="#95A9A0" />
                <ThemedText style={styles.detailLabel}>Land Registration No.</ThemedText>
                <ThemedText type="smallBold" numberOfLines={1} style={styles.detailValue}>{registrationNumber || '—'}</ThemedText>
              </View>
            </View>

            {sectors.map((sector) => {
              const isSelected = selectedSector === sector.id;
              const isRestricted = sector.status === 'PHI Restricted';
              const isReady = sector.status === 'Ready for Plucking';
              return (
                <Pressable
                  key={sector.id}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${sector.name}`}
                  onPress={() => {
                    if (isFarmer && isDatabaseLand) {
                      router.push({
                        pathname: '/farmer-sector-details',
                        params: { landId, sectorId: sector.id },
                      });
                      return;
                    }
                    setSelectedSectorId(sector.id);
                  }}
                  style={({ pressed }) => [
                    styles.sectorCard,
                    isSelected && styles.sectorCardSelected,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.sectorIcon, { backgroundColor: `${sector.color}18` }]}>
                      <MaterialCommunityIcons name={sector.icon} size={20} color={sector.color} />
                  </View>
                  <View style={styles.sectorCopy}>
                    <ThemedText type="smallBold" numberOfLines={1} ellipsizeMode="tail" style={styles.sectorName}>{sector.name}</ThemedText>
                    <ThemedText style={styles.sectorSize}>{sector.size}</ThemedText>
                  </View>
                  <View style={[styles.statusBadge, isRestricted ? styles.statusRestricted : isReady ? styles.statusReady : styles.statusFollow]}>
                    <ThemedText numberOfLines={1} style={[styles.statusText, isRestricted ? styles.statusRestrictedText : isReady ? styles.statusReadyText : styles.statusFollowText]}>
                      {sector.status}
                    </ThemedText>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={17} color="#B5C2BE" />
                </Pressable>
              );
            })}
            {isDatabaseLand && databaseLand && sectors.length === 0 && (
              <ThemedText type="small" style={styles.emptySectors}>No sectors have been added to this land yet.</ThemedText>
            )}
          </ScrollView>
          <Pressable
            accessibilityLabel="Record Field Visit"
            accessibilityRole="button"
            onPress={() => router.push({
              pathname: '/field-officer-field-visit',
              params: { name: farmerName, id: farmerId, area: areaValue },
            })}
            style={({ pressed }) => [styles.recordVisitButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="calendar-plus-outline" size={20} color="#FFFFFF" />
            <ThemedText type="smallBold" style={styles.recordVisitText}>Record Field Visit</ThemedText>
          </Pressable>
          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('/field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('/field-officer-farmers')} />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('/field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('/field-officer-diary-history')} />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('/field-officer-profile')} />
          </View>
        </View>
        {isFarmer && (
          <View style={styles.bottomNav}>
            <FarmerNavItem icon="home-outline" label="Home" onPress={() => router.replace('/farmer-dashboard')} />
            <FarmerNavItem icon="map" label="My Lands" active onPress={() => router.replace('/farmer-my-tea-lands')} />
            <FarmerNavItem icon="flask-outline" label="Agrochemicals" onPress={() => router.push('/farmer-agrochemicals')} />
            <FarmerNavItem icon="bell-outline" label="Notifications" onPress={() => router.push('/farmer-notification')} />
            <FarmerNavItem icon="account-outline" label="Profile" onPress={() => router.push('/farmer-profile')} />
          </View>
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

function FarmerNavItem({ icon, label, active, onPress }: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={styles.navItem}>
      <MaterialCommunityIcons name={icon} size={22} color={active ? '#168B3E' : '#58776A'} />
      <ThemedText type="small" style={[styles.navLabel, active && styles.navLabelActive]}>{label}</ThemedText>
      {active && <View style={styles.navIndicator} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.32)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 12 },
  header: {
    minHeight: 52,
    marginHorizontal: 5,
    marginTop: 4,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  headerButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: { color: '#15271B', fontSize: 17, lineHeight: 23, textAlign: 'center' },
  landIdCard: {
    minHeight: 80,
    marginHorizontal: 10,
    marginTop: 9,
    borderRadius: 15,
    backgroundColor: 'rgba(231,249,237,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(211,235,219,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  landIdArtwork: { width: 62, height: 62, borderRadius: 32, backgroundColor: 'rgba(207,239,216,0.96)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  landIdCopy: { flex: 1 },
  landIdLabel: { color: '#1C3526', fontSize: 13, lineHeight: 17 },
  landIdValue: { alignSelf: 'flex-start', color: '#143E27', fontSize: 15, lineHeight: 20, borderRadius: 10, backgroundColor: 'rgba(196,239,207,0.92)', paddingHorizontal: 9, paddingVertical: 3, marginTop: 2 },
  sectionTitle: { color: '#163B27', fontSize: 15, lineHeight: 20, marginHorizontal: 14, marginTop: 13, marginBottom: 7 },
  informationCard: {
    marginHorizontal: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderWidth: 1,
    borderColor: 'rgba(221,235,224,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  infoRow: { minHeight: 51, flexDirection: 'row', alignItems: 'center' },
  infoIcon: { width: 36, height: 36, borderRadius: 19, backgroundColor: 'rgba(227,247,233,0.96)', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  infoCopy: { flex: 1 },
  infoLabel: { color: '#26392D', fontSize: 12, lineHeight: 16 },
  infoValue: { color: '#111111', fontSize: 14, lineHeight: 19 },
  cultivationCard: {
    minHeight: 66,
    marginHorizontal: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(228,248,233,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(204,232,212,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cultivationCardRestricted: { backgroundColor: 'rgba(255,246,225,0.9)', borderColor: '#F0DCA8' },
  cultivationIcon: { width: 36, height: 36, borderRadius: 19, backgroundColor: '#198C4D', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  cultivationIconRestricted: { backgroundColor: '#FFE7AC' },
  cultivationCopy: { flex: 1 },
  cultivationStatus: { color: '#135B32', fontSize: 14, lineHeight: 19 },
  cultivationDetail: { color: '#263D30', fontSize: 11, lineHeight: 15 },
  sectorHeading: {
    minHeight: 48,
    marginHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  sectorHeadingText: { color: '#163B27', fontSize: 15, lineHeight: 20 },
  sectorCount: { color: '#304A39', fontSize: 12, lineHeight: 16, marginTop: 1 },
  addSectorButton: { minHeight: 34, borderRadius: 17, backgroundColor: '#12552F', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addSectorText: { color: '#FFF', fontSize: 12, lineHeight: 16 },
  loadError: { marginHorizontal: 14, marginTop: 8, color: '#B42318', fontSize: 12 },
  landMap: { height: 148, marginHorizontal: 11, marginTop: 5, borderRadius: 14, backgroundColor: 'rgba(22,79,49,0.76)', overflow: 'hidden' },
  mapSector: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF' },
  mapSectorTop: { left: '37%', top: 8, width: '48%', height: 54, backgroundColor: '#3978D8', transform: [{ rotate: '-3deg' }, { skewY: '8deg' }] },
  mapSectorLeft: { left: '2%', top: 65, width: '49%', height: 72, backgroundColor: '#E69B0D', transform: [{ rotate: '-7deg' }, { skewY: '-7deg' }] },
  mapSectorRight: { left: '37%', top: 63, width: '57%', height: 74, backgroundColor: '#12B483', transform: [{ rotate: '-8deg' }, { skewY: '7deg' }] },
  mapButton: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 7, paddingHorizontal: 6, minWidth: 65, minHeight: 26 },
  mapButtonSelected: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.62)' },
  mapButtonOne: { right: '22%', top: 89 },
  mapButtonTwo: { left: '13%', top: 84 },
  mapButtonThree: { left: '56%', top: 19 },
  mapLabel: { color: '#FFFFFF', fontSize: 11, lineHeight: 15 },
  mapCompass: { position: 'absolute', right: 8, bottom: 7, width: 29, height: 29, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  emptySectors: { marginHorizontal: 14, paddingVertical: 14, color: '#111111', fontSize: 13, textAlign: 'center', backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 12 },
  sectorCard: { minHeight: 70, marginHorizontal: 11, marginBottom: 7, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.86)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(220,235,224,0.9)' },
  sectorCardSelected: { borderColor: '#5DAA77', backgroundColor: 'rgba(239,251,243,0.9)' },
  sectorIcon: { width: 40, height: 40, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  sectorCopy: { flex: 1 },
  sectorName: { color: '#111111', fontSize: 13, lineHeight: 18 },
  sectorSize: { color: '#202020', fontSize: 11, lineHeight: 15, marginTop: 2 },
  statusBadge: { borderRadius: 11, paddingHorizontal: 8, paddingVertical: 5, marginRight: 4 },
  statusReady: { backgroundColor: '#DFF5E9' },
  statusRestricted: { backgroundColor: '#FCE6EA' },
  statusFollow: { backgroundColor: '#E8EDF2' },
  statusText: { fontSize: 10, lineHeight: 14 },
  statusReadyText: { color: '#18824A' },
  statusRestrictedText: { color: '#D83C60' },
  statusFollowText: { color: '#465A70' },
  recordVisitButton: { minHeight: 47, marginHorizontal: 11, marginTop: 4, marginBottom: 8, borderRadius: 12, backgroundColor: '#087A43', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  recordVisitText: { color: '#FFFFFF', fontSize: 14, lineHeight: 19 },
  bottomNavigation: { height: 57, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 54 },
  bottomLabel: { color: '#9CA6B3', fontSize: 8, lineHeight: 11 },
  bottomLabelActive: { color: '#16834B', fontWeight: '700' },
  headerSubtitle: { color: '#64776F', fontSize: 11, lineHeight: 15, marginTop: 2 },
  detailsCard: { marginHorizontal: 14, marginTop: 13, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, paddingVertical: 8 },
  detailRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 9 },
  detailLabel: { color: '#64776F', fontSize: 12, lineHeight: 17, flex: 1 },
  detailValue: { color: '#26384D', fontSize: 13, lineHeight: 18, maxWidth: '48%', textAlign: 'right' },
  bottomNav: { height: 62, borderTopWidth: 1, borderTopColor: '#D9E9DC', backgroundColor: 'rgba(255,255,255,0.98)', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  navItem: { alignItems: 'center', justifyContent: 'center', minWidth: 58, height: 60 },
  navLabel: { color: '#648074', fontSize: 9, lineHeight: 12, marginTop: 2 },
  navLabelActive: { color: '#168B3E', fontWeight: '700' },
  navIndicator: { width: 20, height: 2, borderRadius: 1, backgroundColor: '#168B3E', marginTop: 3 },
  pressed: { opacity: 0.82 },
});
