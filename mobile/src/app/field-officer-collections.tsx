import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  getCollectionFarmers,
  getFarmerTeaLands,
  getLeafCollectors,
  saveLeafCollection,
  type CollectionFarmer,
  type FarmerTeaLand,
  type LeafCollector,
} from '@/services/leaf-collection-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type PickerKind = 'farmer' | 'land' | 'collector';
type PickerOption = { id: string; title: string; details: string };

const qualities: { label: 'Good' | 'Average' | 'Poor'; icon: IconName; color: string }[] = [
  { label: 'Good', icon: 'leaf' as IconName, color: '#008F5A' },
  { label: 'Average', icon: 'leaf' as IconName, color: '#F2A400' },
  { label: 'Poor', icon: 'leaf' as IconName, color: '#F04768' },
];

function CollectionField({
  label,
  icon,
  placeholder,
  value,
  onChangeText,
  trailing = 'chevron-down',
  noTrailing = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}: {
  label: string;
  icon: IconName;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  trailing?: IconName;
  noTrailing?: boolean;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <View style={styles.fieldGroup}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>
        <MaterialCommunityIcons name={icon} size={12} color="#14774D" /> {label}
      </ThemedText>
      <View style={styles.field}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#98AAB2"
          style={styles.fieldInput}
          value={value}
        />
        {!noTrailing && <MaterialCommunityIcons name={trailing} size={16} color="#23845C" />}
      </View>
    </View>
  );
}

function PickerField({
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
    <View style={styles.fieldGroup}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>
        <MaterialCommunityIcons name={icon} size={12} color="#14774D" /> {label}
      </ThemedText>
      <Pressable
        accessibilityLabel={value || placeholder}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[styles.field, disabled && styles.fieldDisabled]}>
        <ThemedText numberOfLines={1} style={[styles.pickerText, !value && styles.placeholderText]}>
          {value || placeholder}
        </ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={16} color="#23845C" />
      </Pressable>
    </View>
  );
}

function localDateTime() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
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

export default function FieldOfficerCollectionsScreen() {
  const initialDateTime = localDateTime();
  const [farmers, setFarmers] = useState<CollectionFarmer[]>([]);
  const [lands, setLands] = useState<FarmerTeaLand[]>([]);
  const [collectors, setCollectors] = useState<LeafCollector[]>([]);
  const [selectedFarmer, setSelectedFarmer] = useState<CollectionFarmer | null>(null);
  const [selectedLand, setSelectedLand] = useState<FarmerTeaLand | null>(null);
  const [selectedCollector, setSelectedCollector] = useState<LeafCollector | null>(null);
  const [date, setDate] = useState(initialDateTime.date);
  const [time, setTime] = useState(initialDateTime.time);
  const [weight, setWeight] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [remarks, setRemarks] = useState('');
  const [quality, setQuality] = useState<'Good' | 'Average' | 'Poor'>('Good');
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [loadingFarmers, setLoadingFarmers] = useState(true);
  const [loadingLands, setLoadingLands] = useState(false);
  const [loadingCollectors, setLoadingCollectors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState('');
  const [saveError, setSaveError] = useState('');

  const loadFarmers = useCallback(async () => {
    setLoadingFarmers(true);
    setDataError('');
    try {
      setFarmers(await getCollectionFarmers());
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to load farmers.');
    } finally {
      setLoadingFarmers(false);
    }
  }, []);

  useEffect(() => {
    void loadFarmers();
  }, [loadFarmers]);

  const chooseFarmer = async (farmerRecord: CollectionFarmer) => {
    setSelectedFarmer(farmerRecord);
    setSelectedLand(null);
    setLands([]);
    setPicker(null);
    setPickerSearch('');
    setDataError('');
    setLoadingLands(true);
    try {
      setLands(await getFarmerTeaLands(farmerRecord.id));
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to load this farmer’s tea lands.');
    } finally {
      setLoadingLands(false);
    }
  };

  const openCollectorPicker = async () => {
    setDataError('');
    setLoadingCollectors(true);
    try {
      setCollectors(await getLeafCollectors(vehicle.trim()));
      setPickerSearch('');
      setPicker('collector');
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to load leaf collectors.');
    } finally {
      setLoadingCollectors(false);
    }
  };

  const pickerOptions: PickerOption[] = picker === 'farmer'
    ? farmers.map((item) => ({
      id: item.id,
      title: item.fullName,
      details: [item.mobile, item.district, item.address].filter(Boolean).join(' · '),
    }))
    : picker === 'land'
      ? lands.map((item) => ({
        id: item.id,
        title: item.landName,
        details: `${item.area} ha · ${item.district} · ${item.address}`,
      }))
      : picker === 'collector'
        ? collectors.map((item) => ({
          id: item.id,
          title: item.fullName,
          details: [
            item.employeeId ? `ID ${item.employeeId}` : '',
            item.mobile,
            item.district,
            item.factory,
            `Vehicle ${item.vehicleNumber}`,
          ].filter(Boolean).join(' · '),
        }))
        : [];
  const filteredPickerOptions = pickerOptions.filter((option) =>
    `${option.title} ${option.details}`.toLowerCase().includes(pickerSearch.trim().toLowerCase()),
  );

  const choosePickerOption = (id: string) => {
    if (picker === 'farmer') {
      const selected = farmers.find((item) => item.id === id);
      if (selected) void chooseFarmer(selected);
    } else if (picker === 'land') {
      setSelectedLand(lands.find((item) => item.id === id) ?? null);
      setPicker(null);
      setPickerSearch('');
    } else if (picker === 'collector') {
      const selected = collectors.find((item) => item.id === id);
      if (selected) {
        setSelectedCollector(selected);
        setVehicle(selected.vehicleNumber);
        setPicker(null);
        setPickerSearch('');
      }
    }
  };

  const saveCollection = async () => {
    setSaveError('');
    if (!selectedFarmer || !selectedLand || !selectedCollector) {
      setSaveError('Select a farmer, one of their tea lands, and a registered collector.');
      return;
    }
    if (vehicle.trim().toUpperCase() !== selectedCollector.vehicleNumber.trim().toUpperCase()) {
      setSaveError('The vehicle number must match the selected collector’s registered vehicle.');
      return;
    }
    if (!date.trim() || !time.trim() || !Number.isFinite(Number(weight)) || Number(weight) <= 0) {
      setSaveError('Enter a valid date, time, and green leaf weight greater than zero.');
      return;
    }

    setSaving(true);
    try {
      await saveLeafCollection({
        farmerId: selectedFarmer.id,
        landId: selectedLand.id,
        collectorId: selectedCollector.id,
        vehicleNumber: vehicle.trim().toUpperCase(),
        collectionDate: date.trim(),
        collectionTime: time.trim(),
        weightKg: Number(weight),
        quality,
        remarks: remarks.trim(),
      });
      router.replace('/field-officer-collection-history');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save the leaf collection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
          <View style={styles.page}>
            <ScrollView
              bounces={false}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={styles.header}>
                <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
                  <MaterialCommunityIcons name="arrow-left" size={21} color="#16834B" />
                </Pressable>
                <ThemedText type="smallBold" style={styles.headerTitle}>Record Leaf Collection</ThemedText>
                <ThemedText style={styles.headerBrand}>PureTeaAgro</ThemedText>
              </View>

              <PickerField
                icon="account-outline"
                label="Farmer"
                onPress={() => {
                  setPickerSearch('');
                  setPicker('farmer');
                }}
                placeholder={loadingFarmers ? 'Loading farmers...' : 'Select Farmer'}
                value={selectedFarmer?.fullName ?? ''}
              />
              {selectedFarmer ? (
                <ThemedText style={styles.selectionDetails}>
                  {[selectedFarmer.mobile, selectedFarmer.district, selectedFarmer.address].filter(Boolean).join(' · ')}
                </ThemedText>
              ) : null}
              <PickerField
                disabled={!selectedFarmer || loadingLands}
                icon="leaf"
                label="Tea Land"
                onPress={() => {
                  setPickerSearch('');
                  setPicker('land');
                }}
                placeholder={loadingLands ? 'Loading tea lands...' : selectedFarmer ? 'Select Land' : 'Select a farmer first'}
                value={selectedLand?.landName ?? ''}
              />
              {selectedLand ? (
                <ThemedText style={styles.selectionDetails}>
                  {selectedLand.area} ha · {selectedLand.district} · {selectedLand.address}
                  {selectedLand.teaVariety ? ` · ${selectedLand.teaVariety}` : ''}
                </ThemedText>
              ) : null}

              <View style={styles.inlineFields}>
                <View style={styles.inlineFieldWide}>
                  <CollectionField
                    autoCapitalize="none"
                    icon="calendar-outline"
                    label="Date (YYYY-MM-DD)"
                    placeholder="YYYY-MM-DD"
                    value={date}
                    onChangeText={setDate}
                    trailing="calendar-outline"
                  />
                </View>
                <View style={styles.timeField}>
                  <View style={styles.fieldSpacer} />
                  <View style={styles.field}>
                    <TextInput
                      accessibilityLabel="Time (HH:mm)"
                      autoCapitalize="none"
                      onChangeText={setTime}
                      placeholder="HH:mm"
                      placeholderTextColor="#98AAB2"
                      style={styles.fieldInput}
                      value={time}
                    />
                    <MaterialCommunityIcons name="clock-outline" size={14} color="#23845C" />
                  </View>
                </View>
              </View>

              <View style={styles.weightGroup}>
                <ThemedText type="smallBold" style={styles.fieldLabel}>
                  <MaterialCommunityIcons name="weight-gram" size={12} color="#14774D" /> Green Leaf Weight
                </ThemedText>
                <View style={styles.weightField}>
                  <TextInput accessibilityLabel="Green Leaf Weight" keyboardType="decimal-pad" onChangeText={setWeight} style={styles.weightInput} value={weight} />
                  <ThemedText style={styles.unit}>kg</ThemedText>
                </View>
              </View>

              <ThemedText type="smallBold" style={styles.fieldLabel}>
                <MaterialCommunityIcons name="leaf" size={12} color="#14774D" /> Leaf Quality
              </ThemedText>
              <View style={styles.qualityRow}>
                {qualities.map((item) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: quality === item.label }}
                    key={item.label}
                    onPress={() => setQuality(item.label)}
                    style={[styles.qualityCard, quality === item.label && styles.qualitySelected]}>
                    <MaterialCommunityIcons name={item.icon} size={17} color={item.color} />
                    <ThemedText style={styles.qualityText}>{item.label}</ThemedText>
                    <View style={[styles.qualityRadio, quality === item.label && { backgroundColor: item.color, borderColor: item.color }]}>
                      {quality === item.label && <MaterialCommunityIcons name="check" size={10} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                ))}
              </View>

              <CollectionField
                autoCapitalize="characters"
                icon="truck-outline"
                label="Vehicle Number"
                placeholder="Enter registered vehicle number"
                value={vehicle}
                onChangeText={(value) => {
                  setVehicle(value.toUpperCase());
                  setSelectedCollector((current) =>
                    current && current.vehicleNumber.toUpperCase() === value.trim().toUpperCase()
                      ? current
                      : null,
                  );
                }}
                noTrailing
              />
              <PickerField
                disabled={loadingCollectors}
                icon="account-outline"
                label="Collector"
                onPress={() => void openCollectorPicker()}
                placeholder={loadingCollectors ? 'Loading collectors...' : 'Select Collector'}
                value={selectedCollector?.fullName ?? ''}
              />
              {selectedCollector ? (
                <ThemedText style={styles.selectionDetails}>
                  {[
                    selectedCollector.employeeId ? `ID ${selectedCollector.employeeId}` : '',
                    selectedCollector.mobile,
                    selectedCollector.district,
                    selectedCollector.factory,
                    `Vehicle ${selectedCollector.vehicleNumber}`,
                  ].filter(Boolean).join(' · ')}
                </ThemedText>
              ) : null}

              <View style={styles.remarksGroup}>
                <ThemedText type="smallBold" style={styles.fieldLabel}>
                  <MaterialCommunityIcons name="comment-outline" size={12} color="#14774D" /> Remarks
                </ThemedText>
                <TextInput
                  accessibilityLabel="Remarks"
                  multiline
                  onChangeText={setRemarks}
                  placeholder="Add any notes (optional)"
                  placeholderTextColor="#98AAB2"
                  style={styles.remarks}
                  value={remarks}
                />
              </View>
            </ScrollView>

            {dataError ? <ThemedText accessibilityRole="alert" style={styles.errorText}>{dataError}</ThemedText> : null}
            {saveError ? <ThemedText accessibilityRole="alert" style={styles.errorText}>{saveError}</ThemedText> : null}
            <Pressable
              accessibilityLabel="Save Collection"
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void saveCollection()}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, saving && styles.disabledButton]}>
              <MaterialCommunityIcons name={saving ? 'timer-sand' : 'content-save-outline'} size={17} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.saveText}>{saving ? 'Saving...' : 'Save Collection'}</ThemedText>
            </Pressable>

            <View style={styles.bottomNavigation}>
              <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
              <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
              <BottomTab icon="leaf" label="Collections" active />
              <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
              <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal
        animationType="fade"
        onRequestClose={() => setPicker(null)}
        transparent
        visible={picker !== null}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <ThemedText type="smallBold" style={styles.modalTitle}>
                {picker === 'farmer' ? 'Select Farmer' : picker === 'land' ? 'Select Tea Land' : 'Select Collector'}
              </ThemedText>
              <Pressable
                accessibilityLabel="Close selection"
                accessibilityRole="button"
                onPress={() => setPicker(null)}
                style={styles.modalClose}>
                <MaterialCommunityIcons name="close" size={20} color="#536372" />
              </Pressable>
            </View>
            {picker !== 'land' && (
              <View style={styles.searchField}>
                <MaterialCommunityIcons name="magnify" size={15} color="#8FAAB3" />
                <TextInput
                  accessibilityLabel="Search options"
                  onChangeText={setPickerSearch}
                  placeholder="Search by name, district, or ID"
                  placeholderTextColor="#95A9AF"
                  style={styles.searchInput}
                  value={pickerSearch}
                />
              </View>
            )}
            {loadingFarmers && picker === 'farmer' ? (
              <ActivityIndicator color="#087A4A" style={styles.listStatus} />
            ) : loadingLands && picker === 'land' ? (
              <ActivityIndicator color="#087A4A" style={styles.listStatus} />
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.optionList}>
                {filteredPickerOptions.map((option) => (
                  <Pressable
                    accessibilityRole="button"
                    key={option.id}
                    onPress={() => choosePickerOption(option.id)}
                    style={styles.option}>
                    <ThemedText type="smallBold" style={styles.optionTitle}>{option.title}</ThemedText>
                    {option.details ? <ThemedText style={styles.optionDetails}>{option.details}</ThemedText> : null}
                  </Pressable>
                ))}
                {filteredPickerOptions.length === 0 && (
                  <ThemedText style={styles.emptyOptions}>
                    {picker === 'land' ? 'No tea lands registered for this farmer.' : 'No matching records found.'}
                  </ThemedText>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  keyboard: { flex: 1 },
  page: { flex: 1 },
  content: { paddingBottom: 10 },
  header: { height: 53, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, backgroundColor: 'rgba(250,255,251,0.74)' },
  backButton: { width: 29, height: 29, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1C3444', fontSize: 13, lineHeight: 18, marginLeft: 3 },
  headerBrand: { color: '#5AA486', fontSize: 7, lineHeight: 10 },
  fieldGroup: { marginHorizontal: 14, marginTop: 6 },
  fieldLabel: { color: '#234A3B', fontSize: 8, lineHeight: 12, marginBottom: 4 },
  field: { height: 31, borderRadius: 8, borderWidth: 1, borderColor: '#B8EED0', backgroundColor: 'rgba(255,255,255,0.94)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  fieldDisabled: { opacity: 0.6 },
  fieldInput: { flex: 1, color: '#324D52', fontSize: 9, lineHeight: 13, paddingVertical: 0 },
  pickerText: { flex: 1, color: '#324D52', fontSize: 9, lineHeight: 13, marginRight: 8 },
  placeholderText: { color: '#98AAB2' },
  selectionDetails: { color: '#61786F', fontSize: 7, lineHeight: 10, marginHorizontal: 16, marginTop: 3 },
  inlineFields: { flexDirection: 'row', marginHorizontal: 14, gap: 8 },
  inlineFieldWide: { flex: 1.25, marginHorizontal: 0 },
  timeField: { flex: 0.85, marginTop: 6 },
  fieldSpacer: { height: 16 },
  weightGroup: { marginHorizontal: 14, marginTop: 7 },
  weightField: { height: 31, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.94)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  weightInput: { flex: 1, color: '#324D52', fontSize: 9 },
  unit: { color: '#879CA5', fontSize: 9, backgroundColor: '#F1F5F6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  qualityRow: { flexDirection: 'row', gap: 7, marginHorizontal: 14, marginTop: 3 },
  qualityCard: { flex: 1, height: 49, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' },
  qualitySelected: { borderWidth: 1.5, borderColor: '#00A66F', backgroundColor: 'rgba(238,255,246,0.9)' },
  qualityText: { color: '#405E56', fontSize: 8, lineHeight: 11, marginTop: 3 },
  qualityRadio: { position: 'absolute', right: 5, top: 5, width: 11, height: 11, borderRadius: 6, borderWidth: 1, borderColor: '#D2DEE0', alignItems: 'center', justifyContent: 'center' },
  remarksGroup: { marginHorizontal: 14, marginTop: 6 },
  remarks: { height: 45, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.94)', padding: 10, textAlignVertical: 'top', color: '#324D52', fontSize: 9 },
  errorText: { color: '#B42318', fontSize: 8, lineHeight: 11, textAlign: 'center', marginHorizontal: 14, marginTop: 4 },
  saveButton: { height: 36, marginHorizontal: 14, marginBottom: 7, borderRadius: 8, backgroundColor: '#056D31', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  saveText: { color: '#FFFFFF', fontSize: 10, lineHeight: 14 },
  disabledButton: { opacity: 0.65 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,31,22,0.42)', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 42 },
  modalCard: { maxHeight: '90%', borderRadius: 14, backgroundColor: '#FFFFFF', padding: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  modalTitle: { color: '#174B2F', fontSize: 13 },
  modalClose: { padding: 4 },
  searchField: { height: 34, borderRadius: 8, borderWidth: 1, borderColor: '#B9ECCE', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, marginBottom: 6 },
  searchInput: { flex: 1, color: '#385850', fontSize: 9, paddingVertical: 0, marginLeft: 6 },
  optionList: { flexGrow: 0 },
  listStatus: { paddingVertical: 20 },
  option: { borderBottomWidth: 1, borderBottomColor: '#E8EFEB', paddingVertical: 10, paddingHorizontal: 3 },
  optionTitle: { color: '#263F3F', fontSize: 10, lineHeight: 14 },
  optionDetails: { color: '#728581', fontSize: 8, lineHeight: 12, marginTop: 2 },
  emptyOptions: { color: '#718582', fontSize: 9, textAlign: 'center', paddingVertical: 24 },
  pressed: { opacity: 0.82 },
  bottomNavigation: { height: 55, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#8C9AA8', fontSize: 7, lineHeight: 10 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
});
