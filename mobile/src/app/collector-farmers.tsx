import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { CollectorDashboardShell } from '@/app/collector-dashboard-shell';
import { getAssignedFarmers, type AssignedFarmer } from '@/services/auth-api';
import { getMyGreenLeafCollections } from '@/services/green-leaf-collection-api';

type FarmerFilter = 'All' | 'Pending' | 'Collected';
type FarmerStatus = Exclude<FarmerFilter, 'All'>;

type FarmerWithStatus = AssignedFarmer & {
  status: FarmerStatus;
};

const filters: FarmerFilter[] = ['All', 'Pending', 'Collected'];

export default function CollectorFarmersScreen() {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FarmerFilter>('All');
  const [farmers, setFarmers] = useState<FarmerWithStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    Promise.all([getAssignedFarmers(), getMyGreenLeafCollections()])
      .then(([assignedFarmers, collections]) => {
        if (!isMounted) return;

        const collectedFarmerIds = new Set(collections.map((collection) => collection.farmerId));
        setFarmers(assignedFarmers.map((farmer) => ({
          ...farmer,
          status: collectedFarmerIds.has(farmer.id) ? 'Collected' : 'Pending',
        })));
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load assigned farmers.');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const visibleFarmers = farmers.filter((farmer) => {
    const matchesSearch = `${farmer.name} ${farmer.farmerId} ${farmer.district ?? ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesFilter = activeFilter === 'All' || farmer.status === activeFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <CollectorDashboardShell activeTab="Farmers">
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Go back to collector home"
          accessibilityRole="button"
          onPress={() => router.replace('/collector-home')}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="arrow-left" size={25} color="#FFFFFF" />
        </Pressable>
        <ThemedText type="smallBold" style={styles.headerTitle}>Assigned Farmers</ThemedText>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.searchBox}>
        <MaterialCommunityIcons name="magnify" size={22} color="#287A43" />
        <TextInput
          accessibilityLabel="Search farmer name or ID"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setSearch}
          placeholder="Search farmers..."
          placeholderTextColor="#7D8D83"
          style={styles.searchInput}
          value={search}
        />
        {search.length > 0 && (
          <Pressable
            accessibilityLabel="Clear farmer search"
            onPress={() => setSearch('')}
            style={styles.clearButton}>
            <MaterialCommunityIcons name="close-circle" size={21} color="#819087" />
          </Pressable>
        )}
      </View>

      <View style={styles.filters}>
        {filters.map((filter) => {
          const selected = activeFilter === filter;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={filter}
              onPress={() => setActiveFilter(filter)}
              style={[styles.filterButton, selected && styles.filterButtonSelected]}>
              <ThemedText
                type="smallBold"
                style={[styles.filterText, selected && styles.filterTextSelected]}>
                {filter}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {isLoading && (
        <View style={styles.state}>
          <ActivityIndicator color="#087235" size="large" />
          <ThemedText type="small" style={styles.stateText}>Loading assigned farmers...</ThemedText>
        </View>
      )}
      {!isLoading && loadError !== '' && (
        <View style={styles.state}>
          <MaterialCommunityIcons name="alert-circle-outline" size={32} color="#A24A4A" />
          <ThemedText type="small" style={styles.stateText}>{loadError}</ThemedText>
        </View>
      )}

      <View style={styles.list}>
        {!isLoading && loadError === '' && visibleFarmers.map((farmer) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Start a collection for ${farmer.name}`}
            key={farmer.id}
            onPress={() => router.push({
              pathname: '/collector-new-collection',
              params: { farmerId: farmer.farmerId },
            })}
            style={({ pressed }) => [styles.farmerCard, pressed && styles.pressed]}>
            <View style={styles.avatar}>
              <MaterialCommunityIcons name="account-tie-hat" size={34} color="#287A40" />
            </View>
            <View style={styles.details}>
              <ThemedText type="smallBold" style={styles.name}>{farmer.name}</ThemedText>
              <ThemedText type="small" style={styles.id}>{farmer.farmerId}</ThemedText>
              <View style={styles.location}>
                <MaterialCommunityIcons name="map-marker" size={16} color="#267541" />
                <ThemedText type="small" style={styles.locationText}>
                  {farmer.district || 'District not set'}
                </ThemedText>
              </View>
            </View>
            <View style={styles.cardEnd}>
              <View style={[
                styles.status,
                farmer.status === 'Pending' ? styles.pendingStatus : styles.collectedStatus,
              ]}>
                <ThemedText
                  type="smallBold"
                  style={[
                    styles.statusText,
                    farmer.status === 'Pending' ? styles.pendingText : styles.collectedText,
                  ]}>
                  {farmer.status}
                </ThemedText>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={23} color="#315F40" />
            </View>
          </Pressable>
        ))}
        {!isLoading && loadError === '' && visibleFarmers.length === 0 && (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="account-search-outline" size={34} color="#7C9382" />
            <ThemedText type="small" style={styles.emptyText}>
              {farmers.length === 0
                ? 'No farmers are assigned to your account.'
                : 'No farmers match your search or filter.'}
            </ThemedText>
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
    paddingHorizontal: 16,
    paddingBottom: 8,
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
    color: '#FFFFFF',
    fontSize: 21,
    lineHeight: 27,
  },
  headerSpacer: { width: 42, height: 42 },
  searchBox: {
    minHeight: 55,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#DCEBE0',
    backgroundColor: 'rgba(255,255,255,0.98)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginTop: 14,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 53,
    color: '#294B34',
    fontSize: 16,
    paddingHorizontal: 10,
  },
  clearButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 9,
    marginBottom: 13,
  },
  filterButton: {
    flex: 1,
    minHeight: 43,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDECE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonSelected: {
    backgroundColor: '#08763B',
    borderColor: '#08763B',
  },
  filterText: { color: '#31533B', fontSize: 14, lineHeight: 18 },
  filterTextSelected: { color: '#FFFFFF' },
  list: { gap: 10 },
  farmerCard: {
    minHeight: 104,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#DDECE0',
    backgroundColor: 'rgba(255,255,255,0.97)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#E5F5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  details: { flex: 1, minWidth: 0 },
  name: { color: '#254B37', fontSize: 16, lineHeight: 21 },
  id: { color: '#819187', fontSize: 13, lineHeight: 18 },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  locationText: { color: '#668274', fontSize: 12, lineHeight: 16 },
  cardEnd: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 69,
    marginLeft: 7,
  },
  status: {
    minWidth: 82,
    borderRadius: 14,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pendingStatus: { backgroundColor: '#FFF0C7' },
  collectedStatus: { backgroundColor: '#DDF4D9' },
  statusText: { fontSize: 12, lineHeight: 16 },
  pendingText: { color: '#A55A00' },
  collectedText: { color: '#318045' },
  empty: {
    minHeight: 140,
    borderRadius: 15,
    backgroundColor: '#FFFFFFE8',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  emptyText: {
    color: '#76867A',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  state: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateText: {
    color: '#76867A',
    fontSize: 15,
    textAlign: 'center',
  },
});
