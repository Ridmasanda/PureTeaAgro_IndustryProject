import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps } from 'react';
import { useQueryClient } from '@tanstack/react-query';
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
import {
  useAgrochemicalRecords,
  useAreas,
  useFarmer,
  useFarmerLands,
  useFarmers,
  teaInspectorQueryKeys,
} from '@/hooks/useTeaInspector';
import type {
  AgrochemicalRecord,
  Farmer as FarmerDetailsData,
  FarmerLand,
  FarmerListItem,
  FarmersPage,
  FarmersQuery,
} from '@/services/teaInspector';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type DashboardTab = 'Home' | 'Farmers' | 'Visits' | 'Alerts' | 'Profile';

const tabs: { label: DashboardTab; icon: IconName }[] = [
  { label: 'Home', icon: 'home' },
  { label: 'Farmers', icon: 'account-group-outline' },
  { label: 'Visits', icon: 'calendar-month-outline' },
  { label: 'Alerts', icon: 'bell-outline' },
  { label: 'Profile', icon: 'account-outline' },
];

function SectionTitle({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <MaterialCommunityIcons name={icon} size={16} color="#087B56" />
      <ThemedText type="smallBold" style={styles.sectionTitle}>{title}</ThemedText>
    </View>
  );
}

function formatDate(value: string | null): string {
  if (!value) return 'No visits yet';
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function FarmerCard({ farmer, onPress }: { farmer: FarmerListItem; onPress: () => void }) {
  const farmerId = farmer.farmerCode || farmer.id;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View details for ${farmer.name}`}
      onPress={onPress}
      style={({ pressed }) => [styles.farmerCard, pressed && styles.pressed]}>
      <View style={styles.farmerAvatar}>
        <MaterialCommunityIcons name="account" size={19} color="#16835B" />
      </View>
      <View style={styles.farmerCardContent}>
        <View style={styles.farmerCardHeading}>
          <View>
            <ThemedText type="smallBold" style={styles.farmerName}>{farmer.name}</ThemedText>
            <ThemedText type="small" style={styles.farmerId}>Farmer ID: {farmerId}</ThemedText>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={17} color="#9BA9B9" />
        </View>
        <View style={styles.farmerLocationRow}>
          <MaterialCommunityIcons name="map-marker" size={12} color="#28A56E" />
          <ThemedText type="small" style={styles.farmerMeta}>{farmer.village || 'Location not available'}</ThemedText>
        </View>
        <View style={styles.farmerCardFooter}>
          <View style={styles.farmerFacts}>
            <View style={styles.farmerFact}>
              <MaterialCommunityIcons name="leaf" size={12} color="#16835B" />
              <ThemedText type="small" style={styles.farmerMeta}>
                {farmer.teaLandsCount} tea land{farmer.teaLandsCount === 1 ? '' : 's'}
              </ThemedText>
            </View>
            <View style={styles.farmerFact}>
              <MaterialCommunityIcons name="calendar-month-outline" size={12} color="#16835B" />
              <ThemedText type="small" style={styles.farmerMeta}>Last visit: {formatDate(farmer.lastVisitDate)}</ThemedText>
            </View>
          </View>
          <View style={styles.viewDetailsButton}>
            <ThemedText type="smallBold" style={styles.viewDetailsText}>View Details</ThemedText>
            <MaterialCommunityIcons name="arrow-right" size={12} color="#FFFFFF" />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function FarmerDetails({
  farmer,
  lands,
  records,
  onRecordVisit,
  onViewAllRecords,
}: {
  farmer: FarmerDetailsData;
  lands: FarmerLand[];
  records: AgrochemicalRecord[];
  onRecordVisit: () => void;
  onViewAllRecords: () => void;
}) {
  const farmerId = farmer.farmerCode || farmer.id;
  return (
    <View style={styles.farmerDetailsContent}>
      <View style={styles.farmerSummaryCard}>
        <View style={styles.farmerAvatarLarge}>
          <MaterialCommunityIcons name="account" size={21} color="#16835B" />
        </View>
        <View style={styles.farmerSummaryCopy}>
          <ThemedText type="smallBold" style={styles.detailFarmerName}>{farmer.name}</ThemedText>
          <ThemedText type="small" style={styles.detailFarmerId}>Farmer ID: {farmerId}</ThemedText>
          <View style={styles.detailInfoRow}>
            <MaterialCommunityIcons name="phone-outline" size={12} color="#718578" />
            <ThemedText type="small" style={styles.detailFarmerMeta}>{farmer.phone || 'Phone not available'}</ThemedText>
          </View>
          <View style={styles.detailInfoRow}>
            <MaterialCommunityIcons name="map-marker" size={12} color="#718578" />
            <ThemedText type="small" style={styles.detailFarmerMeta}>{farmer.village || 'Village not available'}</ThemedText>
          </View>
          <ThemedText type="small" style={styles.detailFarmerMeta}>
            {farmer.teaLandsCount} registered tea lands
          </ThemedText>
        </View>
      </View>

      <View style={styles.detailsSection}>
        <SectionTitle icon="sprout" title="Tea Lands" />
        <View style={styles.detailCards}>
          {lands.map((land) => (
            <View key={land.id} style={styles.landCard}>
              <View style={styles.landIcon}>
                <MaterialCommunityIcons name="land-plots" size={17} color="#16835B" />
              </View>
              <View style={styles.landCopy}>
                <ThemedText type="smallBold" style={styles.detailCardTitle}>{land.landCode}</ThemedText>
                <ThemedText type="small" style={styles.detailCardMeta}>
                  {land.sizeHectares.toLocaleString()} hectares
                </ThemedText>
                <View style={styles.landMetaRow}>
                  <View style={styles.sectorTag}>
                    <ThemedText type="smallBold" style={styles.sectorTagText}>
                      {land.sectors.length} sector{land.sectors.length === 1 ? '' : 's'}
                    </ThemedText>
                  </View>
                  <ThemedText type="small" style={styles.detailCardMeta}>
                    {land.location || 'Location not available'}
                  </ThemedText>
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={17} color="#A4B1B8" />
            </View>
          ))}
          {!lands.length ? (
            <ThemedText type="small" style={styles.detailCardMeta}>No tea lands found.</ThemedText>
          ) : null}
        </View>
      </View>

      <View style={styles.detailsSection}>
        <SectionTitle icon="flask-outline" title="Agrochemical Records" />
        <ThemedText type="small" style={styles.recordsSubtitle}>Recent applications and waiting periods</ThemedText>
        <View style={styles.detailCards}>
          {records.map((record) => {
            const noWaitingPeriod = record.waitingDaysRemaining === 0;
            const waitingLabel = noWaitingPeriod
              ? 'No waiting period'
              : record.waitingDaysRemaining === null
                ? record.waitingPeriodLabel
                : `${record.waitingDaysRemaining} days (PHI)`;
            const waitingIsAmber = !noWaitingPeriod;
            return (
            <View key={record.id} style={styles.chemicalCard}>
              <View style={[styles.chemicalIcon, waitingIsAmber && styles.chemicalIconAmber]}>
                <MaterialCommunityIcons
                  name={record.chemicalType === 'Fertilizer' ? 'leaf' : 'flask-outline'}
                  size={16}
                  color={waitingIsAmber ? '#D98718' : '#16835B'}
                />
              </View>
              <View style={styles.chemicalCopy}>
                <ThemedText type="smallBold" style={styles.detailCardTitle}>
                  {record.chemicalName}{' '}
                  <ThemedText type="small" style={styles.chemicalType}>({record.chemicalType})</ThemedText>
                </ThemedText>
                <ThemedText type="small" style={styles.detailCardMeta}>{formatDate(record.applicationDate)}</ThemedText>
                <View style={styles.waitingPeriod}>
                  <MaterialCommunityIcons
                    name={waitingIsAmber ? 'clock-outline' : 'check-circle-outline'}
                    size={11}
                    color={waitingIsAmber ? '#D98718' : '#15945F'}
                  />
                  <ThemedText
                    type="small"
                    style={[
                      styles.waitingPeriodText,
                      waitingIsAmber && styles.waitingPeriodAmber,
                    ]}>
                    {waitingLabel}
                  </ThemedText>
                </View>
              </View>
              <View style={styles.chemicalAmount}>
                <ThemedText type="smallBold" style={styles.chemicalAmountText}>
                  {record.quantity} {record.unit}
                </ThemedText>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={16} color="#A4B1B8" />
            </View>
            );
          })}
          {!records.length ? (
            <ThemedText type="small" style={styles.detailCardMeta}>No agrochemical records found.</ThemedText>
          ) : null}
        </View>
      </View>

      <View style={styles.farmerDetailActions}>
        <Pressable accessibilityRole="button" onPress={onViewAllRecords} style={styles.recordsButton}>
          <MaterialCommunityIcons name="file-document-outline" size={14} color="#087B56" />
          <ThemedText type="smallBold" style={styles.recordsButtonText}>View All Records</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onRecordVisit}
          style={({ pressed }) => [styles.recordVisitButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="plus-circle-outline" size={14} color="#FFFFFF" />
          <ThemedText type="smallBold" style={styles.recordVisitText}>Record Visit &amp; Advice</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

export default function TeaInspectorFarmersScreen() {
  const { fullName, inspectorId, district, mobile, organization } = useLocalSearchParams<{
    fullName?: string;
    inspectorId?: string;
    district?: string;
    mobile?: string;
    organization?: string;
  }>();
  const queryClient = useQueryClient();
  const [selectedFarmer, setSelectedFarmer] = useState<FarmerListItem | null>(null);
  const [farmerSearch, setFarmerSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedArea, setSelectedArea] = useState('All Areas');
  const [showAreaOptions, setShowAreaOptions] = useState(false);
  const [page, setPage] = useState(1);

  const areaFilter = selectedArea === 'All Areas' ? undefined : selectedArea;
  const farmersQuery = useFarmers({
    search: debouncedSearch || undefined,
    area: areaFilter,
    page,
    pageSize: 10,
  });
  const areasQuery = useAreas();
  const selectedFarmerId = selectedFarmer?.id ?? '';
  const farmerQuery = useFarmer(selectedFarmerId);
  const landsQuery = useFarmerLands(selectedFarmerId);
  const recordsQuery = useAgrochemicalRecords(selectedFarmerId, 3);
  const cachedPages = queryClient
    .getQueriesData<FarmersPage>({ queryKey: teaInspectorQueryKeys.farmers })
    .flatMap(([queryKey, data]) => {
      const filters = queryKey[2];
      if (!data || !filters || typeof filters !== 'object') return [];
      const pageFilters = filters as FarmersQuery;
      if (
        (pageFilters.search ?? '') !== debouncedSearch
        || pageFilters.area !== areaFilter
        || pageFilters.pageSize !== 10
        || (pageFilters.page ?? data.page) > page
      ) {
        return [];
      }
      return [{ page: data.page, data }];
    })
    .sort((left, right) => left.page - right.page);
  const farmerItems: FarmerListItem[] = [];
  for (const cachedPage of cachedPages) {
    for (const item of cachedPage.data.items) {
      if (!farmerItems.some((existing) => existing.id === item.id)) farmerItems.push(item);
    }
  }
  const totalFarmers = farmersQuery.data?.total ?? cachedPages[0]?.data.total ?? 0;
  const detailQueries = [farmerQuery, landsQuery, recordsQuery];
  const detailError = detailQueries.find((query) => query.isError);
  const detailLoading = detailQueries.some((query) => query.isLoading);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(farmerSearch.trim()), 400);
    return () => clearTimeout(timer);
  }, [farmerSearch]);

  const refreshFarmers = () => {
    void Promise.all([farmersQuery.refetch(), areasQuery.refetch()]);
  };
  const refreshFarmerDetails = () => {
    void Promise.all(detailQueries.map((query) => query.refetch()));
  };

  const navigateToDashboardTab = (tab: Exclude<DashboardTab, 'Farmers'>) => {
    if (tab === 'Visits') {
      router.replace({
        pathname: './tea-inspector-visits',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    if (tab === 'Alerts') {
      router.replace({
        pathname: './tea-inspector-alerts',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    if (tab === 'Profile') {
      router.replace({
        pathname: './tea-inspector-profile',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    router.replace({
      pathname: '/tea-inspector-dashboard',
      params: { tab, fullName, inspectorId, district, mobile, organization },
    });
  };

  const openVisitForm = () => {
    if (!farmerQuery.data) return;
    router.push({
      pathname: './tea-inspector-visits',
      params: {
        fullName,
        inspectorId,
        district,
        mobile,
        organization,
        screen: 'record',
        farmerId: farmerQuery.data.id,
        farmerName: farmerQuery.data.name,
        landId: landsQuery.data?.[0]?.id,
      },
    });
  };

  const openAllRecords = () => {
    if (!farmerQuery.data) return;
    router.push({
      pathname: './tea-inspector-agrochemical-records',
      params: {
        fullName,
        inspectorId,
        district,
        mobile,
        organization,
        farmerId: farmerQuery.data.id,
      },
    });
  };

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <View pointerEvents="none" style={styles.backgroundWash} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
        {selectedFarmer ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to farmers"
            onPress={() => setSelectedFarmer(null)}
            style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={20} color="#344458" />
          </Pressable>
        ) : null}
        <View>
          <ThemedText type="smallBold" style={styles.headerTitle}>
            {selectedFarmer ? 'Farmer Details' : 'Farmers'}
          </ThemedText>
          {!selectedFarmer ? (
            <ThemedText type="small" style={styles.headerSubtitle}>Farmers in your assigned area</ThemedText>
          ) : null}
        </View>
        <View style={styles.headerLeaves} pointerEvents="none">
          <MaterialCommunityIcons name="leaf" size={43} color="#70C99B" />
          <MaterialCommunityIcons name="leaf" size={30} color="#9BDAB7" style={styles.headerLeafSmall} />
        </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {selectedFarmer ? (
          detailLoading ? (
            <View style={styles.emptyFarmers}>
              <ActivityIndicator size="small" color="#07815A" />
            </View>
          ) : detailError ? (
            <View style={styles.emptyFarmers}>
              <ThemedText type="small" style={styles.errorText}>
                {detailError.error instanceof Error
                  ? detailError.error.message
                  : 'Could not load farmer details.'}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                onPress={refreshFarmerDetails}
                style={styles.retryButton}>
                <ThemedText type="smallBold" style={styles.retryText}>Retry</ThemedText>
              </Pressable>
            </View>
          ) : farmerQuery.data ? (
            <FarmerDetails
              farmer={farmerQuery.data}
              lands={landsQuery.data ?? []}
              records={recordsQuery.data ?? []}
              onRecordVisit={openVisitForm}
              onViewAllRecords={openAllRecords}
            />
          ) : null
        ) : (
          <View style={styles.farmersContent}>
            <View style={styles.searchBox}>
              <MaterialCommunityIcons name="magnify" size={18} color="#7C8D91" />
              <TextInput
                accessibilityLabel="Search farmers"
                placeholder="Search by farmer name or ID"
                placeholderTextColor="#8A9999"
                value={farmerSearch}
                onChangeText={(value) => {
                  setFarmerSearch(value);
                  setPage(1);
                }}
                style={styles.searchInput}
              />
              {farmerSearch ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setFarmerSearch('')}>
                  <MaterialCommunityIcons name="close-circle" size={17} color="#9BA9A9" />
                </Pressable>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Filter by area"
              accessibilityState={{ expanded: showAreaOptions }}
              onPress={() => setShowAreaOptions((current) => !current)}
              style={styles.areaFilter}>
              <MaterialCommunityIcons name="map-marker" size={15} color="#07815A" />
              <View style={styles.areaFilterCopy}>
                <ThemedText type="small" style={styles.areaFilterLabel}>Areas / Villages</ThemedText>
                <ThemedText type="smallBold" style={styles.areaFilterText}>{selectedArea}</ThemedText>
              </View>
              <MaterialCommunityIcons name={showAreaOptions ? 'chevron-up' : 'chevron-down'} size={17} color="#72857C" />
            </Pressable>
            {showAreaOptions ? (
              <View style={styles.areaOptions}>
                {['All Areas', ...(areasQuery.data ?? [])].map((area) => (
                  <Pressable
                    accessibilityRole="button"
                    key={area}
                    onPress={() => {
                      setSelectedArea(area);
                      setPage(1);
                      setShowAreaOptions(false);
                    }}
                    style={styles.areaOption}>
                    <ThemedText type="small" style={[styles.areaFilterText, styles.areaOptionText, area === selectedArea && styles.areaOptionSelected]}>
                      {area}
                    </ThemedText>
                    {area === selectedArea ? <MaterialCommunityIcons name="check" size={15} color="#07815A" /> : null}
                  </Pressable>
                ))}
                {areasQuery.isError ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => { void areasQuery.refetch(); }}
                    style={styles.areaOption}>
                    <ThemedText type="small" style={styles.errorText}>Could not load areas. Retry</ThemedText>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            <View style={styles.resultsHeader}>
              <View style={styles.resultsIcon}>
                <MaterialCommunityIcons name="account-group-outline" size={14} color="#07815A" />
              </View>
              <ThemedText type="smallBold" style={styles.resultsText}>
                {`${totalFarmers} farmers found`}
              </ThemedText>
            </View>
            <View style={styles.farmerCards}>
              {farmerItems.map((farmer) => (
                <FarmerCard key={farmer.id} farmer={farmer} onPress={() => setSelectedFarmer(farmer)} />
              ))}
              {farmersQuery.isLoading && !farmerItems.length ? (
                <View style={styles.emptyFarmers}>
                  <ActivityIndicator size="small" color="#07815A" />
                </View>
              ) : null}
              {farmersQuery.isError ? (
                <View style={styles.emptyFarmers}>
                  <ThemedText type="small" style={styles.errorText}>
                    {farmersQuery.error instanceof Error
                      ? farmersQuery.error.message
                      : 'Could not load assigned farmers.'}
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    onPress={refreshFarmers}
                    style={styles.retryButton}>
                    <ThemedText type="smallBold" style={styles.retryText}>Retry</ThemedText>
                  </Pressable>
                </View>
              ) : null}
              {!farmersQuery.isLoading && !farmersQuery.isError && !farmerItems.length ? (
                <View style={styles.emptyFarmers}>
                  <MaterialCommunityIcons name="account-search-outline" size={28} color="#8BA39A" />
                  <ThemedText type="small" style={styles.emptyFarmersText}>No farmers found.</ThemedText>
                </View>
              ) : null}
              {!farmersQuery.isError && farmerItems.length < totalFarmers ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={farmersQuery.isFetching}
                  onPress={() => setPage((current) => current + 1)}
                  style={[styles.loadMoreButton, farmersQuery.isFetching && styles.loadMoreButtonDisabled]}>
                  {farmersQuery.isFetching ? <ActivityIndicator size="small" color="#087B56" /> : null}
                  <ThemedText type="smallBold" style={styles.loadMoreText}>
                    {farmersQuery.isFetching ? 'Loading...' : 'Load More'}
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
        </ScrollView>

        <View style={styles.bottomBar}>
        {tabs.map(({ label, icon }) => {
          const selected = label === 'Farmers';
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
              key={label}
              onPress={() => {
                if (label === 'Farmers') {
                  setSelectedFarmer(null);
                } else {
                  navigateToDashboardTab(label);
                }
              }}
              style={styles.tabButton}>
              <View>
                <MaterialCommunityIcons name={icon} size={20} color={selected ? '#07815A' : '#9BA9B9'} />
                {label === 'Alerts' ? <View style={styles.tabNotificationDot} /> : null}
              </View>
              <ThemedText type="small" style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
                {label}
              </ThemedText>
              {selected ? <View style={styles.activeTabIndicator} /> : null}
            </Pressable>
          );
        })}
        </View>
        <View style={styles.homeIndicator} />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    height: 57,
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E8EDF0',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  backButton: {
    width: 30,
    height: 38,
    justifyContent: 'center',
    marginRight: 5,
  },
  headerTitle: {
    color: '#183A2D',
    fontSize: 15,
    lineHeight: 20,
  },
  headerSubtitle: {
    color: '#6A8978',
    fontSize: 9,
    lineHeight: 13,
  },
  headerLeaves: {
    position: 'absolute',
    right: 12,
    top: 8,
    opacity: 0.65,
    transform: [{ rotate: '-28deg' }],
  },
  headerLeafSmall: {
    position: 'absolute',
    right: 21,
    top: 16,
    transform: [{ rotate: '68deg' }],
  },
  scrollContent: {
    paddingBottom: 20,
  },
  farmersContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
  },
  searchBox: {
    height: 35,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E4ECE8',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    gap: 7,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    color: '#334A40',
    fontSize: 10,
    lineHeight: 15,
  },
  areaFilter: {
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E5EEE9',
    backgroundColor: '#FAFCFB',
    marginTop: 7,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  areaFilterCopy: {
    flex: 1,
    justifyContent: 'center',
  },
  areaFilterLabel: {
    color: '#789084',
    fontSize: 7,
    lineHeight: 10,
  },
  areaFilterText: {
    color: '#40584C',
    fontSize: 9,
    lineHeight: 14,
  },
  areaOptions: {
    borderWidth: 1,
    borderColor: '#E5EEE9',
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    marginTop: 3,
    overflow: 'hidden',
  },
  areaOption: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F1',
  },
  areaOptionText: {
    flex: 1,
  },
  areaOptionSelected: {
    color: '#087B56',
    fontWeight: '700',
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    marginBottom: 6,
  },
  resultsIcon: {
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#E5F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsText: {
    color: '#43564D',
    fontSize: 9,
    lineHeight: 14,
  },
  farmerCards: {
    gap: 7,
  },
  loadMoreButton: {
    minHeight: 30,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#14825B',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
    marginTop: 2,
  },
  loadMoreButtonDisabled: {
    opacity: 0.65,
  },
  loadMoreText: {
    color: '#087B56',
    fontSize: 8,
  },
  farmerCard: {
    minHeight: 83,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E6EEE9',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 7,
  },
  farmerAvatar: {
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: '#DEF5E8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  farmerCardContent: {
    flex: 1,
  },
  farmerCardHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    minHeight: 26,
  },
  farmerName: {
    color: '#2E3D4D',
    fontSize: 10,
    lineHeight: 13,
  },
  farmerId: {
    color: '#718096',
    fontSize: 8,
    lineHeight: 11,
  },
  farmerLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: -1,
  },
  farmerMeta: {
    color: '#647987',
    fontSize: 8,
    lineHeight: 12,
  },
  farmerCardFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 5,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#EEF3F0',
    gap: 5,
  },
  farmerFacts: {
    gap: 1,
  },
  farmerFact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewDetailsButton: {
    minHeight: 22,
    borderRadius: 5,
    backgroundColor: '#087B56',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    gap: 4,
  },
  viewDetailsText: {
    color: '#FFFFFF',
    fontSize: 8,
    lineHeight: 12,
  },
  emptyFarmers: {
    minHeight: 110,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  emptyFarmersText: {
    color: '#718578',
    fontSize: 10,
  },
  errorText: {
    color: '#B42318',
    fontSize: 9,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 25,
    borderRadius: 6,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  farmerDetailsContent: {
    paddingHorizontal: 13,
    paddingTop: 8,
    paddingBottom: 12,
  },
  farmerSummaryCard: {
    minHeight: 90,
    borderRadius: 11,
    backgroundColor: '#F2FBF6',
    borderWidth: 1,
    borderColor: '#E0F1E7',
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 9,
    gap: 8,
  },
  farmerAvatarLarge: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: '#DDF5E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmerSummaryCopy: {
    flex: 1,
    gap: 1,
  },
  detailFarmerName: {
    color: '#293A4B',
    fontSize: 11,
    lineHeight: 15,
  },
  detailFarmerId: {
    color: '#6E7F90',
    fontSize: 8,
    lineHeight: 11,
  },
  detailInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailFarmerMeta: {
    color: '#627686',
    fontSize: 8,
    lineHeight: 12,
  },
  detailsSection: {
    marginTop: 8,
  },
  sectionTitleRow: {
    minHeight: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: '#26374A',
    fontSize: 12,
    lineHeight: 17,
  },
  detailCards: {
    gap: 5,
    marginTop: 3,
  },
  landCard: {
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8EEF0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 6,
  },
  landIcon: {
    width: 27,
    height: 27,
    borderRadius: 7,
    backgroundColor: '#E5F7EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  landCopy: {
    flex: 1,
    gap: 1,
  },
  detailCardTitle: {
    color: '#334455',
    fontSize: 9,
    lineHeight: 12,
  },
  detailCardMeta: {
    color: '#708191',
    fontSize: 8,
    lineHeight: 11,
  },
  landMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sectorTag: {
    borderRadius: 8,
    backgroundColor: '#E7F8EF',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  sectorTagText: {
    color: '#178152',
    fontSize: 7,
    lineHeight: 10,
  },
  recordsSubtitle: {
    color: '#7B8C97',
    fontSize: 7,
    lineHeight: 10,
    marginLeft: 22,
    marginTop: -2,
  },
  chemicalCard: {
    minHeight: 53,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8EEF0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 5,
    gap: 5,
  },
  chemicalIcon: {
    width: 25,
    height: 25,
    borderRadius: 7,
    backgroundColor: '#E6F7EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chemicalIconAmber: {
    backgroundColor: '#FFF4DF',
  },
  chemicalCopy: {
    flex: 1,
    gap: 1,
  },
  chemicalType: {
    color: '#718191',
    fontSize: 7,
    lineHeight: 10,
  },
  waitingPeriod: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  waitingPeriodText: {
    color: '#16845A',
    fontSize: 7,
    lineHeight: 10,
  },
  waitingPeriodAmber: {
    color: '#D98718',
  },
  chemicalAmount: {
    minWidth: 30,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E7ECEF',
    backgroundColor: '#FAFBFC',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  chemicalAmountText: {
    color: '#46596A',
    fontSize: 7,
    lineHeight: 10,
  },
  farmerDetailActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  recordsButton: {
    minHeight: 29,
    flex: 1,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#14825B',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  recordsButtonText: {
    color: '#087B56',
    fontSize: 8,
    lineHeight: 12,
  },
  recordVisitButton: {
    minHeight: 29,
    flex: 1.15,
    borderRadius: 7,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  recordVisitText: {
    color: '#FFFFFF',
    fontSize: 8,
    lineHeight: 12,
  },
  bottomBar: {
    minHeight: 55,
    paddingHorizontal: 7,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#E8EDF0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tabButton: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    position: 'relative',
  },
  tabLabel: {
    color: '#9BA9B9',
    fontSize: 8,
    lineHeight: 12,
  },
  tabLabelSelected: {
    color: '#07815A',
    fontWeight: '700',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -3,
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#07815A',
  },
  tabNotificationDot: {
    position: 'absolute',
    right: -2,
    top: 0,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E94552',
  },
  homeIndicator: {
    alignSelf: 'center',
    width: 92,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#A6ABB3',
    marginTop: 4,
    marginBottom: 5,
  },
  pressed: {
    opacity: 0.82,
  },
});
