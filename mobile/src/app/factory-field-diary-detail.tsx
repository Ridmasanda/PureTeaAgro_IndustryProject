import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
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
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import {
  getFactoryFieldDiary,
  type FactoryFieldDiary,
} from '@/services/factory-field-diary-api';

export default function FactoryFieldDiaryDetailScreen() {
  const { diaryId } = useLocalSearchParams<{ diaryId?: string }>();
  const [record, setRecord] = useState<FactoryFieldDiary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadRecord = useCallback(async () => {
    if (!diaryId) {
      setError('A diary ID is required.');
      setLoading(false);
      return;
    }
    try {
      setError('');
      setRecord(await getFactoryFieldDiary(diaryId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load this Field Officer diary.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [diaryId]);

  useFocusEffect(useCallback(() => {
    void loadRecord();
  }, [loadRecord]));

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#274434" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>Diary Details</ThemedText>
          <BrandHeaderLogo />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            void loadRecord();
          }} />}
          showsVerticalScrollIndicator={false}>
          {loading ? <ActivityIndicator color="#167A4D" /> : null}
          {!loading && error ? (
            <ThemedText accessibilityRole="alert" type="small" style={styles.message}>{error}</ThemedText>
          ) : null}
          {!loading && !error && record ? (
            <>
              <View style={styles.summaryCard}>
                <View style={styles.avatar}>
                  <MaterialCommunityIcons name="clipboard-text-outline" size={25} color="#197548" />
                </View>
                <View style={styles.summaryCopy}>
                  <ThemedText type="smallBold" style={styles.summaryTitle}>{record.activity}</ThemedText>
                  <ThemedText type="small" style={styles.summarySubtitle}>{formatDiaryDate(record.date)}</ThemedText>
                </View>
                <View style={styles.statusBadge}>
                  <ThemedText type="smallBold" style={styles.statusText}>{record.status}</ThemedText>
                </View>
              </View>
              <View style={styles.section}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>Field Officer</ThemedText>
                <DetailRow label="Name" value={record.fieldOfficerName} />
                <DetailRow label="Employee ID" value={record.fieldOfficerEmployeeId || '—'} />
              </View>
              <View style={styles.section}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>Farmer and land</ThemedText>
                <DetailRow label="Farmer" value={record.farmerName} />
                <DetailRow label="Farmer ID" value={record.farmerId} />
                <DetailRow label="District" value={record.farmerDistrict || '—'} />
                <DetailRow label="Tea land" value={record.landName} />
                <DetailRow label="Land ID" value={record.landId} />
              </View>
              <View style={styles.section}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>Diary entry</ThemedText>
                <DetailRow label="Date" value={formatDiaryDate(record.date)} />
                <DetailRow label="Activity" value={record.activity} />
                <DetailRow label="Visit type" value={record.visitType || '-'} />
                <DetailRow label="Advice" value={record.advice || '-'} />
                <DetailRow
                  label="Follow-up date"
                  value={record.followUpDate ? formatDiaryDate(record.followUpDate) : 'not available'}
                />
                <DetailRow label="Workers" value={String(record.workers)} />
                <DetailRow label="Working hours" value={String(record.workingHours)} />
                <DetailRow label="Remarks" value={record.remarks || '—'} />
                <DetailRow label="Submitted" value={formatTimestamp(record.createdAt)} />
              </View>
            </>
          ) : null}
        </ScrollView>
        <FactoryOfficerBottomNav activeTab="Books" />
      </SafeAreaView>
    </ImageBackground>
  );
}

function formatDiaryDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { timeZone: 'Asia/Colombo' });
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText type="small" style={styles.detailLabel}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.detailValue}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.82)' },
  safeArea: { flex: 1 },
  header: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43, 76, 53, 0.08)',
  },
  backButton: { width: 28, height: 36, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 14 },
  content: { paddingHorizontal: 12, paddingVertical: 10, gap: 9 },
  summaryCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCEADE',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  avatar: { width: 44, height: 44, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F3E7' },
  summaryCopy: { flex: 1 },
  summaryTitle: { color: '#204A34', fontSize: 12 },
  summarySubtitle: { color: '#718177', fontSize: 9, marginTop: 3 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: '#E2F3E7' },
  statusText: { color: '#267044', fontSize: 8 },
  section: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E9DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  sectionTitle: { color: '#254331', fontSize: 11, marginBottom: 5 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E8EEE8',
  },
  detailLabel: { width: '36%', color: '#748277', fontSize: 9 },
  detailValue: { flex: 1, color: '#35473A', fontSize: 10, textAlign: 'right' },
  message: { color: '#6B7B70', fontSize: 11, textAlign: 'center', paddingVertical: 28 },
});
