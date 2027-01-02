import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { getFieldDiaryRecords, type FieldDiaryRecord } from '@/services/field-diary-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type DateRangeKey = 'today' | 'last7' | 'last30' | 'all';

const dateRangeLabels: Record<DateRangeKey, string> = {
  today: 'Today',
  last7: 'Last 7 Days',
  last30: 'Last 30 Days',
  all: 'All',
};
const dateRangeOptions: DateRangeKey[] = ['today', 'last7', 'last30', 'all'];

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
  if (range === 'today') return { from: to, to };
  if (range === 'last30') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
    return { from: toLocalDateString(start), to };
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  return { from: toLocalDateString(start), to };
}

function formatDiaryDate(date: string) {
  const parsedDate = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatCreatedAt(date: string) {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? ''
    : parsedDate.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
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
      <View style={styles.recordContent}>
        <View style={styles.recordTopline}>
          <ThemedText style={styles.recordDateText}>
            <MaterialCommunityIcons name="calendar-outline" size={16} color="#176C45" /> {formatDiaryDate(record.date)}
          </ThemedText>
          <View style={[styles.recordStatus, pending && styles.pendingStatus]}>
            <ThemedText style={[styles.recordStatusText, pending && styles.pendingStatusText]}>
              {record.status}
            </ThemedText>
          </View>
        </View>
        <View style={styles.recordBody}>
          <View style={styles.farmerAvatar}>
            <MaterialCommunityIcons name="account" size={23} color="#137144" />
          </View>
          <View style={styles.recordIdentity}>
            <ThemedText type="smallBold" numberOfLines={1} style={styles.recordFarmer}>{record.farmerName}</ThemedText>
            <ThemedText numberOfLines={1} style={styles.recordLand}>{record.landName}</ThemedText>
          </View>
          <View style={styles.recordDivider} />
          <View style={styles.recordWork}>
            <ThemedText numberOfLines={1} style={styles.activityName}>
              <MaterialCommunityIcons name={activityIcon(record.activity)} size={16} color="#176C45" /> {record.activity}
            </ThemedText>
            <ThemedText style={styles.recordSmall}>
              <MaterialCommunityIcons name="account-group" size={15} color="#176C45" /> {record.workers} workers
            </ThemedText>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={23} color="#557267" />
        </View>
      </View>
    </Pressable>
  );
}

export default function FieldOfficerDiaryHistoryScreen() {
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState<FieldDiaryRecord[]>([]);
  const [selected, setSelected] = useState<FieldDiaryRecord | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeKey>('today');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRecords = useCallback((range: DateRangeKey) => {
    const bounds = getRangeBounds(range);
    return getFieldDiaryRecords(bounds.from, bounds.to);
  }, []);

  const loadRecords = async (range: DateRangeKey) => {
    setLoading(true);
    setError('');
    try {
      const loadedRecords = await fetchRecords(range);
      setRecords(loadedRecords);
      setSelected(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load field diary history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchRecords(dateRange)
      .then((loadedRecords) => {
        if (active) {
          setRecords(loadedRecords);
          setSelected(null);
          setError('');
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load field diary history.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateRange, fetchRecords]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return records;
    return records.filter((record) =>
      `${record.farmerName} ${record.farmerId} ${record.activity} ${record.landName} ${record.landId}`
        .toLowerCase()
        .includes(query),
    );
  }, [records, search]);
  const selectedRecord = selected
    ? records.find((record) => record.id === selected.id) ?? null
    : null;

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <View style={styles.header}>
            <Pressable
              accessibilityLabel={selectedRecord ? 'Back to history' : 'Go back'}
              accessibilityRole="button"
              onPress={() => {
                if (selectedRecord) setSelected(null);
                else router.back();
              }}
              style={styles.backButton}>
              <MaterialCommunityIcons name="arrow-left" size={22} color="#167A4D" />
            </Pressable>
            <ThemedText type="smallBold" style={styles.headerTitle}>
              {selectedRecord ? 'Diary Details' : 'Diary History'}
            </ThemedText>
            <BrandHeaderLogo />
          </View>

          {selectedRecord && !loading && !error ? (
            <ScrollView
              bounces={false}
              contentContainerStyle={styles.detailContent}
              showsVerticalScrollIndicator={false}>
              <View style={styles.personSummary}>
                <View style={styles.personAvatar}>
                  <MaterialCommunityIcons name="account" size={29} color="#157343" />
                </View>
                <View style={styles.summaryCopy}>
                  <ThemedText type="smallBold" style={styles.summaryTitle}>{selectedRecord.farmerName}</ThemedText>
                  <ThemedText style={styles.summarySubtitle}>Farmer ID · {selectedRecord.farmerId}</ThemedText>
                </View>
              </View>

              <View style={styles.landSummary}>
                <View style={styles.landThumb}>
                  <MaterialCommunityIcons name="image-outline" size={27} color="#367D4F" />
                </View>
                <View style={styles.summaryCopy}>
                  <ThemedText type="smallBold" style={styles.summaryTitle}>{selectedRecord.landName}</ThemedText>
                  <ThemedText style={styles.summarySubtitle}>Tea Land ID · {selectedRecord.landId}</ThemedText>
                </View>
              </View>

              <View style={styles.activitySection}>
                <View style={styles.activityHeading}>
                  <MaterialCommunityIcons name="leaf" size={19} color="#197548" />
                  <ThemedText type="smallBold" style={styles.activityHeadingText}>Activities</ThemedText>
                </View>
                <DetailValue
                  label="Activity"
                  value={selectedRecord.activity}
                  icon={activityIcon(selectedRecord.activity)}
                />
                <DetailValue label="Visit Type" value={selectedRecord.visitType || '—'} icon="clipboard-check-outline" />
                <DetailValue label="Advice" value={selectedRecord.advice || '—'} icon="lightbulb-on-outline" />
                <DetailValue
                  label="Follow-up Date"
                  value={selectedRecord.followUpDate ? formatDiaryDate(selectedRecord.followUpDate) : '—'}
                  icon="calendar-arrow-right"
                />
                <DetailValue label="Working Hours" value={String(selectedRecord.workingHours)} icon="clock-outline" />
                <DetailValue label="Workers" value={String(selectedRecord.workers)} icon="account-group-outline" />
                <DetailValue label="Remarks" value={selectedRecord.remarks || '—'} icon="comment-text-outline" />
                <DetailValue label="Status" value={selectedRecord.status} icon="check-circle-outline" />
              </View>

              <View style={styles.dateDetail}>
                <MaterialCommunityIcons name="calendar-month-outline" size={21} color="#197548" />
                <ThemedText style={styles.dateDetailText}>
                  {formatDiaryDate(selectedRecord.date)}
                  {formatCreatedAt(selectedRecord.createdAt) ? `, ${formatCreatedAt(selectedRecord.createdAt)}` : ''}
                </ThemedText>
              </View>

              <Pressable
                accessibilityLabel="Back to History"
                accessibilityRole="button"
                onPress={() => setSelected(null)}
                style={({ pressed }) => [styles.backToList, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={styles.backToListText}>Back to History</ThemedText>
              </Pressable>
            </ScrollView>
          ) : (
            <ScrollView bounces={false} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
              <View style={styles.searchField}>
                <MaterialCommunityIcons name="magnify" size={21} color="#176C45" />
                <TextInput
                  accessibilityLabel="Search by farmer or land"
                  onChangeText={setSearch}
                  placeholder="Search by farmer or land..."
                  placeholderTextColor="#667A70"
                  style={styles.searchInput}
                  value={search}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rangeChips}>
                {dateRangeOptions.map((option) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected: dateRange === option }}
                    key={option}
                    onPress={() => {
                      if (dateRange === option) return;
                      setSelected(null);
                      setLoading(true);
                      setError('');
                      setDateRange(option);
                    }}
                    style={[styles.rangeChip, dateRange === option && styles.rangeChipSelected]}>
                    <ThemedText style={[styles.rangeChipText, dateRange === option && styles.rangeChipTextSelected]}>
                      {dateRangeLabels[option]}
                    </ThemedText>
                  </Pressable>
                ))}
              </ScrollView>

              <ThemedText type="smallBold" style={styles.count}>
                {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}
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
                {!loading && !error && filteredRecords.length === 0 ? (
                  <ThemedText style={styles.emptyText}>
                    {search.trim() ? 'No diary records match your search.' : 'No diary records found for this period.'}
                  </ThemedText>
                ) : null}
              </View>
            </ScrollView>
          )}

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" active />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function DetailValue({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  return (
    <View style={styles.detailValue}>
      <MaterialCommunityIcons name={icon} size={18} color="#176C45" />
      <ThemedText style={styles.detailLabel}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.detailText}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, backgroundColor: 'rgba(250,255,251,0.76)' },
  backButton: { width: 38, height: 40, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#173E36', fontSize: 18, lineHeight: 24, marginLeft: 7 },
  headerBrand: { color: '#397B59', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  content: { paddingTop: 12, paddingBottom: 18 },
  searchField: { height: 47, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(185,236,206,0.95)', backgroundColor: 'rgba(255,255,255,0.9)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginHorizontal: 12 },
  searchInput: { flex: 1, color: '#263F36', fontSize: 14, paddingVertical: 0, marginHorizontal: 9 },
  rangeChips: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 12 },
  rangeChip: { minHeight: 39, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(220,233,225,0.95)', backgroundColor: 'rgba(255,255,255,0.82)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15 },
  rangeChipSelected: { backgroundColor: '#087A4A', borderColor: '#087A4A' },
  rangeChipText: { color: '#344E42', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  rangeChipTextSelected: { color: '#FFFFFF' },
  count: { color: '#214D39', fontSize: 15, lineHeight: 21, marginHorizontal: 14, marginTop: 3, marginBottom: 9 },
  records: { marginHorizontal: 12, gap: 10 },
  recordCard: { minHeight: 111, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: 'rgba(211,234,219,0.95)', paddingHorizontal: 11, paddingVertical: 10 },
  recordContent: { flex: 1 },
  recordTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recordDateText: { color: '#344E42', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  recordStatus: { borderRadius: 14, backgroundColor: '#D9F6E6', paddingHorizontal: 11, paddingVertical: 5 },
  pendingStatus: { backgroundColor: '#FFF0C4' },
  recordStatusText: { color: '#176B3F', fontSize: 12, lineHeight: 16, fontWeight: '700' },
  pendingStatusText: { color: '#9A6800' },
  recordBody: { flex: 1, flexDirection: 'row', alignItems: 'center', marginTop: 9 },
  farmerAvatar: { width: 40, height: 40, borderRadius: 21, backgroundColor: 'rgba(217,243,224,0.95)', alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  recordIdentity: { flex: 1, minWidth: 0 },
  recordFarmer: { color: '#1F352B', fontSize: 14, lineHeight: 19 },
  recordLand: { color: '#405A4D', fontSize: 13, lineHeight: 18, marginTop: 2 },
  recordDivider: { width: 1, height: 42, backgroundColor: 'rgba(211,224,215,0.95)', marginHorizontal: 9 },
  recordWork: { flex: 1.05, gap: 6 },
  activityName: { color: '#344E42', fontSize: 12, lineHeight: 16 },
  recordSmall: { color: '#405A4D', fontSize: 12, lineHeight: 16 },
  emptyText: { color: '#435F53', fontSize: 14, lineHeight: 20, textAlign: 'center', paddingVertical: 30, paddingHorizontal: 15 },
  status: { paddingVertical: 28 },
  loadError: { alignItems: 'center', paddingVertical: 22 },
  errorText: { color: '#A32620', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  retryText: { color: '#087A4A', fontSize: 14, fontWeight: '700', marginTop: 6 },
  detailContent: { paddingHorizontal: 13, paddingTop: 13, paddingBottom: 18 },
  personSummary: { minHeight: 81, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(220,233,225,0.9)' },
  personAvatar: { width: 57, height: 57, borderRadius: 29, backgroundColor: 'rgba(217,243,224,0.96)', alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  summaryCopy: { flex: 1 },
  summaryTitle: { color: '#20382B', fontSize: 17, lineHeight: 23 },
  summarySubtitle: { color: '#536B5E', fontSize: 14, lineHeight: 19, marginTop: 2 },
  landSummary: { minHeight: 88, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(220,233,225,0.9)' },
  landThumb: { width: 72, height: 58, borderRadius: 11, backgroundColor: 'rgba(207,237,204,0.92)', alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  activitySection: { marginTop: 12, borderRadius: 13, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.8)' },
  activityHeading: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, backgroundColor: 'rgba(225,248,225,0.88)' },
  activityHeadingText: { color: '#244B34', fontSize: 16, lineHeight: 22 },
  detailValue: { minHeight: 47, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 11, borderBottomWidth: 1, borderBottomColor: 'rgba(224,235,227,0.92)' },
  detailLabel: { width: '37%', color: '#365347', fontSize: 13, lineHeight: 18 },
  detailText: { flex: 1, color: '#23382D', fontSize: 14, lineHeight: 19, textAlign: 'left' },
  dateDetail: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 15 },
  dateDetailText: { color: '#304A3B', fontSize: 14, lineHeight: 19 },
  backToList: { minHeight: 49, borderRadius: 25, backgroundColor: '#087A3B', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  backToListText: { color: '#FFFFFF', fontSize: 15, lineHeight: 20 },
  bottomNavigation: { height: 60, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#667A70', fontSize: 10, lineHeight: 14 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
