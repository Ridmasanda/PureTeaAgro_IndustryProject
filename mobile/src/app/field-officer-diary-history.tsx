import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getFieldDiaryRecords, type FieldDiaryRecord } from '@/services/field-diary-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type DateRangeKey = 'all' | 'last30' | 'thisMonth' | 'lastMonth';

const dateRangeLabels: Record<DateRangeKey, string> = {
  all: 'All Dates',
  last30: 'Last 30 Days',
  thisMonth: 'This Month',
  lastMonth: 'Last Month',
};
const dateRangeOptions: { key: DateRangeKey; label: string }[] = [
  { key: 'all', label: dateRangeLabels.all },
  { key: 'last30', label: dateRangeLabels.last30 },
  { key: 'thisMonth', label: dateRangeLabels.thisMonth },
  { key: 'lastMonth', label: dateRangeLabels.lastMonth },
];

function toLocalDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getRangeBounds(range: DateRangeKey) {
  if (range === 'all') return { from: undefined, to: undefined };

  const today = new Date();
  const to = toLocalDateString(today);
  if (range === 'last30') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
    return { from: toLocalDateString(start), to };
  }
  if (range === 'thisMonth') {
    return { from: toLocalDateString(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  }
  return {
    from: toLocalDateString(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    to: toLocalDateString(new Date(today.getFullYear(), today.getMonth(), 0)),
  };
}

function formatDiaryDate(date: string) {
  const parsedDate = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsedDate.getTime()) ? date : parsedDate.toLocaleDateString();
}

function activityIcon(activity: string): IconName {
  if (activity === 'Pruning') return 'content-cut';
  if (activity === 'Fertilizer Application') return 'beaker-outline';
  if (activity === 'Chemical Application') return 'flask-outline';
  if (activity === 'Weed Control') return 'sprout-outline';
  if (activity === 'Soil / Water Management') return 'water-outline';
  if (activity === 'Other') return 'dots-horizontal';
  return 'leaf';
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
      <MaterialCommunityIcons name={icon} size={17} color={active ? '#087A4A' : '#8C9AA8'} />
      <ThemedText style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</ThemedText>
    </Pressable>
  );
}

function DiaryCard({ record, onPress }: { record: FieldDiaryRecord; onPress: () => void }) {
  const pending = record.status === 'Pending';

  return (
    <Pressable
      accessibilityLabel={`${formatDiaryDate(record.date)}, ${record.activity}, ${record.farmerName}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.recordCard, pressed && styles.pressed]}>
      <View style={styles.recordDate}>
        <ThemedText style={styles.recordSmall}>
          <MaterialCommunityIcons name="calendar-outline" size={12} color="#17865A" /> {formatDiaryDate(record.date)}
        </ThemedText>
        <ThemedText type="smallBold" style={styles.recordFarmer}>
          <MaterialCommunityIcons name="account-outline" size={12} color="#17865A" /> {record.farmerName}
        </ThemedText>
        <ThemedText style={styles.recordSmall}>
          <MaterialCommunityIcons name="sprout-outline" size={12} color="#17865A" /> {record.landName}
        </ThemedText>
      </View>
      <View style={styles.recordActivity}>
        <ThemedText type="smallBold" style={styles.activityName}>
          <MaterialCommunityIcons name={activityIcon(record.activity)} size={13} color="#07945E" /> {record.activity}
        </ThemedText>
        <ThemedText style={styles.recordSmall}>
          <MaterialCommunityIcons name="account-group-outline" size={12} color="#94A4AC" /> {record.workers} workers
        </ThemedText>
        <View style={[styles.recordStatus, pending && styles.pendingStatus]}>
          <ThemedText style={[styles.recordStatusText, pending && styles.pendingStatusText]}>
            {record.status}
          </ThemedText>
        </View>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={19} color="#91A8B1" />
    </Pressable>
  );
}

export default function FieldOfficerDiaryHistoryScreen() {
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState<FieldDiaryRecord[]>([]);
  const [selected, setSelected] = useState<FieldDiaryRecord | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeKey>('all');
  const [dateRangeOpen, setDateRangeOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecords = useCallback(async (range: DateRangeKey) => {
    const bounds = getRangeBounds(range);
    setLoading(true);
    setError('');
    try {
      const loadedRecords = await getFieldDiaryRecords(bounds.from, bounds.to);
      setRecords(loadedRecords);
      setSelected(loadedRecords[0] ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load field diary history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords(dateRange);
  }, [dateRange, loadRecords]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return records;
    return records.filter((record) =>
      `${record.farmerName} ${record.activity} ${record.landName}`.toLowerCase().includes(query),
    );
  }, [records, search]);
  const selectedRecord = selected
    ? filteredRecords.find((record) => record.id === selected.id) ?? filteredRecords[0] ?? null
    : null;

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView bounces={false} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={21} color="#167A4D" />
              </Pressable>
              <ThemedText type="smallBold" style={styles.headerTitle}>Field Diary History</ThemedText>
              <ThemedText style={styles.headerBrand}>PureTeaAgro</ThemedText>
            </View>

            <View style={styles.searchField}>
              <MaterialCommunityIcons name="magnify" size={17} color="#149467" />
              <TextInput
                accessibilityLabel="Search diary history"
                onChangeText={setSearch}
                placeholder="Search by farmer, land or activity..."
                placeholderTextColor="#8FA6A7"
                style={styles.searchInput}
                value={search}
              />
              <MaterialCommunityIcons name="leaf" size={14} color="#C3D99D" />
            </View>

            <Pressable accessibilityRole="button" onPress={() => setDateRangeOpen(true)} style={styles.dateRange}>
              <MaterialCommunityIcons name="calendar-month-outline" size={17} color="#148E5A" />
              <View style={styles.dateCopy}>
                <ThemedText type="smallBold" style={styles.dateTitle}>Date Range</ThemedText>
                <ThemedText style={styles.dateValue}>{dateRangeLabels[dateRange]}</ThemedText>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={17} color="#8AA2AC" />
            </Pressable>

            <ThemedText type="smallBold" style={styles.count}>
              {filteredRecords.length} diary {filteredRecords.length === 1 ? 'record' : 'records'}
            </ThemedText>
            <View style={styles.records}>
              {loading ? <ActivityIndicator color="#168B59" style={styles.status} /> : null}
              {error ? (
                <View style={styles.loadError}>
                  <ThemedText accessibilityRole="alert" style={styles.errorText}>{error}</ThemedText>
                  <Pressable accessibilityRole="button" onPress={() => void loadRecords(dateRange)}>
                    <ThemedText style={styles.retryText}>Retry</ThemedText>
                  </Pressable>
                </View>
              ) : null}
              {!loading && !error && filteredRecords.map((record) => (
                <DiaryCard key={record.id} record={record} onPress={() => setSelected(record)} />
              ))}
              {!loading && !error && filteredRecords.length === 0 && (
                <ThemedText style={styles.emptyText}>No diary records found for this range.</ThemedText>
              )}
            </View>

            {selectedRecord && !loading && !error ? (
              <View style={styles.detailPanel}>
                <View style={styles.detailHeader}>
                  <ThemedText type="smallBold" style={styles.detailTitle}>
                    <MaterialCommunityIcons name="file-document-outline" size={14} color="#18784E" /> Field Diary Details
                  </ThemedText>
                  <Pressable accessibilityLabel="Close diary details" accessibilityRole="button" onPress={() => setSelected(null)}>
                    <MaterialCommunityIcons name="close" size={16} color="#9AAEB0" />
                  </Pressable>
                </View>
                <View style={styles.detailGrid}>
                  <DetailValue label="DATE" value={formatDiaryDate(selectedRecord.date)} icon="calendar-outline" />
                  <DetailValue label="ACTIVITY" value={selectedRecord.activity} icon={activityIcon(selectedRecord.activity)} />
                  <DetailValue label="FARMER" value={selectedRecord.farmerName} icon="account-outline" />
                  <DetailValue label="WORKERS" value={String(selectedRecord.workers)} icon="account-group-outline" />
                  <DetailValue label="TEA LAND" value={selectedRecord.landName} icon="sprout-outline" />
                  <DetailValue label="WORKING HOURS" value={String(selectedRecord.workingHours)} icon="clock-outline" />
                  <DetailValue label="REMARKS" value={selectedRecord.remarks || '—'} icon="comment-outline" />
                  <DetailValue label="STATUS" value={selectedRecord.status} icon="check-circle-outline" />
                </View>
                <Pressable
                  accessibilityLabel="Back to diary list"
                  accessibilityRole="button"
                  onPress={() => setSelected(null)}
                  style={styles.backToList}>
                  <MaterialCommunityIcons name="arrow-left" size={14} color="#18784E" />
                  <ThemedText type="smallBold" style={styles.backToListText}>Back to List</ThemedText>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" active />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
          </View>
        </View>
      </SafeAreaView>
      <Modal
        animationType="fade"
        onRequestClose={() => setDateRangeOpen(false)}
        transparent
        visible={dateRangeOpen}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <ThemedText type="smallBold" style={styles.modalTitle}>Choose Date Range</ThemedText>
              <Pressable
                accessibilityLabel="Close date range options"
                accessibilityRole="button"
                onPress={() => setDateRangeOpen(false)}
                style={styles.modalClose}>
                <MaterialCommunityIcons name="close" size={20} color="#536372" />
              </Pressable>
            </View>
            {dateRangeOptions.map((option) => (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: dateRange === option.key }}
                key={option.key}
                onPress={() => {
                  setDateRange(option.key);
                  setDateRangeOpen(false);
                }}
                style={styles.rangeOption}>
                <ThemedText style={styles.rangeOptionText}>{option.label}</ThemedText>
                {dateRange === option.key ? (
                  <MaterialCommunityIcons name="check-circle" size={17} color="#168B59" />
                ) : null}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

function DetailValue({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  return (
    <View style={styles.detailValue}>
      <ThemedText style={styles.detailLabel}>
        <MaterialCommunityIcons name={icon} size={11} color="#168B59" /> {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.detailText}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  content: { paddingBottom: 12 },
  header: { height: 55, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, backgroundColor: 'rgba(250,255,251,0.75)' },
  backButton: { width: 28, height: 30, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#173E36', fontSize: 15, lineHeight: 20, marginLeft: 7 },
  headerBrand: { color: '#5AA486', fontSize: 7, lineHeight: 10 },
  searchField: { height: 32, borderRadius: 9, borderWidth: 1, borderColor: '#B9ECCE', backgroundColor: 'rgba(255,255,255,0.94)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginHorizontal: 12, marginTop: 10 },
  searchInput: { flex: 1, color: '#385850', fontSize: 9, paddingVertical: 0, marginHorizontal: 7 },
  dateRange: { height: 39, borderRadius: 9, borderWidth: 1, borderColor: '#B9ECCE', backgroundColor: 'rgba(255,255,255,0.95)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginHorizontal: 12, marginTop: 9 },
  dateCopy: { flex: 1, marginLeft: 8 },
  dateTitle: { color: '#304B4B', fontSize: 9, lineHeight: 12 },
  dateValue: { color: '#718782', fontSize: 8, lineHeight: 11 },
  count: { color: '#1A5940', fontSize: 9, lineHeight: 12, marginHorizontal: 13, marginTop: 12, marginBottom: 6 },
  records: { marginHorizontal: 12, gap: 7 },
  recordCard: { minHeight: 70, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: '#D6EEE0', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9 },
  recordDate: { flex: 1.05, gap: 3 },
  recordActivity: { flex: 1.2, gap: 3 },
  recordSmall: { color: '#788B8E', fontSize: 7, lineHeight: 10 },
  recordFarmer: { color: '#263F3F', fontSize: 8, lineHeight: 11 },
  activityName: { color: '#27443E', fontSize: 8, lineHeight: 11 },
  recordStatus: { alignSelf: 'flex-start', borderRadius: 8, backgroundColor: '#D9F6E6', paddingHorizontal: 7, paddingVertical: 2 },
  pendingStatus: { backgroundColor: '#FFF1BE' },
  recordStatusText: { color: '#1A8A54', fontSize: 7, lineHeight: 9 },
  pendingStatusText: { color: '#A87900' },
  emptyText: { color: '#718782', fontSize: 9, textAlign: 'center', paddingVertical: 24 },
  status: { paddingVertical: 20 },
  loadError: { alignItems: 'center', paddingVertical: 18 },
  errorText: { color: '#B42318', fontSize: 9, textAlign: 'center' },
  retryText: { color: '#168B59', fontSize: 9, fontWeight: '700', marginTop: 5 },
  detailPanel: { marginHorizontal: 3, marginTop: 14, borderRadius: 12, backgroundColor: 'rgba(238, 253, 244, 0.96)', borderWidth: 1, borderColor: '#D0EEDD', padding: 10 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  detailTitle: { color: '#245541', fontSize: 10, lineHeight: 14 },
  detailGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  detailValue: { width: '50%' },
  detailLabel: { color: '#87A29A', fontSize: 7, lineHeight: 10 },
  detailText: { color: '#2C4D42', fontSize: 8, lineHeight: 11, marginTop: 2 },
  backToList: { height: 27, borderRadius: 8, borderWidth: 1, borderColor: '#A5E7C4', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12 },
  backToListText: { color: '#18784E', fontSize: 8, lineHeight: 11 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,31,22,0.42)', justifyContent: 'center', paddingHorizontal: 26 },
  modalCard: { borderRadius: 14, backgroundColor: '#FFFFFF', padding: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  modalTitle: { color: '#245541', fontSize: 12 },
  modalClose: { padding: 4 },
  rangeOption: { minHeight: 40, borderTopWidth: 1, borderTopColor: '#E8EFEB', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rangeOptionText: { color: '#304B4B', fontSize: 10 },
  bottomNavigation: { height: 55, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#8C9AA8', fontSize: 7, lineHeight: 10 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
