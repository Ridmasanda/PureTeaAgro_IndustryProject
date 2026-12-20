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
import { getMyLeafCollections, type LeafCollection } from '@/services/leaf-collection-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type DateRange = 'today' | 'last7' | 'last30' | 'all';

const dateRanges: { key: DateRange; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'last7', label: 'Last 7 Days' },
  { key: 'last30', label: 'Last 30 Days' },
  { key: 'all', label: 'All' },
];

const qualityScores: Record<LeafCollection['quality'], number> = {
  Good: 3,
  Average: 2,
  Poor: 1,
};

function formatCollectionDate(collectionDate: string) {
  const parsedDate = new Date(`${collectionDate}T12:00:00`);
  return Number.isNaN(parsedDate.getTime())
    ? collectionDate
    : parsedDate.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatCollectionTime(collectionTime: string) {
  const [hours, minutes] = collectionTime.split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return collectionTime;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function matchesDateRange(collectionDate: string, range: DateRange) {
  if (range === 'all') return true;
  const today = new Date();
  const collectionDay = new Date(`${collectionDate}T12:00:00`);
  if (Number.isNaN(collectionDay.getTime())) return false;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (range === 'last7') start.setDate(start.getDate() - 6);
  if (range === 'last30') start.setDate(start.getDate() - 29);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
  return collectionDay >= start && collectionDay <= end;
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

function CollectionCard({ collection, onPress }: { collection: LeafCollection; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${collection.farmerName}, ${collection.weightKg} kg, ${collection.quality}`}
      onPress={onPress}
      style={({ pressed }) => [styles.collectionCard, pressed && styles.pressed]}>
      <View style={styles.collectionHeader}>
        <View style={styles.farmerAvatar}>
          <MaterialCommunityIcons name="account" size={24} color="#156B42" />
        </View>
        <View style={styles.farmerCopy}>
          <ThemedText numberOfLines={1} type="smallBold" style={styles.farmerName}>{collection.farmerName}</ThemedText>
          <ThemedText numberOfLines={1} style={styles.farmerId}>
            {collection.farmerDistrict ?? 'Registered farmer'} · {collection.landName}
          </ThemedText>
          <ThemedText style={styles.cardMetaText}>
            {collection.weightKg} kg <ThemedText style={styles.metaDot}>•</ThemedText> {collection.quality}
            <ThemedText style={styles.metaDot}> • </ThemedText>{formatCollectionDate(collection.collectionDate)}, {formatCollectionTime(collection.collectionTime)}
          </ThemedText>
        </View>
        <View style={styles.recordedBadge}>
          <ThemedText style={styles.recordedText}>Recorded</ThemedText>
          <MaterialCommunityIcons name="chevron-right" size={16} color="#168C56" />
        </View>
      </View>
    </Pressable>
  );
}

function Meta({
  icon,
  label,
  caption,
  color = '#168C56',
}: {
  icon: IconName;
  label: string;
  caption: string;
  color?: string;
}) {
  return (
    <View style={styles.meta}>
      <MaterialCommunityIcons name={icon} size={14} color={color} />
      <View>
        <ThemedText type="smallBold" style={styles.metaLabel}>{label}</ThemedText>
        <ThemedText style={styles.metaCaption}>{caption}</ThemedText>
      </View>
    </View>
  );
}

export default function FieldOfficerCollectionHistoryScreen() {
  const [search, setSearch] = useState('');
  const [collections, setCollections] = useState<LeafCollection[]>([]);
  const [dateRange, setDateRange] = useState<DateRange>('today');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCollections = useCallback(() => getMyLeafCollections(), []);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCollections(await fetchCollections());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load collection history.');
    } finally {
      setLoading(false);
    }
  }, [fetchCollections]);

  useEffect(() => {
    let active = true;
    void fetchCollections()
      .then((result) => {
        if (active) setCollections(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load collection history.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchCollections]);

  const filteredCollections = useMemo(() => {
    const query = search.trim().toLowerCase();
    return collections.filter((collection) => {
      if (!matchesDateRange(collection.collectionDate, dateRange)) return false;
      if (!query) return true;
      return `${collection.farmerName} ${collection.farmerId} ${collection.farmerDistrict ?? ''} ${collection.landName} ${collection.vehicleNumber} ${collection.collectorName}`
        .toLowerCase()
        .includes(query);
    });
  }, [collections, dateRange, search]);
  const selectedCollection = selectedId
    ? collections.find((collection) => collection.id === selectedId) ?? null
    : null;
  const totalWeight = filteredCollections.reduce((total, collection) => total + Number(collection.weightKg), 0);
  const averageQualityScore = filteredCollections.length
    ? filteredCollections.reduce((total, collection) => total + qualityScores[collection.quality], 0) / filteredCollections.length
    : 0;
  const averageQuality = averageQualityScore >= 2.5
    ? 'Good'
    : averageQualityScore >= 1.5
      ? 'Average'
      : filteredCollections.length
        ? 'Poor'
        : '—';

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView bounces={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable
                accessibilityLabel={selectedCollection ? 'Back to collection history' : 'Go back'}
                accessibilityRole="button"
                onPress={() => {
                  if (selectedCollection) setSelectedId(null);
                  else router.back();
                }}
                style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={21} color="#16834B" />
              </Pressable>
              <ThemedText type="smallBold" style={styles.headerTitle}>
                {selectedCollection ? 'Collection Details' : 'Green Leaf Collections'}
              </ThemedText>
              <BrandHeaderLogo />
            </View>

            {selectedCollection ? (
              <View style={styles.detailContent}>
                <View style={styles.personSummary}>
                  <View style={styles.detailFarmerAvatar}>
                    <MaterialCommunityIcons name="account" size={30} color="#156B42" />
                  </View>
                  <View style={styles.detailFarmerCopy}>
                    <ThemedText type="smallBold" style={styles.detailFarmerName}>{selectedCollection.farmerName}</ThemedText>
                    <ThemedText style={styles.detailSubtext}>
                      {selectedCollection.farmerDistrict ?? 'Registered farmer'}
                    </ThemedText>
                  </View>
                  <View style={styles.activeBadge}>
                    <ThemedText style={styles.activeText}>Recorded</ThemedText>
                  </View>
                </View>

                <View style={styles.detailLand}>
                  <View style={styles.landImage}>
                    <MaterialCommunityIcons name="image-outline" size={26} color="#367D4F" />
                  </View>
                  <View style={styles.detailFarmerCopy}>
                    <ThemedText type="smallBold" style={styles.detailLandName}>{selectedCollection.landName}</ThemedText>
                    <ThemedText style={styles.detailSubtext}>Green Leaf Collection</ThemedText>
                  </View>
                </View>

                <View style={styles.detailStats}>
                  <Meta icon="scale-balance" label={`${selectedCollection.weightKg} kg`} caption="Weight" />
                  <Meta
                    icon="star"
                    label={selectedCollection.quality}
                    caption="Quality"
                    color={selectedCollection.quality === 'Good' ? '#168C56' : selectedCollection.quality === 'Average' ? '#D69400' : '#D84343'}
                  />
                </View>

                <View style={styles.detailRows}>
                  <DetailRow icon="truck-outline" label="Vehicle" value={selectedCollection.vehicleNumber} />
                  <DetailRow icon="account-outline" label="Collector" value={selectedCollection.collectorName} />
                  <DetailRow
                    icon="calendar-clock"
                    label="Date & Time"
                    value={`${formatCollectionDate(selectedCollection.collectionDate)} · ${formatCollectionTime(selectedCollection.collectionTime)}`}
                  />
                  <DetailRow icon="comment-outline" label="Remarks" value={selectedCollection.remarks || '—'} />
                </View>

                <View style={styles.successNotice}>
                  <MaterialCommunityIcons name="check-circle" size={18} color="#168C56" />
                  <ThemedText type="smallBold" style={styles.successNoticeText}>Collection Recorded Successfully</ThemedText>
                </View>

                <Pressable
                  accessibilityLabel="Back to History"
                  accessibilityRole="button"
                  onPress={() => setSelectedId(null)}
                  style={({ pressed }) => [styles.backToHistory, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="arrow-left" size={17} color="#FFFFFF" />
                  <ThemedText type="smallBold" style={styles.backToHistoryText}>Back to History</ThemedText>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.searchField}>
                  <MaterialCommunityIcons name="magnify" size={19} color="#176C45" />
                  <TextInput
                    accessibilityLabel="Search farmer or land"
                    onChangeText={setSearch}
                    placeholder="Search farmer or land..."
                    placeholderTextColor="#657A6C"
                    style={styles.searchInput}
                    value={search}
                  />
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rangeChips}>
                  {dateRanges.map((range) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: dateRange === range.key }}
                      key={range.key}
                      onPress={() => setDateRange(range.key)}
                      style={[styles.rangeChip, dateRange === range.key && styles.rangeChipSelected]}>
                      <ThemedText style={[styles.rangeText, dateRange === range.key && styles.rangeTextSelected]}>
                        {range.label}
                      </ThemedText>
                    </Pressable>
                  ))}
                </ScrollView>

                <View style={styles.summaryStats}>
                  <Meta
                    icon="calendar-check-outline"
                    label={String(filteredCollections.length)}
                    caption={`${dateRanges.find((range) => range.key === dateRange)?.label ?? 'All'} Collections`}
                  />
                  <Meta icon="scale-balance" label={`${totalWeight.toLocaleString()} kg`} caption="Total Weight" />
                  <Meta icon="star" label={averageQuality} caption="Avg Quality" color="#D69400" />
                </View>

                <View style={styles.sectionRow}>
                  <ThemedText type="smallBold" style={styles.todayText}>Recent Collections</ThemedText>
                  <ThemedText style={styles.collectionCount}>{filteredCollections.length} collections</ThemedText>
                </View>

                <View style={styles.cards}>
                  {loading ? <ActivityIndicator color="#168C56" style={styles.status} /> : null}
                  {error ? (
                    <View style={styles.loadError}>
                      <ThemedText accessibilityRole="alert" style={styles.errorText}>{error}</ThemedText>
                      <Pressable accessibilityRole="button" onPress={() => void loadCollections()}>
                        <ThemedText style={styles.retryText}>Retry</ThemedText>
                      </Pressable>
                    </View>
                  ) : null}
                  {!loading && !error && filteredCollections.map((collection) => (
                    <CollectionCard
                      key={collection.id}
                      collection={collection}
                      onPress={() => setSelectedId(collection.id)}
                    />
                  ))}
                  {!loading && !error && filteredCollections.length === 0 && (
                    <ThemedText style={styles.emptyText}>
                      {search.trim() ? 'No collections match your search.' : 'No collections found for this period.'}
                    </ThemedText>
                  )}
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
            <BottomTab icon="leaf" label="Collections" active />
            <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <MaterialCommunityIcons name={icon} size={18} color="#176D43" />
      <ThemedText style={styles.detailLabel}>{label}</ThemedText>
      <ThemedText numberOfLines={2} style={styles.detailValue}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  content: { paddingBottom: 16 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, backgroundColor: 'rgba(250,255,251,0.76)' },
  backButton: { width: 38, height: 40, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#173E36', fontSize: 17, lineHeight: 23, marginLeft: 7 },
  headerBrand: { color: '#397B59', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  searchField: { height: 43, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(185,226,196,0.95)', backgroundColor: 'rgba(255,255,255,0.86)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, marginHorizontal: 10, marginTop: 10 },
  searchInput: { flex: 1, color: '#263F32', fontSize: 13, paddingVertical: 0, marginLeft: 8 },
  rangeChips: { flexDirection: 'row', gap: 7, paddingHorizontal: 10, paddingVertical: 10 },
  rangeChip: { minHeight: 34, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(218,233,222,0.95)', backgroundColor: 'rgba(255,255,255,0.82)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  rangeChipSelected: { backgroundColor: '#087A4A', borderColor: '#087A4A' },
  rangeText: { color: '#345246', fontSize: 11, lineHeight: 15, fontWeight: '600' },
  rangeTextSelected: { color: '#FFFFFF' },
  summaryStats: { minHeight: 65, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 10, paddingHorizontal: 9, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(205,234,211,0.92)', backgroundColor: 'rgba(232,250,234,0.79)' },
  meta: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  metaLabel: { color: '#244634', fontSize: 12, lineHeight: 16, fontWeight: '700' },
  metaCaption: { color: '#536E5D', fontSize: 9, lineHeight: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 11, marginTop: 12, marginBottom: 7 },
  todayText: { color: '#224D3D', fontSize: 15, lineHeight: 20 },
  collectionCount: { color: '#1D8151', fontSize: 11, lineHeight: 15, backgroundColor: 'rgba(227,246,233,0.88)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 },
  cards: { marginHorizontal: 9, gap: 8 },
  collectionCard: { minHeight: 76, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.84)', borderWidth: 1, borderColor: 'rgba(217,237,224,0.95)', paddingHorizontal: 9, paddingVertical: 8 },
  collectionHeader: { minHeight: 58, flexDirection: 'row', alignItems: 'center' },
  farmerAvatar: { width: 42, height: 42, borderRadius: 22, backgroundColor: 'rgba(201,239,215,0.96)', alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  farmerCopy: { flex: 1, minWidth: 0 },
  farmerName: { color: '#20382B', fontSize: 13, lineHeight: 18 },
  farmerId: { color: '#526D5E', fontSize: 10, lineHeight: 14, marginTop: 1 },
  cardMetaText: { color: '#385A47', fontSize: 10, lineHeight: 14, marginTop: 2 },
  metaDot: { color: '#168C56', fontSize: 10 },
  recordedBadge: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 1, borderRadius: 14, backgroundColor: 'rgba(224,248,232,0.92)', paddingLeft: 8, paddingRight: 3, paddingVertical: 4 },
  recordedText: { color: '#168C56', fontSize: 10, lineHeight: 13, fontWeight: '600' },
  detailContent: { flex: 1, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 18 },
  personSummary: { minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(218,233,222,0.9)' },
  detailFarmerAvatar: { width: 54, height: 54, borderRadius: 28, backgroundColor: 'rgba(201,239,215,0.96)', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  detailFarmerCopy: { flex: 1 },
  detailFarmerName: { color: '#20382B', fontSize: 16, lineHeight: 22 },
  detailSubtext: { color: '#536E5D', fontSize: 12, lineHeight: 16, marginTop: 2 },
  activeBadge: { borderRadius: 12, backgroundColor: 'rgba(220,247,228,0.94)', paddingHorizontal: 10, paddingVertical: 5 },
  activeText: { color: '#168C56', fontSize: 10, lineHeight: 14, fontWeight: '700' },
  detailLand: { minHeight: 77, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: 'rgba(218,233,222,0.9)' },
  landImage: { width: 72, height: 56, borderRadius: 10, backgroundColor: 'rgba(203,233,196,0.95)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  detailLandName: { color: '#20382B', fontSize: 15, lineHeight: 21 },
  detailStats: { minHeight: 65, flexDirection: 'row', alignItems: 'center', marginTop: 10, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(217,237,224,0.95)', backgroundColor: 'rgba(255,255,255,0.82)' },
  detailRows: { marginTop: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(217,237,224,0.95)', backgroundColor: 'rgba(255,255,255,0.82)', paddingHorizontal: 10 },
  detailRow: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 9, borderBottomWidth: 1, borderBottomColor: 'rgba(225,237,228,0.9)' },
  detailLabel: { width: 83, color: '#405E4D', fontSize: 12, lineHeight: 16 },
  detailValue: { flex: 1, color: '#20382B', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  successNotice: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, backgroundColor: 'rgba(224,248,232,0.88)', marginTop: 12 },
  successNoticeText: { color: '#176B3F', fontSize: 12, lineHeight: 17 },
  backToHistory: { minHeight: 45, borderRadius: 23, backgroundColor: '#087A3B', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 11 },
  backToHistoryText: { color: '#FFFFFF', fontSize: 14, lineHeight: 19 },
  emptyText: { textAlign: 'center', color: '#425F53', paddingVertical: 30, fontSize: 13, lineHeight: 19 },
  status: { paddingVertical: 22 },
  loadError: { alignItems: 'center', paddingVertical: 20 },
  errorText: { color: '#A32620', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  retryText: { color: '#168C56', fontSize: 13, fontWeight: '700', marginTop: 5 },
  bottomNavigation: { height: 59, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#667A70', fontSize: 10, lineHeight: 14 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
