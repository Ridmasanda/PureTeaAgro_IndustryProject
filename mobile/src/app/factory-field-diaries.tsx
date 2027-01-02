import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import {
  getFactoryFieldDiaries,
  getFactoryFieldDiaryOfficers,
  type FactoryFieldDiary,
  type FactoryFieldDiaryOfficer,
} from '@/services/factory-field-diary-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function formatDiaryDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatOfficer(officer: FactoryFieldDiaryOfficer) {
  return `${officer.fullName}${officer.employeeId ? ` (${officer.employeeId})` : ''}`;
}

function DiaryCard({ record, onPress }: { record: FactoryFieldDiary; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatDiaryDate(record.date)}, ${record.fieldOfficerName}, ${record.activity}`}
      onPress={onPress}
      style={({ pressed }) => [styles.diaryCard, pressed && styles.pressed]}>
      <View style={styles.diaryCardHeader}>
        <View style={styles.diaryDate}>
          <MaterialCommunityIcons name="calendar-outline" size={15} color="#167A4D" />
          <ThemedText type="smallBold" style={styles.diaryDateText}>{formatDiaryDate(record.date)}</ThemedText>
        </View>
        <View style={styles.statusBadge}>
          <ThemedText type="smallBold" style={styles.statusText}>{record.status}</ThemedText>
        </View>
      </View>
      <ThemedText type="smallBold" numberOfLines={1} style={styles.activityText}>
        {record.activity}
      </ThemedText>
      <View style={styles.diaryMeta}>
        <Meta icon="account-outline" label={record.farmerName} />
        <Meta icon="map-marker-outline" label={record.landName} />
        <Meta icon="account-tie-outline" label={record.fieldOfficerName} />
      </View>
      <View style={styles.cardFooter}>
        <ThemedText type="small" style={styles.cardFooterText}>
          {record.workers} workers · {record.workingHours} hours
        </ThemedText>
        <MaterialCommunityIcons name="chevron-right" size={20} color="#71907E" />
      </View>
    </Pressable>
  );
}

function Meta({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.metaRow}>
      <MaterialCommunityIcons name={icon} size={14} color="#548066" />
      <ThemedText type="small" numberOfLines={1} style={styles.metaText}>{label}</ThemedText>
    </View>
  );
}

export default function FactoryFieldDiariesScreen() {
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [officerId, setOfficerId] = useState('');
  const [officers, setOfficers] = useState<FactoryFieldDiaryOfficer[]>([]);
  const [records, setRecords] = useState<FactoryFieldDiary[]>([]);
  const [officerPickerVisible, setOfficerPickerVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const requestVersion = useRef(0);

  useEffect(() => {
    let active = true;
    getFactoryFieldDiaryOfficers().then((result) => {
      if (active) setOfficers(result);
    }).catch((loadError: unknown) => {
      if (active) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load Field Officers.');
      }
    });
    return () => { active = false; };
  }, []);

  const loadRecords = useCallback(async () => {
    const requestId = ++requestVersion.current;
    try {
      setError('');
      if ((dateFrom.length >= 10 && !isIsoDate(dateFrom))
        || (dateTo.length >= 10 && !isIsoDate(dateTo))) {
        setRecords([]);
        setError('Enter filter dates in YYYY-MM-DD format.');
        return;
      }
      if (isIsoDate(dateFrom) && isIsoDate(dateTo) && dateFrom > dateTo) {
        setRecords([]);
        setError('The start date cannot be after the end date.');
        return;
      }
      const nextRecords = await getFactoryFieldDiaries({
        dateFrom: isIsoDate(dateFrom) ? dateFrom : undefined,
        dateTo: isIsoDate(dateTo) ? dateTo : undefined,
        officerId: officerId || undefined,
        search,
      });
      if (requestId === requestVersion.current) setRecords(nextRecords);
    } catch (loadError) {
      if (requestId === requestVersion.current) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load Field Officer diaries.');
      }
    } finally {
      if (requestId === requestVersion.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [dateFrom, dateTo, officerId, search]);

  useFocusEffect(useCallback(() => {
    void loadRecords();
  }, [loadRecords]));

  const selectedOfficer = officers.find((officer) => officer.id === officerId);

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
          <ThemedText type="smallBold" style={styles.headerTitle}>Field Officer Diaries</ThemedText>
          <BrandHeaderLogo />
        </View>
        <View style={styles.pageContent}>
          <View style={styles.searchWrap}>
            <MaterialCommunityIcons name="magnify" size={18} color="#63806C" />
            <TextInput
              accessibilityLabel="Search diaries by farmer, land or activity"
              onChangeText={setSearch}
              placeholder="Search farmer, land or activity..."
              placeholderTextColor="#819187"
              style={styles.searchInput}
              value={search}
            />
            {search ? (
              <Pressable accessibilityLabel="Clear search" onPress={() => setSearch('')}>
                <MaterialCommunityIcons name="close-circle" size={17} color="#829188" />
              </Pressable>
            ) : null}
          </View>
          <View style={styles.filterRow}>
            <TextInput
              accessibilityLabel="From date"
              onChangeText={setDateFrom}
              placeholder="From YYYY-MM-DD"
              placeholderTextColor="#819187"
              style={styles.dateInput}
              value={dateFrom}
            />
            <TextInput
              accessibilityLabel="To date"
              onChangeText={setDateTo}
              placeholder="To YYYY-MM-DD"
              placeholderTextColor="#819187"
              style={styles.dateInput}
              value={dateTo}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOfficerPickerVisible(true)}
            style={styles.officerFilter}>
            <MaterialCommunityIcons name="account-tie-outline" size={15} color="#4E7960" />
            <ThemedText type="small" numberOfLines={1} style={styles.officerFilterText}>
              {selectedOfficer ? formatOfficer(selectedOfficer) : 'All Field Officers'}
            </ThemedText>
            <MaterialCommunityIcons name="chevron-down" size={17} color="#66796D" />
          </Pressable>
          <ThemedText type="small" style={styles.recordCount}>
            {records.length} {records.length === 1 ? 'diary' : 'diaries'}
          </ThemedText>
          <ScrollView
            contentContainerStyle={styles.recordsList}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
              setRefreshing(true);
              void loadRecords();
            }} />}
            showsVerticalScrollIndicator={false}>
            {records.map((record) => (
              <DiaryCard
                key={record.id}
                record={record}
                onPress={() => router.push({
                  pathname: '/factory-field-diary-detail',
                  params: { diaryId: record.id },
                })}
              />
            ))}
            {loading ? <ActivityIndicator color="#167A4D" /> : null}
            {!loading && error ? (
              <ThemedText accessibilityRole="alert" type="small" style={styles.emptyText}>{error}</ThemedText>
            ) : null}
            {!loading && !error && records.length === 0 ? (
              <ThemedText type="small" style={styles.emptyText}>No Field Officer diaries match these filters.</ThemedText>
            ) : null}
          </ScrollView>
        </View>
        <FactoryOfficerBottomNav activeTab="Books" />
        <Modal
          transparent
          visible={officerPickerVisible}
          animationType="fade"
          onRequestClose={() => setOfficerPickerVisible(false)}>
          <Pressable style={styles.modalBackdrop} onPress={() => setOfficerPickerVisible(false)}>
            <View style={styles.modalCard}>
              <ThemedText type="smallBold" style={styles.modalTitle}>Filter by Field Officer</ThemedText>
              <ScrollView style={styles.modalOptions}>
                {['All Field Officers', ...officers.map(formatOfficer)].map((label) => (
                  <Pressable
                    accessibilityRole="button"
                    key={label}
                    onPress={() => {
                      setOfficerId(officers.find((officer) => formatOfficer(officer) === label)?.id || '');
                      setOfficerPickerVisible(false);
                    }}
                    style={styles.modalOption}>
                    <ThemedText type="small" style={styles.modalOptionText}>{label}</ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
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
    gap: 9,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43, 76, 53, 0.08)',
  },
  backButton: { width: 28, height: 36, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 14 },
  pageContent: { flex: 1, paddingHorizontal: 11, paddingTop: 9, paddingBottom: 7 },
  searchWrap: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E9E0',
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  searchInput: { flex: 1, height: 37, color: '#293D30', fontSize: 11, paddingVertical: 0 },
  filterRow: { flexDirection: 'row', gap: 7, marginTop: 7 },
  dateInput: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#DFE8DF',
    backgroundColor: 'rgba(255,255,255,0.94)',
    color: '#35473A',
    fontSize: 10,
  },
  officerFilter: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 7,
    paddingHorizontal: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#DFE8DF',
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  officerFilterText: { flex: 1, color: '#35473A', fontSize: 10 },
  recordCount: { color: '#758278', fontSize: 9, marginTop: 8, marginBottom: 5 },
  recordsList: { gap: 8, paddingBottom: 8 },
  diaryCard: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E0E9DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  diaryCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  diaryDate: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  diaryDateText: { color: '#345842', fontSize: 10 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, backgroundColor: '#E2F3E7' },
  statusText: { color: '#267044', fontSize: 8 },
  activityText: { color: '#204A34', fontSize: 12, marginTop: 6, marginBottom: 5 },
  diaryMeta: { gap: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1, color: '#526258', fontSize: 9 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 7,
    paddingTop: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EFF2EE',
  },
  cardFooterText: { color: '#728177', fontSize: 9 },
  emptyText: { color: '#6B7B70', fontSize: 11, textAlign: 'center', paddingVertical: 28 },
  modalBackdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 26, backgroundColor: 'rgba(20,35,25,0.34)' },
  modalCard: { maxHeight: '80%', padding: 15, borderRadius: 14, backgroundColor: '#FFFFFF' },
  modalTitle: { color: '#254331', fontSize: 13, marginBottom: 7 },
  modalOptions: { flexGrow: 0 },
  modalOption: { minHeight: 39, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E7ECE7' },
  modalOptionText: { color: '#405447', fontSize: 11 },
  pressed: { opacity: 0.84 },
});
