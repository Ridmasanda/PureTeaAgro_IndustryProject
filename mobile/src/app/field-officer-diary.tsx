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
  type CollectionFarmer,
  type FarmerTeaLand,
} from '@/services/leaf-collection-api';
import { createFieldDiary } from '@/services/field-diary-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type PickerKind = 'farmer' | 'land';
type PickerOption = { id: string; title: string; details: string };

const workTypes: { label: string; icon: IconName }[] = [
  { label: 'Plucking', icon: 'leaf' },
  { label: 'Pruning', icon: 'content-cut' },
  { label: 'Fertilizer\nApplication', icon: 'beaker-outline' },
  { label: 'Chemical\nApplication', icon: 'flask-outline' },
  { label: 'Weed Control', icon: 'sprout-outline' },
  { label: 'Soil / Water\nManagement', icon: 'water-outline' },
  { label: 'Other', icon: 'dots-horizontal' },
];

function DiaryField({
  label,
  placeholder,
  value,
  icon,
  onChangeText,
  trailing,
}: {
  label: string;
  placeholder: string;
  value: string;
  icon: IconName;
  onChangeText?: (value: string) => void;
  trailing?: IconName;
}) {
  return (
    <View style={styles.fieldGroup}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>
        <MaterialCommunityIcons name={icon} size={12} color="#14774D" /> {label}
      </ThemedText>
      <View style={styles.field}>
        <TextInput
          accessibilityLabel={label}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#98AAB2"
          style={styles.fieldInput}
          value={value}
        />
        {trailing && <MaterialCommunityIcons name={trailing} size={16} color="#23845C" />}
      </View>
    </View>
  );
}

function DiaryPicker({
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

function localDate() {
  const today = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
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

export default function FieldOfficerDiaryScreen() {
  const [date, setDate] = useState(localDate());
  const [farmers, setFarmers] = useState<CollectionFarmer[]>([]);
  const [lands, setLands] = useState<FarmerTeaLand[]>([]);
  const [selectedFarmer, setSelectedFarmer] = useState<CollectionFarmer | null>(null);
  const [selectedLand, setSelectedLand] = useState<FarmerTeaLand | null>(null);
  const [hours, setHours] = useState('');
  const [workers, setWorkers] = useState('');
  const [remarks, setRemarks] = useState('');
  const [selectedWork, setSelectedWork] = useState('Plucking');
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [loadingFarmers, setLoadingFarmers] = useState(true);
  const [loadingLands, setLoadingLands] = useState(false);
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

  const pickerOptions: PickerOption[] = picker === 'farmer'
    ? farmers.map((farmerRecord) => ({
      id: farmerRecord.id,
      title: farmerRecord.fullName,
      details: [farmerRecord.mobile, farmerRecord.district, farmerRecord.address].filter(Boolean).join(' · '),
    }))
    : picker === 'land'
      ? lands.map((landRecord) => ({
        id: landRecord.id,
        title: landRecord.landName,
        details: `${landRecord.area} ha · ${landRecord.district} · ${landRecord.address}`,
      }))
      : [];
  const filteredPickerOptions = pickerOptions.filter((option) =>
    `${option.title} ${option.details}`.toLowerCase().includes(pickerSearch.trim().toLowerCase()),
  );

  const choosePickerOption = (id: string) => {
    if (picker === 'farmer') {
      const selected = farmers.find((farmerRecord) => farmerRecord.id === id);
      if (selected) void chooseFarmer(selected);
    } else if (picker === 'land') {
      setSelectedLand(lands.find((landRecord) => landRecord.id === id) ?? null);
      setPicker(null);
      setPickerSearch('');
    }
  };

  const saveDiary = async () => {
    setSaveError('');
    const workerCount = Number(workers);
    const workingHours = Number(hours);
    if (!selectedFarmer || !selectedLand) {
      setSaveError('Select a farmer and one of that farmer’s tea lands.');
      return;
    }
    if (!date.trim() || !Number.isInteger(workerCount) || workerCount <= 0
      || !Number.isFinite(workingHours) || workingHours <= 0 || workingHours > 24) {
      setSaveError('Enter a valid date, worker count, and working hours (up to 24).');
      return;
    }

    setSaving(true);
    try {
      const record = await createFieldDiary({
        farmerId: selectedFarmer.id,
        landId: selectedLand.id,
        date: date.trim(),
        activity: selectedWork.replace(/\n/g, ' '),
        workers: workerCount,
        workingHours,
        remarks: remarks.trim(),
      });
      router.push({
        pathname: '/field-officer-diary-success',
        params: { diaryId: record.id },
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save the field diary.');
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
                <ThemedText type="smallBold" style={styles.headerTitle}>Field Diary</ThemedText>
                <ThemedText style={styles.headerBrand}>PureTeaAgro</ThemedText>
              </View>

              <DiaryField
                icon="calendar-outline"
                label="Date (YYYY-MM-DD)"
                placeholder="YYYY-MM-DD"
                trailing="calendar-outline"
                value={date}
                onChangeText={setDate}
              />
              <DiaryPicker
                icon="account-outline"
                label="Farmer"
                placeholder="Select Farmer"
                value={selectedFarmer?.fullName ?? ''}
                onPress={() => {
                  setPickerSearch('');
                  setPicker('farmer');
                }}
              />
              {selectedFarmer ? (
                <ThemedText style={styles.selectionDetails}>
                  {[selectedFarmer.mobile, selectedFarmer.district, selectedFarmer.address].filter(Boolean).join(' · ')}
                </ThemedText>
              ) : null}
              <DiaryPicker
                disabled={!selectedFarmer || loadingLands}
                icon="leaf"
                label="Tea Land"
                placeholder={loadingLands ? 'Loading tea lands...' : selectedFarmer ? 'Select Land' : 'Select a farmer first'}
                value={selectedLand?.landName ?? ''}
                onPress={() => {
                  setPickerSearch('');
                  setPicker('land');
                }}
              />
              {selectedLand ? (
                <ThemedText style={styles.selectionDetails}>
                  {selectedLand.area} ha · {selectedLand.district} · {selectedLand.address}
                  {selectedLand.teaVariety ? ` · ${selectedLand.teaVariety}` : ''}
                </ThemedText>
              ) : null}

              <ThemedText type="smallBold" style={styles.sectionTitle}>
                <MaterialCommunityIcons name="clipboard-text-outline" size={12} color="#14774D" /> Today's Field Work
              </ThemedText>
              <View style={styles.workGrid}>
                {workTypes.map((work) => (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={work.label.replace('\n', ' ')}
                    accessibilityState={{ checked: selectedWork === work.label }}
                    key={work.label}
                    onPress={() => setSelectedWork(work.label)}
                    style={[styles.workCard, selectedWork === work.label && styles.workCardSelected]}>
                    <MaterialCommunityIcons name={work.icon} size={16} color="#159467" />
                    <ThemedText style={styles.workText}>{work.label}</ThemedText>
                    <View style={[styles.workCheckbox, selectedWork === work.label && styles.workCheckboxSelected]}>
                      {selectedWork === work.label && <MaterialCommunityIcons name="check" size={10} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                ))}
              </View>

              <View style={styles.inlineFields}>
                <View style={styles.inlineField}>
                  <ThemedText type="smallBold" style={styles.fieldLabel}>
                    <MaterialCommunityIcons name="account-group-outline" size={12} color="#14774D" /> Workers
                  </ThemedText>
                  <TextInput accessibilityLabel="Workers" keyboardType="number-pad" onChangeText={setWorkers} placeholder="Number of workers" style={styles.inlineInput} value={workers} />
                </View>
                <View style={styles.inlineField}>
                  <ThemedText type="smallBold" style={styles.fieldLabel}>
                    <MaterialCommunityIcons name="clock-outline" size={12} color="#14774D" /> Working Hours
                  </ThemedText>
                  <TextInput accessibilityLabel="Working Hours" keyboardType="decimal-pad" onChangeText={setHours} placeholder="Hours" style={styles.inlineInput} value={hours} />
                </View>
              </View>

              <DiaryField
                icon="comment-outline"
                label="Remarks"
                placeholder="Add any additional notes..."
                value={remarks}
                onChangeText={setRemarks}
              />
            </ScrollView>

            {dataError ? (
              <View style={styles.errorGroup}>
                <ThemedText accessibilityRole="alert" style={styles.errorText}>{dataError}</ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (selectedFarmer) void chooseFarmer(selectedFarmer);
                    else void loadFarmers();
                  }}>
                  <ThemedText style={styles.retryText}>Retry</ThemedText>
                </Pressable>
              </View>
            ) : null}
            {saveError ? <ThemedText accessibilityRole="alert" style={styles.errorText}>{saveError}</ThemedText> : null}
            <Pressable
              accessibilityLabel="Save Field Diary"
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void saveDiary()}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, saving && styles.disabledButton]}>
              <MaterialCommunityIcons name={saving ? 'timer-sand' : 'content-save-outline'} size={17} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.saveText}>{saving ? 'Saving...' : 'Save Field Diary'}</ThemedText>
            </Pressable>

            <View style={styles.bottomNavigation}>
              <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
              <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
              <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
              <BottomTab icon="clipboard-text-outline" label="Diary" active onPress={() => router.push('./field-officer-diary-history')} />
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
                {picker === 'farmer' ? 'Select Farmer' : 'Select Tea Land'}
              </ThemedText>
              <Pressable
                accessibilityLabel="Close selection"
                accessibilityRole="button"
                onPress={() => setPicker(null)}
                style={styles.modalClose}>
                <MaterialCommunityIcons name="close" size={20} color="#536372" />
              </Pressable>
            </View>
            {picker === 'farmer' && (
              <View style={styles.searchField}>
                <MaterialCommunityIcons name="magnify" size={15} color="#8FAAB3" />
                <TextInput
                  accessibilityLabel="Search farmers"
                  onChangeText={setPickerSearch}
                  placeholder="Search farmer or district"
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
                    {picker === 'land' ? 'No tea lands registered for this farmer.' : 'No farmers found.'}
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
  headerTitle: { flex: 1, color: '#1C3444', fontSize: 14, lineHeight: 19, marginLeft: 3 },
  headerBrand: { color: '#5AA486', fontSize: 7, lineHeight: 10 },
  fieldGroup: { marginHorizontal: 14, marginTop: 5 },
  fieldLabel: { color: '#234A3B', fontSize: 8, lineHeight: 12, marginBottom: 4 },
  field: { height: 31, borderRadius: 8, borderWidth: 1, borderColor: '#B8EED0', backgroundColor: 'rgba(255,255,255,0.94)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  fieldDisabled: { opacity: 0.6 },
  fieldInput: { flex: 1, color: '#324D52', fontSize: 9, lineHeight: 13, paddingVertical: 0 },
  pickerText: { flex: 1, color: '#324D52', fontSize: 9, lineHeight: 13, marginRight: 8 },
  placeholderText: { color: '#98AAB2' },
  selectionDetails: { color: '#61786F', fontSize: 7, lineHeight: 10, marginHorizontal: 16, marginTop: 3 },
  sectionTitle: { color: '#234A3B', fontSize: 8, lineHeight: 12, marginHorizontal: 14, marginTop: 9, marginBottom: 5 },
  workGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7, marginHorizontal: 14 },
  workCard: { width: '48.5%', minHeight: 37, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.95)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  workCardSelected: { borderWidth: 1, borderColor: '#00A66F', backgroundColor: 'rgba(238,255,246,0.9)' },
  workText: { flex: 1, color: '#536C65', fontSize: 8, lineHeight: 10, marginLeft: 7 },
  workCheckbox: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: '#D1DDE0' },
  workCheckboxSelected: { borderColor: '#159467', backgroundColor: '#159467', alignItems: 'center', justifyContent: 'center' },
  inlineFields: { flexDirection: 'row', gap: 8, marginHorizontal: 14, marginTop: 8 },
  inlineField: { flex: 1 },
  inlineInput: { height: 30, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, color: '#324D52', fontSize: 9 },
  errorText: { color: '#B42318', fontSize: 8, lineHeight: 11, textAlign: 'center', marginHorizontal: 14, marginTop: 4 },
  errorGroup: { alignItems: 'center' },
  retryText: { color: '#087A4A', fontSize: 8, fontWeight: '700', marginTop: 3 },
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
