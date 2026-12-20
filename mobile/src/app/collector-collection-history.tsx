import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { CollectorDashboardShell } from '@/app/collector-dashboard-shell';
import { getMyGreenLeafCollections } from '@/services/green-leaf-collection-api';

type CollectionStatus = 'Recorded' | 'Pending' | 'Completed';
type FilterKey = 'farmer' | 'factory' | 'status';
type CollectionRecord = {
  id: string;
  farmer: string;
  weight: string;
  date: string;
  time: string;
  factory: string;
  status: CollectionStatus;
};

const filterLabels: Record<FilterKey, string> = {
  farmer: 'Farmer',
  factory: 'Factory',
  status: 'Status',
};

const filterDefaults: Record<FilterKey, string> = {
  farmer: 'All Farmers',
  factory: 'All Factories',
  status: 'All Status',
};

export default function CollectorCollectionHistoryScreen() {
  const [filters, setFilters] = useState(filterDefaults);
  const [expandedFilter, setExpandedFilter] = useState<FilterKey | null>(null);
  const [records, setRecords] = useState<CollectionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setIsLoading(true);
      setLoadError('');

      getMyGreenLeafCollections()
        .then((collections) => {
          if (!isActive) return;
          setRecords(collections.map((collection) => ({
            id: `COL-${collection.id.slice(0, 8).toUpperCase()}`,
            farmer: collection.farmerName ?? collection.farmerCode ?? 'Unknown Farmer',
            weight: `${collection.weightKg} kg`,
            date: collection.collectionDate,
            time: collection.collectionTime,
            factory: collection.factoryDestination,
            status: 'Recorded',
          })));
        })
        .catch((error: unknown) => {
          if (!isActive) return;
          setLoadError(error instanceof Error ? error.message : 'Could not load collection history.');
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, []),
  );

  const filterOptions: Record<FilterKey, string[]> = {
    farmer: ['All Farmers', ...Array.from(new Set(records.map((record) => record.farmer)))],
    factory: ['All Factories', ...Array.from(new Set(records.map((record) => record.factory)))],
    status: ['All Status', 'Recorded', 'Pending', 'Completed'],
  };
  const filteredRecords = records.filter((record) => (
    (filters.farmer === 'All Farmers' || record.farmer === filters.farmer)
    && (filters.factory === 'All Factories' || record.factory === filters.factory)
    && (filters.status === 'All Status' || record.status === filters.status)
  ));

  function renderFilter(key: FilterKey, icon: 'account-outline' | 'factory' | 'check-circle') {
    const expanded = expandedFilter === key;
    return (
      <View key={key}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpandedFilter(expanded ? null : key)}
          style={styles.filterRow}>
          <MaterialCommunityIcons name={icon} size={16} color="#31764A" />
          <View style={styles.filterText}>
            <ThemedText type="smallBold" style={styles.filterLabel}>{filterLabels[key]}</ThemedText>
            <ThemedText type="small" style={styles.filterValue}>{filters[key]}</ThemedText>
          </View>
          <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color="#789080" />
        </Pressable>
        {expanded && (
          <View style={styles.options}>
            {filterOptions[key].map((option) => (
              <Pressable
                key={option}
                onPress={() => {
                  setFilters((current) => ({ ...current, [key]: option }));
                  setExpandedFilter(null);
                }}
                style={styles.option}>
                <ThemedText type="small" style={styles.optionText}>{option}</ThemedText>
                {filters[key] === option && <MaterialCommunityIcons name="check" size={16} color="#247840" />}
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  }

  return (
    <CollectorDashboardShell activeTab="Collections">
          <View style={styles.header}>
            <Pressable
              accessibilityLabel="Go back to collector home"
              accessibilityRole="button"
              onPress={() => router.replace('/collector-home')}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="arrow-left" size={25} color="#FFFFFF" />
            </Pressable>
            <ThemedText type="smallBold" style={styles.headerTitle}>Collection History</ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create new collection"
              onPress={() => router.push('/collector-new-collection')}
              style={({ pressed }) => [styles.newCollectionButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus" size={19} color="#08763B" />
              <ThemedText type="smallBold" style={styles.newCollectionText}>New</ThemedText>
            </Pressable>
          </View>
          <View style={styles.filtersCard}>
            <View style={styles.dateRow}>
              <MaterialCommunityIcons name="calendar-month-outline" size={16} color="#31764A" />
              <View style={styles.filterText}>
                <ThemedText type="smallBold" style={styles.filterLabel}>Date</ThemedText>
                <ThemedText type="small" style={styles.filterValue}>All Dates</ThemedText>
              </View>
              <MaterialCommunityIcons name="calendar" size={15} color="#789080" />
            </View>
            {renderFilter('farmer', 'account-outline')}
            {renderFilter('factory', 'factory')}
            {renderFilter('status', 'check-circle')}
          </View>
          <View style={styles.records}>
            {isLoading && (
              <View style={styles.empty}>
                <ThemedText type="small" style={styles.emptyText}>Loading collection history...</ThemedText>
              </View>
            )}
            {!isLoading && loadError ? (
              <View style={styles.empty}>
                <ThemedText type="small" style={styles.emptyText}>{loadError}</ThemedText>
              </View>
            ) : null}
            {!isLoading && !loadError && filteredRecords.map((record) => (
              <Pressable
                accessibilityRole="button"
                key={record.id}
                style={({ pressed }) => [styles.recordCard, pressed && styles.pressed]}>
                <View style={styles.recordIcon}>
                  <MaterialCommunityIcons name="leaf" size={22} color="#3B9148" />
                </View>
                <View style={styles.recordDetails}>
                  <View style={styles.recordTitleRow}>
                    <ThemedText type="smallBold" style={styles.recordId}>{record.id}</ThemedText>
                    <View style={[styles.statusPill, record.status === 'Pending' ? styles.pending : styles.done]}>
                      <ThemedText type="smallBold" style={[styles.statusText, record.status === 'Pending' && styles.pendingText]}>
                        {record.status}
                      </ThemedText>
                    </View>
                  </View>
                  <ThemedText type="small" style={styles.farmer}>{record.farmer}</ThemedText>
                  <View style={styles.meta}>
                    <MaterialCommunityIcons name="calendar-outline" size={12} color="#559060" />
                    <ThemedText type="small" style={styles.metaText}>{record.date}</ThemedText>
                    <MaterialCommunityIcons name="clock-outline" size={12} color="#559060" />
                    <ThemedText type="small" style={styles.metaText}>{record.time}</ThemedText>
                    <MaterialCommunityIcons name="weight-kilogram" size={12} color="#559060" />
                    <ThemedText type="small" style={styles.metaText}>{record.weight}</ThemedText>
                  </View>
                  <View style={styles.meta}>
                    <MaterialCommunityIcons name="factory" size={12} color="#559060" />
                    <ThemedText type="small" style={styles.metaText}>{record.factory}</ThemedText>
                  </View>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={19} color="#54815F" />
              </Pressable>
            ))}
            {!isLoading && !loadError && filteredRecords.length === 0 && (
              <View style={styles.empty}>
                <ThemedText type="small" style={styles.emptyText}>No collection records match these filters.</ThemedText>
              </View>
            )}
          </View>
    </CollectorDashboardShell>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.88 },
  header: {
    minHeight: 74,
    marginHorizontal: -16,
    marginTop: -4,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#08763B',
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 21,
    lineHeight: 27,
    textAlign: 'center',
  },
  newCollectionButton: {
    minHeight: 42,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    marginLeft: 7,
  },
  newCollectionText: { color: '#08763B', fontSize: 13, lineHeight: 17 },
  filtersCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E0ECE2',
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 14,
    marginBottom: 13,
  },
  dateRow: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2ED',
    paddingHorizontal: 2,
  },
  filterRow: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2ED',
    paddingHorizontal: 2,
  },
  filterText: { flex: 1, marginLeft: 8 },
  filterLabel: { color: '#375640', fontSize: 14, lineHeight: 18 },
  filterValue: { color: '#789080', fontSize: 13, lineHeight: 18 },
  options: { borderBottomWidth: 1, borderBottomColor: '#EDF2ED', paddingLeft: 25, paddingBottom: 4 },
  option: { minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  optionText: { color: '#526D59', fontSize: 14 },
  records: { gap: 10 },
  recordCard: {
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E0ECE2',
    backgroundColor: 'rgba(255,255,255,0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  recordIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E7F6E3',
    marginRight: 12,
  },
  recordDetails: { flex: 1, minWidth: 0 },
  recordTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  recordId: { color: '#31583B', fontSize: 15, lineHeight: 20 },
  statusPill: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 },
  done: { backgroundColor: '#DDF4D8' },
  pending: { backgroundColor: '#FFF0C9' },
  statusText: { color: '#2F783B', fontSize: 11, lineHeight: 15 },
  pendingText: { color: '#A96A00' },
  farmer: { color: '#6D8072', fontSize: 14, lineHeight: 18, marginBottom: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 18 },
  metaText: { color: '#708276', fontSize: 12, lineHeight: 16, marginRight: 7 },
  empty: { padding: 20, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center' },
  emptyText: { color: '#697B6E', fontSize: 15, textAlign: 'center' },
  demoLabel: { color: '#87958A', fontSize: 9, textAlign: 'center', marginTop: 6, marginBottom: 2 },
});
