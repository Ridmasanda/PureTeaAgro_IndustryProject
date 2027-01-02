import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  createFactorySelfDelivery,
  getFactoryFarmers,
  getFactoryFarmerLands,
  getFactoryGreenLeafCollections,
  type FactoryFarmer,
  type FactoryFarmerLand,
  type FactoryGreenLeafCollection,
  type FactoryReviewStatus,
  type LeafQuality,
  type PhiStatus,
} from '@/services/factory-green-leaf-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const green = '#075D38';

function formatFarmerLabel(farmer: FactoryFarmer) {
  return `${farmer.fullName}${farmer.farmerCode ? ` (${farmer.farmerCode})` : ''}`;
}

function getColomboDateTime() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const part = (type: 'year' | 'month' | 'day' | 'hour' | 'minute') =>
    parts.find((entry) => entry.type === type)?.value || '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}`,
  };
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function isTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isFactoryReviewStatus(value: string): value is FactoryReviewStatus {
  return value === 'pending' || value === 'confirmed' || value === 'held' || value === 'rejected';
}

function isPhiStatus(value: string): value is PhiStatus {
  return value === 'VALID' || value === 'FLAGGED' || value === 'UNVERIFIED';
}

function BottomNavigation() {
  return <FactoryOfficerBottomNav activeTab="Books" />;
}

function ScreenFrame({
  children,
  headerTitle,
  showBack = true,
  onBack,
}: {
  children: React.ReactNode;
  headerTitle: string;
  showBack?: boolean;
  onBack: () => void;
}) {
  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack}
              style={styles.backButton}>
              <MaterialCommunityIcons name="arrow-left" size={22} color="#274434" />
            </Pressable>
          ) : (
            <View style={styles.backButton} />
          )}
          <ThemedText type="smallBold" style={styles.headerTitle}>
            {headerTitle}
          </ThemedText>
          <BrandHeaderLogo />
        </View>
        {children}
        <BottomNavigation />
      </SafeAreaView>
    </ImageBackground>
  );
}

function RecordCard({
  record,
  onPress,
}: {
  record: FactoryGreenLeafCollection;
  onPress: () => void;
}) {
  const quality = record.qualityDetails.leafQuality;
  const badgeColor = quality === 'Good' ? '#21854A' : quality === 'Average' ? '#C28111' : '#D74251';
  const reviewColor = record.factoryReviewStatus === 'confirmed' ? '#21854A'
    : record.factoryReviewStatus === 'rejected' ? '#D74251' : '#C28111';
  const reviewLabel = record.factoryReviewStatus.replace(/^./, (letter) => letter.toUpperCase());
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.recordCard, pressed && styles.buttonPressed]}>
      <View style={styles.recordHeader}>
        <ThemedText type="smallBold" style={styles.recordId}>
          {record.collectionCode || record.id}
        </ThemedText>
        <View style={[styles.statusBadge, { backgroundColor: `${reviewColor}1A` }]}>
          <ThemedText type="smallBold" style={[styles.statusBadgeText, { color: reviewColor }]}>
            {reviewLabel}
          </ThemedText>
        </View>
      </View>
      <View style={styles.recordInfoRow}>
        <View style={styles.recordDetails}>
          <RecordMeta icon="account-outline" label={record.farmerName || 'Farmer'} />
          <RecordMeta icon="map-marker-outline" label={record.landName || '—'} />
          <RecordMeta
            icon="calendar-outline"
            label={`${record.pluckedDate || 'Unverified'} (Plucked)`}
          />
          <ThemedText type="small" style={styles.recordTime}>
            {record.collectionDate} {record.collectionTime} (Received)
          </ThemedText>
        </View>
        <View style={styles.weightColumn}>
          <ThemedText type="smallBold" style={styles.weightText}>
            <MaterialCommunityIcons name="leaf" size={11} color="#19874C" /> {record.weightKg} kg
          </ThemedText>
          <View style={[styles.qualityBadge, { backgroundColor: `${badgeColor}1A` }]}>
            <ThemedText type="smallBold" style={[styles.qualityText, { color: badgeColor }]}>
              {quality} Quality
            </ThemedText>
          </View>
          <ThemedText type="small" style={styles.recordTime}>
            PHI: {record.phiStatus || 'UNVERIFIED'}
          </ThemedText>
        </View>
      </View>
      <View style={styles.recordFooter}>
        <RecordMeta icon="truck-outline" label={record.vehicleNumber || 'Self-delivery'} compact />
        <RecordMeta icon="account-outline" label={record.collectorName || 'Farmer'} compact />
        <RecordMeta icon="factory" label={record.factoryDestination} compact />
      </View>
    </Pressable>
  );
}

function RecordMeta({
  icon,
  label,
  compact = false,
}: {
  icon: IconName;
  label: string;
  compact?: boolean;
}) {
  return (
    <View style={styles.metaRow}>
      <MaterialCommunityIcons name={icon} size={compact ? 10 : 12} color="#508060" />
      <ThemedText type="small" style={[styles.metaText, compact && styles.metaTextCompact]}>
        {label}
      </ThemedText>
    </View>
  );
}

export default function GreenLeafBookScreen() {
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [farmerId, setFarmerId] = useState('');
  const [status, setStatus] = useState<FactoryReviewStatus | ''>('');
  const [phiStatus, setPhiStatus] = useState<PhiStatus | ''>('');
  const [picker, setPicker] = useState<'farmer' | 'status' | 'phi' | null>(null);
  const [records, setRecords] = useState<FactoryGreenLeafCollection[]>([]);
  const [farmers, setFarmers] = useState<FactoryFarmer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const requestVersion = useRef(0);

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
      const [nextRecords, nextFarmers] = await Promise.all([
        getFactoryGreenLeafCollections({
          search,
          dateFrom: isIsoDate(dateFrom) ? dateFrom : undefined,
          dateTo: isIsoDate(dateTo) ? dateTo : undefined,
          farmerId: farmerId || undefined,
          status: status || undefined,
          phiStatus: phiStatus || undefined,
        }),
        getFactoryFarmers(),
      ]);
      if (requestId !== requestVersion.current) return;
      setRecords(nextRecords);
      setFarmers(nextFarmers);
    } catch (loadError) {
      if (requestId === requestVersion.current) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load the Green Leaf Book.');
      }
    } finally {
      if (requestId === requestVersion.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [dateFrom, dateTo, farmerId, phiStatus, search, status]);

  useFocusEffect(useCallback(() => {
    void loadRecords();
  }, [loadRecords]));

  const selectedFarmer = farmers.find((farmer) => farmer.id === farmerId);
  const statusOptions: (FactoryReviewStatus | 'All statuses')[] = [
    'All statuses', 'pending', 'confirmed', 'held', 'rejected',
  ];
  const phiOptions: (PhiStatus | 'All PHI statuses')[] = [
    'All PHI statuses', 'VALID', 'FLAGGED', 'UNVERIFIED',
  ];

  return (
    <ScreenFrame headerTitle="Green Leaf Book" onBack={() => router.back()}>
      <View style={styles.listContent}>
        <View style={styles.searchWrap}>
          <MaterialCommunityIcons name="magnify" size={17} color="#63806C" />
          <TextInput
            accessibilityLabel="Search by collection ID or farmer"
            onChangeText={setSearch}
            placeholder="Search by collection ID, farmer..."
            placeholderTextColor="#819187"
            style={styles.searchInput}
            value={search}
          />
          {search ? (
            <Pressable accessibilityLabel="Clear search" onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={16} color="#829188" />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.filterRow}>
          <FilterButton
            icon="account-outline"
            label="Farmer"
            value={selectedFarmer ? formatFarmerLabel(selectedFarmer) : 'All Farmers'}
            onPress={() => setPicker('farmer')}
          />
          <FilterButton
            icon="check-circle-outline"
            label="Review status"
            value={status || 'All statuses'}
            onPress={() => setPicker('status')}
          />
          <FilterButton
            icon="leaf-circle-outline"
            label="PHI status"
            value={phiStatus || 'All PHI statuses'}
            onPress={() => setPicker('phi')}
          />
        </View>
        <View style={styles.dateFilterRow}>
          <TextInput
            accessibilityLabel="From date"
            onChangeText={setDateFrom}
            placeholder="From YYYY-MM-DD"
            placeholderTextColor="#819187"
            style={styles.dateFilterInput}
            value={dateFrom}
          />
          <TextInput
            accessibilityLabel="To date"
            onChangeText={setDateTo}
            placeholder="To YYYY-MM-DD"
            placeholderTextColor="#819187"
            style={styles.dateFilterInput}
            value={dateTo}
          />
        </View>
        <ThemedText type="small" style={styles.collectionCount}>
          {records.length} collections
        </ThemedText>
        <ScrollView
          contentContainerStyle={styles.recordsList}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            void loadRecords();
          }} />}
          showsVerticalScrollIndicator={false}>
          {records.map((record) => (
            <RecordCard
              key={record.id}
              record={record}
              onPress={() => router.push({
                pathname: '/green-leaf-collection-detail',
                params: { collectionId: record.id },
              })}
            />
          ))}
          {loading ? <ActivityIndicator color={green} /> : null}
          {!loading && error ? (
            <ThemedText accessibilityRole="alert" type="small" style={styles.emptyText}>
              {error}
            </ThemedText>
          ) : null}
          {!loading && !error && records.length === 0 ? (
            <ThemedText type="small" style={styles.emptyText}>
              No green leaf records match your search.
            </ThemedText>
          ) : null}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/add-green-leaf-record')}
          style={({ pressed }) => [styles.addButton, pressed && styles.buttonPressed]}>
          <MaterialCommunityIcons name="plus-circle" size={17} color="#FFFFFF" />
          <ThemedText type="smallBold" style={styles.addButtonText}>
            Add Green Leaf Record
          </ThemedText>
        </Pressable>
      </View>
      <FilterModal
        visible={picker !== null}
        title={picker === 'farmer' ? 'Filter by farmer'
          : picker === 'status' ? 'Filter by review status' : 'Filter by PHI status'}
        options={picker === 'farmer'
          ? ['All Farmers', ...farmers.map(formatFarmerLabel)]
          : picker === 'status' ? statusOptions : phiOptions}
        onSelect={(value) => {
          if (picker === 'farmer') {
            setFarmerId(farmers.find((farmer) => formatFarmerLabel(farmer) === value)?.id || '');
          } else if (picker === 'status') {
            setStatus(isFactoryReviewStatus(value) ? value : '');
          } else {
            setPhiStatus(isPhiStatus(value) ? value : '');
          }
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </ScreenFrame>
  );
}

function FilterButton({
  icon,
  label,
  value,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.filterButton}>
      <View style={styles.filterHeading}>
        <MaterialCommunityIcons name={icon} size={12} color="#4E7960" />
        <ThemedText type="small" style={styles.filterLabel}>
          {label}
        </ThemedText>
      </View>
      <View style={styles.filterValueRow}>
        <ThemedText type="small" style={styles.filterValue}>
          {value}
        </ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={15} color="#66796D" />
      </View>
    </Pressable>
  );
}

function FilterModal({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: string[];
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <View style={styles.modalCard}>
          <ThemedText type="smallBold" style={styles.modalTitle}>
            {title}
          </ThemedText>
          {options.map((option) => (
            <Pressable
              accessibilityRole="button"
              key={option}
              onPress={() => onSelect(option)}
              style={styles.modalOption}>
              <ThemedText type="small" style={styles.modalOptionText}>
                {option}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

export function AddGreenLeafRecordScreen() {
  const colomboDateTime = getColomboDateTime();
  const [farmers, setFarmers] = useState<FactoryFarmer[]>([]);
  const [lands, setLands] = useState<FactoryFarmerLand[]>([]);
  const [farmerId, setFarmerId] = useState('');
  const [landId, setLandId] = useState('');
  const [weight, setWeight] = useState('');
  const [moisture, setMoisture] = useState('');
  const [pluckedDate, setPluckedDate] = useState('');
  const [collectionDate, setCollectionDate] = useState(colomboDateTime.date);
  const [collectionTime, setCollectionTime] = useState(colomboDateTime.time);
  const [remarks, setRemarks] = useState('');
  const [quality, setQuality] = useState<LeafQuality>('Good');
  const [picker, setPicker] = useState<'farmer' | 'land' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getFactoryFarmers().then((result) => {
      if (active) setFarmers(result);
    }).catch((loadError: unknown) => {
      if (active) {
        Alert.alert(
          'Unable to load farmers',
          loadError instanceof Error ? loadError.message : 'Please try again.',
        );
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!farmerId) {
      return;
    }
    let active = true;
    getFactoryFarmerLands(farmerId).then((result) => {
      if (active) setLands(result);
    }).catch((loadError: unknown) => {
      if (active) {
        Alert.alert(
          'Unable to load tea lands',
          loadError instanceof Error ? loadError.message : 'Please try again.',
        );
      }
    });
    return () => { active = false; };
  }, [farmerId]);

  const selectOption = (value: string) => {
    if (picker === 'farmer') {
      const nextFarmerId = farmers.find((farmer) => formatFarmerLabel(farmer) === value)?.id || '';
      if (nextFarmerId !== farmerId) {
        setFarmerId(nextFarmerId);
        setLands([]);
        setLandId('');
      }
    }
    if (picker === 'land') {
      setLandId(lands.find((land) => land.landName === value)?.id || '');
    }
    setPicker(null);
  };

  async function saveSelfDelivery() {
    const numericWeight = Number(weight);
    const numericMoisture = Number(moisture);
    if (!farmerId || !landId || !pluckedDate || !collectionDate || !collectionTime
      || !weight.trim() || !moisture.trim()) {
      Alert.alert('Missing information', 'Complete the farmer, tea land, dates, weight and measured moisture.');
      return;
    }
    if (!Number.isFinite(numericWeight) || numericWeight <= 0
      || !Number.isFinite(numericMoisture) || numericMoisture < 0 || numericMoisture > 100) {
      Alert.alert('Invalid measurement', 'Enter a positive weight and moisture from 0 to 100%.');
      return;
    }
    if (!isIsoDate(pluckedDate) || !isIsoDate(collectionDate)
      || pluckedDate > collectionDate || !isTime(collectionTime)) {
      Alert.alert('Invalid date or time', 'Use YYYY-MM-DD dates and 24-hour HH:mm time; plucked date cannot be after collection date.');
      return;
    }
    setSaving(true);
    try {
      await createFactorySelfDelivery({
        farmerId,
        teaLandId: landId,
        pluckedDate,
        collectionDate,
        collectionTime,
        weight: numericWeight,
        leafQuality: quality,
        moisture: numericMoisture,
        remarks: remarks.trim() || null,
      });
      router.back();
    } catch (saveError) {
      Alert.alert(
        'Unable to save green leaf record',
        saveError instanceof Error ? saveError.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedFarmer = farmers.find((farmer) => farmer.id === farmerId);
  const selectedLand = lands.find((land) => land.id === landId);

  return (
    <ScreenFrame
      headerTitle="Add Green Leaf Record"
      onBack={() => router.back()}>
      <ScrollView
        contentContainerStyle={styles.formContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <FormPicker
          label="Farmer"
          icon="account-outline"
          value={selectedFarmer ? formatFarmerLabel(selectedFarmer) : ''}
          placeholder="Select Farmer"
          onPress={() => setPicker('farmer')}
        />
        <FormPicker
          label="Tea Land"
          icon="map-marker-outline"
          value={selectedLand?.landName || ''}
          placeholder="Select Land"
          onPress={() => setPicker('land')}
        />
        <View style={styles.dateTimeRow}>
          <FormField
            label="Plucked Date"
            icon="calendar-outline"
            value={pluckedDate}
            onChangeText={setPluckedDate}
            placeholder="YYYY-MM-DD"
          />
          <FormField
            label="Collection Date"
            icon="calendar-outline"
            value={collectionDate}
            onChangeText={setCollectionDate}
            placeholder="YYYY-MM-DD"
          />
        </View>
        <FormField
          label="Collection Time"
          icon="clock-time-four-outline"
          value={collectionTime}
          onChangeText={setCollectionTime}
          placeholder="HH:mm"
          autoCapitalize="none"
        />
        <FormField
          label="Green Leaf Weight"
          icon="weight-kilogram"
          value={weight}
          onChangeText={setWeight}
          placeholder="Enter weight"
          trailing="kg"
          keyboardType="decimal-pad"
        />
        <FormField
          label="Measured Moisture"
          icon="water-percent"
          value={moisture}
          onChangeText={setMoisture}
          placeholder="Enter measured moisture"
          trailing="%"
          keyboardType="decimal-pad"
        />
        <View style={styles.formGroup}>
          <FormLabel icon="leaf" label="Leaf Quality" />
          <View style={styles.qualityRow}>
            {(['Good', 'Average', 'Poor'] as LeafQuality[]).map((item) => {
              const active = quality === item;
              const itemColor = item === 'Good' ? '#07824D' : item === 'Average' ? '#E6A313' : '#EB5A67';
              const itemIcon: IconName = item === 'Good' ? 'leaf' : item === 'Average' ? 'leaf-circle' : 'leaf-off';
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  key={item}
                  onPress={() => setQuality(item)}
                  style={[styles.qualityOption, active && { borderColor: itemColor, backgroundColor: `${itemColor}12` }]}>
                  <MaterialCommunityIcons name={itemIcon} size={18} color={itemColor} />
                  <ThemedText type="smallBold" style={[styles.qualityOptionText, { color: itemColor }]}>
                    {item}
                  </ThemedText>
                  <View style={[styles.radio, active && { borderColor: itemColor }]}>
                    {active ? <View style={[styles.radioDot, { backgroundColor: itemColor }]} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <FormField
          label="Remarks"
          icon="text-box-outline"
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Add any remarks (optional)"
        />
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void saveSelfDelivery()}
          style={({ pressed }) => [styles.saveButton, (pressed || saving) && styles.buttonPressed]}>
          {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : (
            <MaterialCommunityIcons name="content-save-outline" size={16} color="#FFFFFF" />
          )}
          <ThemedText type="smallBold" style={styles.saveButtonText}>
            {saving ? 'Saving...' : 'Save Green Leaf Record'}
          </ThemedText>
        </Pressable>
      </ScrollView>
      <FilterModal
        visible={picker !== null}
        title={
          picker === 'farmer'
            ? 'Select Farmer'
            : 'Select Tea Land'
        }
        options={picker === 'farmer' ? farmers.map(formatFarmerLabel) : lands.map((land) => land.landName)}
        onSelect={selectOption}
        onClose={() => setPicker(null)}
      />
    </ScreenFrame>
  );
}

function FormLabel({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.formLabelRow}>
      <MaterialCommunityIcons name={icon} size={13} color="#4E7960" />
      <ThemedText type="smallBold" style={styles.formLabel}>
        {label}
      </ThemedText>
    </View>
  );
}

function FormField({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  trailing,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  icon: IconName;
  value: string;
  onChangeText?: (value: string) => void;
  placeholder: string;
  trailing?: string;
  keyboardType?: 'default' | 'decimal-pad';
  autoCapitalize?: 'none' | 'characters' | 'sentences' | 'words';
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <View style={styles.formInputWrap}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize={autoCapitalize ?? 'sentences'}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#91A096"
          style={styles.formInput}
          value={value}
        />
        {trailing ? <ThemedText type="small" style={styles.inputTrailing}>{trailing}</ThemedText> : null}
      </View>
    </View>
  );
}

function FormPicker({
  label,
  icon,
  value,
  placeholder,
  onPress,
}: {
  label: string;
  icon: IconName;
  value: string;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.formInputWrap}>
        <ThemedText type="small" style={[styles.formPickerText, !value && styles.placeholderText]}>
          {value || placeholder}
        </ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={17} color="#6E8275" />
      </Pressable>
    </View>
  );
}

export function AddGreenLeafRecordRoute() {
  return <AddGreenLeafRecordScreen />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(249, 253, 247, 0.82)',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43, 76, 53, 0.08)',
  },
  backButton: {
    width: 27,
    height: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#1B432E',
    fontSize: 14,
  },
  brandMark: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    color: green,
    fontSize: 6,
    lineHeight: 8,
  },
  listContent: {
    flex: 1,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 7,
  },
  searchWrap: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E9E0',
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  searchInput: {
    flex: 1,
    height: 32,
    color: '#293D30',
    fontSize: 10,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 6,
  },
  dateFilterRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 5,
  },
  dateFilterInput: {
    flex: 1,
    minHeight: 32,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DFE8DF',
    backgroundColor: 'rgba(255,255,255,0.94)',
    color: '#35473A',
    fontSize: 9,
  },
  filterButton: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#DFE8DF',
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  filterHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterLabel: {
    color: '#748277',
    fontSize: 8,
    lineHeight: 11,
  },
  filterValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterValue: {
    color: '#35473A',
    fontSize: 9,
    lineHeight: 13,
  },
  collectionCount: {
    color: '#758278',
    fontSize: 8,
    marginTop: 6,
    marginBottom: 3,
  },
  recordsList: {
    gap: 7,
    paddingBottom: 5,
  },
  recordCard: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E0E9DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  recordId: {
    color: '#22573A',
    fontSize: 10,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 7,
    lineHeight: 10,
  },
  recordInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 53,
  },
  recordDetails: {
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: '#526258',
    fontSize: 8,
    lineHeight: 11,
  },
  recordTime: {
    color: '#87938A',
    fontSize: 7,
    lineHeight: 9,
    paddingLeft: 16,
  },
  weightColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  weightText: {
    color: '#1D5D38',
    fontSize: 10,
  },
  qualityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  qualityText: {
    fontSize: 7,
    lineHeight: 10,
  },
  recordFooter: {
    minHeight: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#EFF2EE',
  },
  metaTextCompact: {
    fontSize: 7,
  },
  emptyText: {
    color: '#6B7B70',
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: 28,
  },
  addButton: {
    minHeight: 35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 5,
    borderRadius: 20,
    backgroundColor: green,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
  },
  buttonPressed: {
    opacity: 0.84,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(20, 35, 25, 0.34)',
  },
  modalCard: {
    padding: 15,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  modalTitle: {
    color: '#254331',
    fontSize: 14,
    marginBottom: 7,
  },
  modalOption: {
    minHeight: 38,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E7ECE7',
  },
  modalOptionText: {
    color: '#405447',
    fontSize: 12,
  },
  formContent: {
    paddingHorizontal: 12,
    paddingTop: 7,
    paddingBottom: 12,
  },
  formGroup: {
    marginBottom: 6,
  },
  formLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  formLabel: {
    color: '#394C3F',
    fontSize: 9,
    lineHeight: 12,
  },
  formInputWrap: {
    minHeight: 31,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DFE7DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  formInput: {
    flex: 1,
    height: 30,
    color: '#36483B',
    fontSize: 9,
    paddingVertical: 0,
  },
  formPickerText: {
    flex: 1,
    color: '#43564A',
    fontSize: 9,
  },
  placeholderText: {
    color: '#91A096',
  },
  inputTrailing: {
    color: '#87938A',
    fontSize: 8,
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 7,
  },
  qualityRow: {
    flexDirection: 'row',
    gap: 5,
  },
  qualityOption: {
    flex: 1,
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E3E9E3',
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  qualityOptionText: {
    fontSize: 8,
  },
  radio: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C8D3C9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  saveButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 3,
    borderRadius: 9,
    backgroundColor: green,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
  },
});
