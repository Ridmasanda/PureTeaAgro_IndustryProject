import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import {
  createFactoryDispatch,
  getDispatchableBatches,
  getFactoryDispatches,
  markFactoryDispatchDispatched,
  type DispatchableBatch,
  type FactoryDispatch,
} from '@/services/factory-dispatch-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type PickerKind = 'date' | 'grade' | 'batch';
type PickerOption = { label: string; value: string };

const green = '#075D38';

function colomboToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-');
  const monthName = new Intl.DateTimeFormat('en', {
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
  return `${day} ${monthName} ${year}`;
}

export default function TeaDispatchScreen() {
  const [screen, setScreen] = useState<'list' | 'create'>('list');
  const [records, setRecords] = useState<FactoryDispatch[]>([]);
  const [eligibleBatches, setEligibleBatches] = useState<DispatchableBatch[]>([]);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState('');
  const [newDispatch, setNewDispatch] = useState({
    batchId: '',
    grade: '',
    quantity: '',
    destination: '',
    vehicleNumber: '',
    packedDate: colomboToday(),
    remarks: '',
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      getFactoryDispatches({
        search,
        dateFrom: dateFilter || undefined,
        dateTo: dateFilter || undefined,
        grade: gradeFilter || undefined,
      }),
      getDispatchableBatches(),
    ])
      .then(([dispatches, batches]) => {
        if (!active) return;
        setRecords(dispatches);
        setEligibleBatches(batches);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateFilter, gradeFilter, refreshKey, search]);

  const selectedBatch = eligibleBatches.find((batch) => batch.id === newDispatch.batchId);
  const pickerOptions = useMemo<PickerOption[]>(() => {
    if (picker === 'date') {
      return [
        { label: 'All dates', value: '' },
        ...Array.from(new Set(records.map((record) => record.packedDate))).map((date) => ({
          label: formatDate(date),
          value: date,
        })),
      ];
    }
    if (picker === 'grade') {
      return [
        { label: 'All grades', value: '' },
        ...Array.from(new Set(records.map((record) => record.grade))).sort().map((grade) => ({
          label: grade,
          value: grade,
        })),
      ];
    }
    if (picker === 'batch') {
      return eligibleBatches.map((batch) => ({
        label: `${batch.batchCode} • ${batch.remainingWeightKg} kg available`,
        value: batch.id,
      }));
    }
    return [];
  }, [eligibleBatches, picker, records]);

  function updateNewDispatch(field: keyof typeof newDispatch, value: string) {
    setNewDispatch((current) => ({ ...current, [field]: value }));
  }

  function selectOption(value: string) {
    setLoading(true);
    setError('');
    if (picker === 'date') setDateFilter(value);
    if (picker === 'grade') setGradeFilter(value);
    if (picker === 'batch') updateNewDispatch('batchId', value);
    setPicker(null);
  }

  async function submitDispatch() {
    if (saving || !selectedBatch) return;
    setSaving(true);
    setError('');
    try {
      const dispatch = await createFactoryDispatch({
        batchId: selectedBatch.id,
        grade: newDispatch.grade,
        quantity: Number(newDispatch.quantity),
        unit: 'kg',
        destination: newDispatch.destination,
        vehicleNumber: newDispatch.vehicleNumber,
        packedDate: newDispatch.packedDate,
        remarks: newDispatch.remarks,
      });
      setNewDispatch({
        batchId: '',
        grade: '',
        quantity: '',
        destination: '',
        vehicleNumber: '',
        packedDate: colomboToday(),
        remarks: '',
      });
      setScreen('list');
      setLoading(true);
      setRefreshKey((current) => current + 1);
      Alert.alert('Dispatch record saved', `${dispatch.dispatchCode} is Pending.`);
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  function confirmMarkDispatched(dispatch: FactoryDispatch) {
    Alert.alert(
      'Mark as Dispatched?',
      `Confirm that ${dispatch.dispatchCode} has left the factory.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Mark Dispatched', onPress: () => { void markDispatched(dispatch); } },
      ],
    );
  }

  async function markDispatched(dispatch: FactoryDispatch) {
    if (markingId) return;
    setMarkingId(dispatch.id);
    setError('');
    try {
      const updated = await markFactoryDispatchDispatched(dispatch.id);
      setRecords((current) => current.map((record) => (
        record.id === updated.id ? updated : record
      )));
      setLoading(true);
      setRefreshKey((current) => current + 1);
      Alert.alert('Dispatch updated', `${updated.dispatchCode} is Dispatched.`);
    } catch (markError) {
      setError(errorMessage(markError));
    } finally {
      setMarkingId(null);
    }
  }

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
            onPress={() => {
              if (screen === 'create') setScreen('list');
              else router.back();
            }}
            style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={21} color="#274434" />
          </Pressable>
          <BrandHeaderLogo />
        </View>
        <View style={styles.screenTitleWrap}>
          <ThemedText type="smallBold" style={styles.screenTitle}>
            {screen === 'list' ? 'Tea Dispatch Book' : 'Add Dispatch Record'}
          </ThemedText>
          <ThemedText type="small" style={styles.screenSubtitle}>
            Record and manage tea dispatch details
          </ThemedText>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <ThemedText type="small" style={styles.errorText}>{error}</ThemedText>
            {screen === 'list' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setLoading(true);
                  setError('');
                  setRefreshKey((current) => current + 1);
                }}
                style={styles.retryButton}>
                <ThemedText type="smallBold" style={styles.retryText}>Retry</ThemedText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {screen === 'list' ? (
          <View style={styles.listScreen}>
            <View style={styles.searchBox}>
              <MaterialCommunityIcons name="magnify" size={16} color="#819187" />
              <TextInput
                accessibilityLabel="Search dispatch code, batch, or destination"
                onChangeText={(value) => {
                  setLoading(true);
                  setError('');
                  setSearch(value);
                }}
                placeholder="Search dispatch code, batch or destination..."
                placeholderTextColor="#8B9990"
                style={styles.searchInput}
                value={search}
              />
            </View>
            <View style={styles.filtersRow}>
              <FilterButton
                icon="calendar-outline"
                label="Date"
                value={dateFilter ? formatDate(dateFilter) : 'All'}
                onPress={() => setPicker('date')}
              />
              <FilterButton
                icon="medal-outline"
                label="Grade"
                value={gradeFilter || 'All'}
                onPress={() => setPicker('grade')}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setError('');
                setScreen('create');
              }}
              style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus" size={17} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.addButtonText}>
                Add Dispatch Record
              </ThemedText>
            </Pressable>
            <ScrollView contentContainerStyle={styles.recordsList} showsVerticalScrollIndicator={false}>
              {loading ? (
                <ActivityIndicator color={green} style={styles.loading} />
              ) : records.length > 0 ? (
                records.map((record) => (
                  <DispatchCard
                    key={record.id}
                    record={record}
                    marking={markingId === record.id}
                    onMark={() => confirmMarkDispatched(record)}
                  />
                ))
              ) : !error ? (
                <ThemedText type="small" style={styles.emptyText}>
                  No dispatch records match your filters.
                </ThemedText>
              ) : null}
            </ScrollView>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.formScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <FormSelect
              icon="factory"
              label="Completed Processing Batch"
              placeholder="Select eligible batch"
              value={selectedBatch
                ? `${selectedBatch.batchCode} • ${selectedBatch.remainingWeightKg} kg available`
                : ''}
              onPress={() => setPicker('batch')}
              disabled={eligibleBatches.length === 0 || loading}
            />
            {!loading && eligibleBatches.length === 0 ? (
              <ThemedText type="small" style={styles.helperText}>
                No completed, PHI-valid batch has undispatched weight.
              </ThemedText>
            ) : null}
            <FormInput
              icon="medal-outline"
              label="Tea Grade"
              placeholder="Enter grade"
              value={newDispatch.grade}
              onChangeText={(value) => updateNewDispatch('grade', value)}
            />
            <View style={styles.quantityRow}>
              <View style={styles.quantityInput}>
                <FormInput
                  icon="scale-balance"
                  label="Quantity"
                  placeholder="Enter quantity"
                  value={newDispatch.quantity}
                  onChangeText={(value) => updateNewDispatch('quantity', value)}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.unitBadge}>
                <ThemedText type="smallBold" style={styles.unitText}>kg</ThemedText>
              </View>
            </View>
            {selectedBatch ? (
              <ThemedText type="small" style={styles.helperText}>
                {selectedBatch.remainingWeightKg} kg remaining from {selectedBatch.outputWeightKg} kg output
              </ThemedText>
            ) : null}
            <FormInput
              icon="map-marker-outline"
              label="Destination"
              placeholder="Enter destination"
              value={newDispatch.destination}
              onChangeText={(value) => updateNewDispatch('destination', value)}
            />
            <FormInput
              icon="truck-outline"
              label="Vehicle Number"
              placeholder="Enter vehicle number"
              value={newDispatch.vehicleNumber}
              onChangeText={(value) => updateNewDispatch('vehicleNumber', value)}
            />
            <FormInput
              icon="calendar-outline"
              label="Packed Date"
              placeholder="YYYY-MM-DD"
              value={newDispatch.packedDate}
              onChangeText={(value) => updateNewDispatch('packedDate', value)}
            />
            <FormInput
              icon="text-box-outline"
              label="Remarks"
              placeholder="Add dispatch notes or remarks (optional)"
              value={newDispatch.remarks}
              onChangeText={(value) => updateNewDispatch('remarks', value)}
              multiline
            />
            <Pressable
              accessibilityRole="button"
              disabled={saving || loading || !selectedBatch}
              onPress={() => { void submitDispatch(); }}
              style={({ pressed }) => [
                styles.addButton,
                styles.submitButton,
                (saving || loading || !selectedBatch) && styles.disabledButton,
                pressed && styles.pressed,
              ]}>
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialCommunityIcons name="content-save-outline" size={16} color="#FFFFFF" />
              )}
              <ThemedText type="smallBold" style={styles.addButtonText}>
                {saving ? 'Saving...' : 'Save Dispatch Record'}
              </ThemedText>
            </Pressable>
          </ScrollView>
        )}

        <FactoryOfficerBottomNav activeTab="Books" />
        <SelectModal
          visible={picker !== null}
          title={picker === 'date'
            ? 'Filter by Date'
            : picker === 'grade' ? 'Filter by Grade' : 'Select Processing Batch'}
          options={pickerOptions}
          onClose={() => setPicker(null)}
          onSelect={selectOption}
        />
      </SafeAreaView>
    </ImageBackground>
  );
}

function DispatchCard({
  record,
  marking,
  onMark,
}: {
  record: FactoryDispatch;
  marking: boolean;
  onMark: () => void;
}) {
  const isPending = record.status === 'Pending';
  return (
    <View style={styles.dispatchCard}>
      <View style={styles.recordIcon}>
        <MaterialCommunityIcons name="leaf" size={15} color="#07844E" />
      </View>
      <View style={styles.recordMain}>
        <View style={styles.recordHeader}>
          <ThemedText type="smallBold" style={styles.dispatchId}>{record.dispatchCode}</ThemedText>
          <View style={[styles.statusPill, isPending && styles.pendingPill]}>
            <ThemedText type="smallBold" style={[styles.statusText, isPending && styles.pendingText]}>
              {record.status}
            </ThemedText>
          </View>
        </View>
        <View style={styles.recordDetails}>
          <View style={styles.recordLeftDetails}>
            <ThemedText type="small" style={styles.detailText}>Batch: {record.batchCode}</ThemedText>
            <ThemedText type="small" style={styles.detailText}>Grade: {record.grade}</ThemedText>
            <ThemedText type="small" style={styles.detailText}>Packed: {formatDate(record.packedDate)}</ThemedText>
            <ThemedText type="small" style={styles.detailText}>Vehicle: {record.vehicleNumber}</ThemedText>
          </View>
          <View style={styles.recordRightDetails}>
            <ThemedText type="small" style={styles.detailText}>
              Qty: <ThemedText type="smallBold" style={styles.detailStrong}>{record.quantity} kg</ThemedText>
            </ThemedText>
            <ThemedText type="small" style={styles.detailText}>Dest: {record.destination}</ThemedText>
            {isPending ? (
              record.dispatchBlocked ? (
                <ThemedText type="smallBold" style={styles.blockedText}>PHI issue</ThemedText>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={marking}
                  onPress={onMark}
                  style={({ pressed }) => [
                    styles.markButton,
                    marking && styles.disabledButton,
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold" style={styles.markButtonText}>
                    {marking ? 'Updating...' : 'Mark Dispatched'}
                  </ThemedText>
                </Pressable>
              )
            ) : null}
          </View>
        </View>
      </View>
    </View>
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
      <MaterialCommunityIcons name={icon} size={13} color="#19804E" />
      <View style={styles.filterButtonText}>
        <ThemedText type="small" style={styles.filterLabel}>{label}</ThemedText>
        <ThemedText type="smallBold" style={styles.filterValue} numberOfLines={1}>{value}</ThemedText>
      </View>
      <MaterialCommunityIcons name="chevron-down" size={14} color="#819187" />
    </Pressable>
  );
}

function FormLabel({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.formLabelRow}>
      <View style={styles.formIcon}>
        <MaterialCommunityIcons name={icon} size={13} color="#19804E" />
      </View>
      <ThemedText type="smallBold" style={styles.formLabel}>{label}</ThemedText>
    </View>
  );
}

function FormInput({
  icon,
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  keyboardType,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'decimal-pad';
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <View style={[styles.inputWrap, multiline && styles.multilineWrap]}>
        <TextInput
          accessibilityLabel={label}
          keyboardType={keyboardType}
          multiline={multiline}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#87958C"
          style={[styles.input, multiline && styles.multilineInput]}
          value={value}
        />
      </View>
    </View>
  );
}

function FormSelect({
  icon,
  label,
  placeholder,
  value,
  onPress,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[styles.inputWrap, disabled && styles.disabledSelect]}>
        <ThemedText type="small" style={[styles.input, !value && styles.placeholder]} numberOfLines={1}>
          {value || placeholder}
        </ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={15} color="#829188" />
      </Pressable>
    </View>
  );
}

function SelectModal({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: PickerOption[];
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <View style={styles.modalCard}>
          <ThemedText type="smallBold" style={styles.modalTitle}>{title}</ThemedText>
          {options.length > 0 ? options.map((option) => (
            <Pressable
              key={`${option.value}-${option.label}`}
              accessibilityRole="button"
              onPress={() => onSelect(option.value)}
              style={styles.modalOption}>
              <ThemedText type="small" style={styles.modalOptionText}>{option.label}</ThemedText>
              <MaterialCommunityIcons name="chevron-right" size={15} color="#829188" />
            </Pressable>
          )) : (
            <ThemedText type="small" style={styles.emptyPickerText}>No options available.</ThemedText>
          )}
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.modalCancel}>
            <ThemedText type="smallBold" style={styles.modalCancelText}>Cancel</ThemedText>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.69)' },
  safeArea: { flex: 1 },
  header: { height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13 },
  backButton: { width: 30, height: 34, justifyContent: 'center' },
  screenTitleWrap: { paddingHorizontal: 13, paddingTop: 1, paddingBottom: 5 },
  screenTitle: { color: '#183E2A', fontSize: 16, lineHeight: 20 },
  screenSubtitle: { color: '#728176', fontSize: 8, lineHeight: 12 },
  listScreen: { flex: 1, paddingHorizontal: 10, paddingTop: 1, paddingBottom: 5 },
  searchBox: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, borderRadius: 8, borderWidth: 1, borderColor: '#DCE8DC', backgroundColor: 'rgba(255,255,255,0.95)' },
  searchInput: { flex: 1, height: 34, fontSize: 10, color: '#3E5145', paddingVertical: 0 },
  filtersRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  filterButton: { flex: 1, minHeight: 39, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 7, borderRadius: 9, borderWidth: 1, borderColor: '#DCE8DC', backgroundColor: 'rgba(255,255,255,0.96)' },
  filterButtonText: { flex: 1 },
  filterLabel: { color: '#819087', fontSize: 7, lineHeight: 9 },
  filterValue: { color: '#44564A', fontSize: 9, lineHeight: 12 },
  addButton: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 7, borderRadius: 18, backgroundColor: green },
  addButtonText: { color: '#FFFFFF', fontSize: 9 },
  pressed: { opacity: 0.84 },
  recordsList: { flexGrow: 1, gap: 7, paddingTop: 10, paddingBottom: 8 },
  dispatchCard: { minHeight: 94, flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 9, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: '#E1E9E1', backgroundColor: 'rgba(255,255,255,0.97)' },
  recordIcon: { width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2F4E7' },
  recordMain: { flex: 1 },
  recordHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  dispatchId: { color: '#34473A', fontSize: 9 },
  statusPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9, backgroundColor: '#DDF5E5' },
  pendingPill: { backgroundColor: '#FFF1CE' },
  statusText: { color: '#178249', fontSize: 7 },
  pendingText: { color: '#B97A00' },
  recordDetails: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  recordLeftDetails: { flex: 1, gap: 2 },
  recordRightDetails: { flex: 1, alignItems: 'flex-start', gap: 3 },
  detailText: { color: '#78877D', fontSize: 8, lineHeight: 11 },
  detailStrong: { color: '#46574C', fontSize: 8 },
  markButton: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 10, backgroundColor: green, marginTop: 2 },
  markButtonText: { color: '#FFFFFF', fontSize: 7 },
  blockedText: { color: '#B34B36', fontSize: 8 },
  emptyText: { color: '#738177', textAlign: 'center', fontSize: 10, padding: 24 },
  loading: { marginTop: 28 },
  formScreen: { flexGrow: 1, gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 15 },
  formGroup: { marginBottom: 1 },
  formLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  formIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#E2F3E7', alignItems: 'center', justifyContent: 'center' },
  formLabel: { color: '#45584A', fontSize: 8 },
  inputWrap: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: 30, paddingHorizontal: 9, borderRadius: 8, borderWidth: 1, borderColor: '#DDE7DD', backgroundColor: 'rgba(255,255,255,0.96)' },
  input: { flex: 1, minHeight: 36, color: '#415348', fontSize: 9, paddingVertical: 0 },
  placeholder: { color: '#87958C' },
  disabledSelect: { opacity: 0.6 },
  multilineWrap: { minHeight: 60, alignItems: 'flex-start', paddingTop: 5 },
  multilineInput: { minHeight: 50, textAlignVertical: 'top' },
  quantityRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  quantityInput: { flex: 1 },
  unitBadge: { width: 54, minHeight: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 3, borderRadius: 8, backgroundColor: '#E2F3E7' },
  unitText: { color: green, fontSize: 10 },
  helperText: { color: '#748379', fontSize: 8, marginLeft: 30, marginTop: -6 },
  submitButton: { minHeight: 40, marginTop: 8 },
  disabledButton: { opacity: 0.55 },
  errorBox: { marginHorizontal: 12, marginTop: 5, padding: 9, borderRadius: 8, backgroundColor: '#FCEDEA' },
  errorText: { color: '#9F3E2D', fontSize: 9 },
  retryButton: { alignSelf: 'flex-start', paddingTop: 5 },
  retryText: { color: green, fontSize: 9 },
  modalBackdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 27, backgroundColor: 'rgba(22, 37, 27, 0.35)' },
  modalCard: { maxHeight: '80%', padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF' },
  modalTitle: { color: '#294533', fontSize: 12, marginBottom: 6 },
  modalOption: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E8EEE8' },
  modalOptionText: { flex: 1, color: '#48594D', fontSize: 10 },
  emptyPickerText: { color: '#738177', fontSize: 9, paddingVertical: 12 },
  modalCancel: { alignSelf: 'flex-end', paddingHorizontal: 8, paddingTop: 9 },
  modalCancelText: { color: green, fontSize: 9 },
});
