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
import { getTeaLand, type TeaLand, type TeaLandSector } from '@/services/tea-land-api';

const green = '#12552F';

export default function FarmerSectorDetailsScreen() {
  const { landId = '', sectorId = '' } = useLocalSearchParams<{ landId?: string; sectorId?: string }>();
  const [land, setLand] = useState<TeaLand | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    if (!landId) {
      setError('Tea land was not provided.');
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    getTeaLand(landId).then((loadedLand) => {
      if (active) {
        setLand(loadedLand);
        setError('');
      }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load this sector.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [landId]));

  const sector = land?.sectors.find((item) => item.id === sectorId);
  const statusAvailable = Boolean(sector?.status?.trim());
  const pluckingStatus = getPluckingStatus(sector);
  const plantAge = sector?.plantAge ? `${sector.plantAge} years` : '—';

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.headerButton}>
                <MaterialCommunityIcons name="chevron-left" size={25} color="#173F25" />
              </Pressable>
              <View style={styles.headerCopy}>
                <ThemedText type="smallBold" style={styles.title}>{sector?.name ?? 'Sector details'}</ThemedText>
                <ThemedText type="small" style={styles.subtitle}>
                  {land && sector ? `${land.landName} · ${sector.area.toFixed(1)} ha` : 'Tea land sector'}
                </ThemedText>
              </View>
              <View style={styles.headerIcon}><MaterialCommunityIcons name="leaf" size={19} color="#168B3E" /></View>
            </View>

            {loading && <ThemedText type="small" style={styles.message}>Loading sector details...</ThemedText>}
            {!!error && <ThemedText type="small" style={styles.error}>{error}</ThemedText>}
            {!loading && !error && !sector && <ThemedText type="small" style={styles.message}>This sector could not be found in the selected land.</ThemedText>}
            {!loading && !error && sector && (
              <>
                <View style={[styles.statusCard, statusAvailable && styles.statusAvailableCard]}>
                  <View style={styles.statusCopy}>
                    <ThemedText type="smallBold" style={[styles.statusTitle, statusAvailable && styles.statusAvailableTitle]}>{pluckingStatus}</ThemedText>
                    <ThemedText type="small" style={styles.statusSubtitle}>Last sprayed: No records available</ThemedText>
                  </View>
                  <View style={[styles.statusBadge, statusAvailable && styles.statusAvailableBadge]}>
                    <ThemedText type="smallBold" style={[styles.statusBadgeText, statusAvailable && styles.statusAvailableBadgeText]}>
                      {statusAvailable ? 'Current' : 'Unknown'}
                    </ThemedText>
                  </View>
                </View>

                <View style={styles.statsCard}>
                  <DetailValue label="Tea variety" value={sector.teaVariety || '—'} />
                  <DetailValue label="Plant age" value={plantAge} />
                  <DetailValue label="Applications (12 months)" value="—" />
                </View>

                <View style={styles.sectionHeading}>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>RECENT APPLICATIONS</ThemedText>
                </View>
                <View style={styles.emptyApplications}>
                  <MaterialCommunityIcons name="flask-outline" size={21} color="#5D8B6D" />
                  <ThemedText type="small" style={styles.emptyText}>No agrochemical applications recorded for this sector.</ThemedText>
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              disabled={!land || !sector}
              onPress={() => router.push({
                pathname: '/farmer-agrochemicals',
                params: { landId, sectorId },
              })}
              style={({ pressed }) => [styles.recordButton, pressed && styles.pressed, (!land || !sector) && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.recordButtonText}>Record Agrochemical</ThemedText>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function getPluckingStatus(sector?: TeaLandSector) {
  if (!sector?.status) return 'Status unavailable';
  return sector.status;
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText type="small" style={styles.detailLabel}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.detailValue}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.68 },
  safeArea: { flex: 1 },
  page: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 18 },
  header: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headerButton: { width: 31, height: 34, justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'flex-start', paddingHorizontal: 10 },
  title: { color: '#173F25', fontSize: 14 },
  subtitle: { color: '#71867A', fontSize: 9, marginTop: 2 },
  headerIcon: { width: 30, height: 30, borderRadius: 16, backgroundColor: '#DFF5E6', alignItems: 'center', justifyContent: 'center' },
  statusCard: { minHeight: 61, borderWidth: 1, borderColor: '#DFEAE1', borderRadius: 13, backgroundColor: '#F6F9F6', paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 },
  statusAvailableCard: { borderColor: '#D5E9D9', backgroundColor: '#EAF7ED' },
  statusCopy: { flex: 1, gap: 4 },
  statusTitle: { color: '#53665A', fontSize: 11 },
  statusAvailableTitle: { color: '#1C5635' },
  statusSubtitle: { color: '#657D6E', fontSize: 8 },
  statusBadge: { minWidth: 33, borderRadius: 10, backgroundColor: '#F2F5F2', paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  statusAvailableBadge: { backgroundColor: '#DDF5E6' },
  statusBadgeText: { color: '#71867A', fontSize: 8 },
  statusAvailableBadgeText: { color: '#1C5635' },
  statsCard: { borderWidth: 1, borderColor: '#DFEAE1', borderRadius: 13, backgroundColor: '#FFF', paddingHorizontal: 11, paddingVertical: 7, marginBottom: 14 },
  detailRow: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailLabel: { color: '#61786A', fontSize: 9 },
  detailValue: { color: '#263F32', fontSize: 10 },
  sectionHeading: { minHeight: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: { color: '#71867A', fontSize: 8 },
  emptyApplications: { minHeight: 62, borderWidth: 1, borderColor: '#DFEAE1', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  emptyText: { flex: 1, color: '#61786A', fontSize: 9, lineHeight: 14 },
  message: { color: '#61786A', fontSize: 10, textAlign: 'center', marginTop: 24 },
  error: { color: '#B42318', fontSize: 10, textAlign: 'center', marginTop: 24 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  recordButton: { minHeight: 43, borderRadius: 11, backgroundColor: green, alignItems: 'center', justifyContent: 'center' },
  recordButtonText: { color: '#FFF', fontSize: 11 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
});
