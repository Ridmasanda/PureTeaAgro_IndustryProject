import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';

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

export default function FieldOfficerTeaLandDetailsScreen() {
  const params = useLocalSearchParams<{
    name?: string;
    id?: string;
    area?: string;
    landId?: keyof typeof landSectors;
    landName?: string;
    role?: string;
  }>();
  const area = params.area ?? '3.5';
  const landId = params.landId ?? 'green-valley';
  const sectors = landSectors[landId];
  const landName = params.landName ?? `${params.name ?? 'Green Valley'} Tea Land`;
  const sectorType = landId === 'sunrise-estate' ? 'Medium Sector' : 'Small Sector';
  const areaNumber = area.replace(/\s*(hectares|ha)$/i, '');
  const areaLabel = `${areaNumber} hectares`;
  const areaValue = `${areaNumber} ha`;
  const registrationNumber = {
    'green-valley': 'REG-12345',
    'sunrise-estate': 'REG-12346',
    'silver-leaf': 'REG-12347',
  }[landId];
  const isFarmer = params.role === 'farmer';
  const [selectedSector, setSelectedSector] = useState('1');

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
                <ThemedText type="smallBold" style={styles.headerTitle}>{landName}</ThemedText>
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
              {sectors.map((sector) => (
                <Pressable
                  key={sector.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${sector.name}`}
                  onPress={() => setSelectedSector(sector.id)}
                  style={[
                    styles.mapButton,
                    sector.id === '1' && styles.mapButtonOne,
                    sector.id === '2' && styles.mapButtonTwo,
                    sector.id === '3' && styles.mapButtonThree,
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
                <ThemedText type="smallBold" style={styles.detailValue}>{areaValue}</ThemedText>
              </View>
              <View style={styles.detailRow}>
                <MaterialCommunityIcons name="card-account-details-outline" size={15} color="#95A9A0" />
                <ThemedText style={styles.detailLabel}>Land Registration No.</ThemedText>
                <ThemedText type="smallBold" style={styles.detailValue}>{registrationNumber}</ThemedText>
              </View>
            </View>

            <View style={styles.sectorHeading}>
              <ThemedText type="smallBold" style={styles.sectorHeadingText}>SECTORS</ThemedText>
              <ThemedText style={styles.sectorCount}>{sectors.length} Total</ThemedText>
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
                  onPress={() => setSelectedSector(sector.id)}
                  style={({ pressed }) => [
                    styles.sectorCard,
                    isSelected && styles.sectorCardSelected,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.sectorIcon, { backgroundColor: `${sector.color}18` }]}>
                    <MaterialCommunityIcons name={sector.icon} size={16} color={sector.color} />
                  </View>
                  <View style={styles.sectorCopy}>
                    <ThemedText type="smallBold" style={styles.sectorName}>{sector.name}</ThemedText>
                    <ThemedText style={styles.sectorSize}>{sector.size}</ThemedText>
                  </View>
                  <View style={[styles.statusBadge, isRestricted ? styles.statusRestricted : isReady ? styles.statusReady : styles.statusFollow]}>
                    <ThemedText style={[styles.statusText, isRestricted ? styles.statusRestrictedText : isReady ? styles.statusReadyText : styles.statusFollowText]}>
                      {sector.status}
                    </ThemedText>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={17} color="#B5C2BE" />
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.bottomNavigation}>
            {isFarmer ? (
              <>
                <BottomTab icon="home-outline" label="Home" onPress={() => router.push('/farmer-dashboard')} />
                <BottomTab icon="sprout" label="My Farm" active onPress={() => router.push('/farmer-my-tea-lands')} />
                <BottomTab icon="calendar-check-outline" label="Visits" onPress={() => router.push('/farmer-inspection-status')} />
                <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('/farmer-profile')} />
              </>
            ) : (
              <>
                <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
                <BottomTab icon="account-group-outline" label="Farmers" active onPress={() => router.push('./field-officer-farmers')} />
                <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
                <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
                <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
              </>
            )}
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
  icon: 'home' | 'home-outline' | 'account-group-outline' | 'leaf' | 'sprout' | 'calendar-check-outline' | 'clipboard-text-outline' | 'account-outline';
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
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.42)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  scrollContent: { paddingBottom: 12 },
  header: { minHeight: 55, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, backgroundColor: 'rgba(250,255,251,0.76)' },
  headerButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: { color: '#17283D', fontSize: 12, lineHeight: 16, textAlign: 'center' },
  headerSubtitle: { color: '#82928D', fontSize: 8, lineHeight: 11 },
  landMap: { height: 190, marginHorizontal: 12, marginTop: 9, borderRadius: 11, backgroundColor: '#252F40', overflow: 'hidden' },
  mapSector: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF' },
  mapSectorTop: { left: '37%', top: 10, width: '48%', height: 67, backgroundColor: '#3978D8', transform: [{ rotate: '-3deg' }, { skewY: '8deg' }] },
  mapSectorLeft: { left: '2%', top: 83, width: '49%', height: 90, backgroundColor: '#E69B0D', transform: [{ rotate: '-7deg' }, { skewY: '-7deg' }] },
  mapSectorRight: { left: '37%', top: 81, width: '57%', height: 93, backgroundColor: '#12B483', transform: [{ rotate: '-8deg' }, { skewY: '7deg' }] },
  mapButton: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 5, paddingHorizontal: 5, minWidth: 56, minHeight: 22 },
  mapButtonSelected: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.62)' },
  mapButtonOne: { right: '22%', top: 112 },
  mapButtonTwo: { left: '13%', top: 105 },
  mapButtonThree: { left: '56%', top: 23 },
  mapLabel: { color: '#FFFFFF', fontSize: 8, lineHeight: 11 },
  mapCompass: { position: 'absolute', right: 8, bottom: 7, width: 25, height: 25, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  detailsCard: { marginHorizontal: 12, marginTop: 11, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 10, paddingVertical: 5 },
  detailRow: { minHeight: 27, flexDirection: 'row', alignItems: 'center', gap: 7 },
  detailLabel: { color: '#879890', fontSize: 8, lineHeight: 11, flex: 1 },
  detailValue: { color: '#26384D', fontSize: 9, lineHeight: 12 },
  sectorHeading: { height: 37, marginHorizontal: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: 6 },
  sectorHeadingText: { color: '#8A9A94', fontSize: 8, lineHeight: 11 },
  sectorCount: { color: '#16834B', fontSize: 8, lineHeight: 11 },
  sectorCard: { minHeight: 58, marginHorizontal: 12, marginBottom: 6, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.97)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderWidth: 1, borderColor: 'transparent' },
  sectorCardSelected: { borderColor: '#B8DFC4' },
  sectorIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  sectorCopy: { flex: 1 },
  sectorName: { color: '#26384D', fontSize: 8, lineHeight: 11 },
  sectorSize: { color: '#87968F', fontSize: 7, lineHeight: 10, marginTop: 2 },
  statusBadge: { borderRadius: 9, paddingHorizontal: 6, paddingVertical: 4, marginRight: 3 },
  statusReady: { backgroundColor: '#DFF5E9' },
  statusRestricted: { backgroundColor: '#FCE6EA' },
  statusFollow: { backgroundColor: '#E8EDF2' },
  statusText: { fontSize: 6, lineHeight: 9 },
  statusReadyText: { color: '#18824A' },
  statusRestrictedText: { color: '#D83C60' },
  statusFollowText: { color: '#465A70' },
  pressed: { opacity: 0.82 },
  bottomNavigation: { height: 57, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 54 },
  bottomLabel: { color: '#9CA6B3', fontSize: 8, lineHeight: 11 },
  bottomLabelActive: { color: '#16834B', fontWeight: '700' },
});
