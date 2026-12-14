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
import { getMyAgrochemicalApplications, type AgrochemicalApplication } from '@/services/agrochemical-api';
import { getTeaLand, type TeaLand, type TeaLandSector } from '@/services/tea-land-api';

const green = '#12552F';

export default function FarmerSectorDetailsScreen() {
  const { landId = '', sectorId = '' } = useLocalSearchParams<{ landId?: string; sectorId?: string }>();
  const [land, setLand] = useState<TeaLand | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applications, setApplications] = useState<AgrochemicalApplication[]>([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState('');

  useFocusEffect(useCallback(() => {
    if (!landId || !sectorId) {
      setError(!landId ? 'Tea land was not provided.' : 'Sector was not provided.');
      setLoading(false);
      setApplicationsError('A sector is required to load its agrochemical records.');
      setApplicationsLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setApplicationsLoading(true);
    setApplicationsError('');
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
    getMyAgrochemicalApplications(sectorId).then((items) => {
      if (active) setApplications(items);
    }).catch((loadError: unknown) => {
      if (active) setApplicationsError(loadError instanceof Error ? loadError.message : 'Could not load applications for this sector.');
    }).finally(() => {
      if (active) setApplicationsLoading(false);
    });
    return () => { active = false; };
  }, [landId, sectorId]));

  const sector = land?.sectors.find((item) => item.id === sectorId);
  const lastSprayed = applications.find((application) => application.chemicalType === 'Pesticide');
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
                    <ThemedText type="small" style={styles.statusSubtitle}>
                      {applicationsLoading
                        ? 'Last sprayed: Loading...'
                        : `Last sprayed: ${lastSprayed ? formatDate(lastSprayed.applicationDate) : applicationsError ? 'Could not load records' : 'No records available'}`}
                    </ThemedText>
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
                  <DetailValue label="Applications (12 months)" value={String(countApplicationsThisYear(applications))} />
                </View>

                <View style={styles.sectionHeading}>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>RECENT APPLICATIONS</ThemedText>
                </View>
                {applicationsLoading && <ThemedText type="small" style={styles.message}>Loading sector applications...</ThemedText>}
                {!!applicationsError && <ThemedText type="small" style={styles.error}>{applicationsError}</ThemedText>}
                {!applicationsLoading && !applicationsError && applications.length === 0 && (
                  <View style={styles.emptyApplications}>
                    <MaterialCommunityIcons name="flask-outline" size={21} color="#5D8B6D" />
                    <ThemedText type="small" style={styles.emptyText}>No agrochemical applications recorded for this sector.</ThemedText>
                  </View>
                )}
                {applications.map((application) => (
                  <View key={application.id} style={styles.applicationCard}>
                    <View style={styles.applicationHeader}>
                      <ThemedText type="smallBold" style={styles.applicationTitle}>
                        {application.productName}
                      </ThemedText>
                      <ThemedText type="smallBold" style={styles.applicationStatus}>
                        {application.status === 'pending' ? 'Pending' : application.status === 'verified' ? 'Verified' : 'Rejected'}
                      </ThemedText>
                    </View>
                    <ThemedText type="small" style={styles.applicationMeta}>
                      {application.chemicalType} · {application.quantity} {application.unit} · {formatDate(application.applicationDate)}
                    </ThemedText>
                    <ThemedText type="small" style={styles.applicationMeta}>Reason: {application.reason}</ThemedText>
                  </View>
                ))}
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

function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return value;
  }
  return `${day} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]} ${year}`;
}

function countApplicationsThisYear(applications: AgrochemicalApplication[]) {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  const cutoffDate = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
  return applications.filter((application) => application.applicationDate >= cutoffDate).length;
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
  applicationCard: { borderWidth: 1, borderColor: '#DFEAE1', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)', padding: 11, marginBottom: 8, gap: 5 },
  applicationHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  applicationTitle: { color: '#263F32', fontSize: 10, flex: 1 },
  applicationStatus: { color: '#6A6410', fontSize: 8, backgroundColor: '#FFF2C6', borderRadius: 9, paddingHorizontal: 7, paddingVertical: 3, overflow: 'hidden' },
  applicationMeta: { color: '#61786A', fontSize: 9 },
  message: { color: '#61786A', fontSize: 10, textAlign: 'center', marginTop: 24 },
  error: { color: '#B42318', fontSize: 10, textAlign: 'center', marginTop: 24 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  recordButton: { minHeight: 43, borderRadius: 11, backgroundColor: green, alignItems: 'center', justifyContent: 'center' },
  recordButtonText: { color: '#FFF', fontSize: 11 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
});
