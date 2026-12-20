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

export default function TeaLandDetailsScreen() {
  const params = useLocalSearchParams<{
    name?: string;
    id?: string;
    area?: string;
    landId?: string;
    landName?: string;
    role?: string;
    databaseLand?: string;
    registrationNumber?: string;
    location?: string;
  }>();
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
      status: 'Saved',
        icon: 'target' as const,
        color: '#73849A',
      }))
    : demoSectors;
  const landName = databaseLand?.landName ?? params.landName ?? `${params.name ?? 'Green Valley'} Tea Land`;
  const sectorType = Number(area) >= 10 ? 'Medium Sector' : 'Small Sector';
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
                <ThemedText style={styles.headerSubtitle}>{areaLabel} • {sectorType}</ThemedText>
              </View>
              <View style={styles.headerButton}>
                <MaterialCommunityIcons name="sprout" size={19} color="#16834B" />
              </View>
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
                <MaterialCommunityIcons name="navigation" size={14} color="#16834B" />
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

            {!!loadError && <ThemedText type="small" style={styles.loadError}>{loadError}</ThemedText>}
            <View style={styles.sectorHeading}>
              <View>
                <ThemedText type="smallBold" style={styles.sectorHeadingText}>SECTORS</ThemedText>
                <ThemedText style={styles.sectorCount}>{sectors.length} Total</ThemedText>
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
                    <MaterialCommunityIcons name={sector.icon} size={16} color={sector.color} />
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
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.42)' },
  safeArea: { flex: 1 },
  page: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 14 },
  header: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, backgroundColor: 'rgba(250,255,251,0.84)' },
  headerButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 4 },
  headerTitle: { color: '#17283D', fontSize: 17, lineHeight: 22, textAlign: 'center', flexShrink: 1 },
  headerSubtitle: { color: '#64776F', fontSize: 11, lineHeight: 15, marginTop: 2 },
  landMap: { height: 220, marginHorizontal: 14, marginTop: 12, borderRadius: 13, backgroundColor: '#252F40', overflow: 'hidden' },
  mapSector: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF' },
  mapSectorTop: { left: '37%', top: 10, width: '48%', height: 76, backgroundColor: '#3978D8', transform: [{ rotate: '-3deg' }, { skewY: '8deg' }] },
  mapSectorLeft: { left: '2%', top: 96, width: '49%', height: 104, backgroundColor: '#E69B0D', transform: [{ rotate: '-7deg' }, { skewY: '-7deg' }] },
  mapSectorRight: { left: '37%', top: 94, width: '57%', height: 106, backgroundColor: '#12B483', transform: [{ rotate: '-8deg' }, { skewY: '7deg' }] },
  mapButton: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 6, paddingHorizontal: 7, minWidth: 64, minHeight: 28 },
  mapButtonSelected: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.62)' },
  mapButtonOne: { right: '22%', top: 137 },
  mapButtonTwo: { left: '13%', top: 130 },
  mapButtonThree: { left: '56%', top: 27 },
  mapLabel: { color: '#FFFFFF', fontSize: 11, lineHeight: 15 },
  mapCompass: { position: 'absolute', right: 9, bottom: 9, width: 31, height: 31, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  detailsCard: { marginHorizontal: 14, marginTop: 13, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, paddingVertical: 8 },
  detailRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 9 },
  detailLabel: { color: '#64776F', fontSize: 12, lineHeight: 17, flex: 1 },
  detailValue: { color: '#26384D', fontSize: 13, lineHeight: 18, maxWidth: '48%', textAlign: 'right' },
  sectorHeading: { minHeight: 48, marginHorizontal: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: 8 },
  sectorHeadingText: { color: '#65776F', fontSize: 11, lineHeight: 15 },
  sectorCount: { color: '#16834B', fontSize: 11, lineHeight: 15 },
  addSectorButton: { minHeight: 36, borderRadius: 18, backgroundColor: '#12552F', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 5 },
  addSectorText: { color: '#FFF', fontSize: 11 },
  loadError: { marginHorizontal: 16, marginTop: 8, color: '#B42318', fontSize: 12 },
  emptySectors: { marginHorizontal: 16, paddingVertical: 14, color: '#527565', fontSize: 12, textAlign: 'center' },
  sectorCard: { minHeight: 74, marginHorizontal: 14, marginBottom: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.97)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: 'transparent' },
  sectorCardSelected: { borderColor: '#B8DFC4' },
  sectorIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  sectorCopy: { flex: 1, minWidth: 0 },
  sectorName: { color: '#26384D', fontSize: 13, lineHeight: 18 },
  sectorSize: { color: '#64776F', fontSize: 11, lineHeight: 15, marginTop: 3 },
  statusBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, marginRight: 4 },
  statusReady: { backgroundColor: '#DFF5E9' },
  statusRestricted: { backgroundColor: '#FCE6EA' },
  statusFollow: { backgroundColor: '#E8EDF2' },
  statusText: { fontSize: 9, lineHeight: 12 },
  statusReadyText: { color: '#18824A' },
  statusRestrictedText: { color: '#D83C60' },
  statusFollowText: { color: '#465A70' },
  bottomNav: { height: 62, borderTopWidth: 1, borderTopColor: '#D9E9DC', backgroundColor: 'rgba(255,255,255,0.98)', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  navItem: { alignItems: 'center', justifyContent: 'center', minWidth: 58, height: 60 },
  navLabel: { color: '#648074', fontSize: 9, lineHeight: 12, marginTop: 2 },
  navLabelActive: { color: '#168B3E', fontWeight: '700' },
  navIndicator: { width: 20, height: 2, borderRadius: 1, backgroundColor: '#168B3E', marginTop: 3 },
  pressed: { opacity: 0.82 },
});
