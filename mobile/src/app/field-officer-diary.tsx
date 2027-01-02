import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import {
  getCollectionFarmers,
  getFarmerTeaLands,
  type CollectionFarmer,
  type FarmerTeaLand,
} from '@/services/leaf-collection-api';
import { createFieldDiary } from '@/services/field-diary-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const workTypes: { label: string; icon: IconName }[] = [
  { label: 'Plucking', icon: 'leaf' },
  { label: 'Pruning', icon: 'content-cut' },
  { label: 'Fertilizer\nApplication', icon: 'beaker-outline' },
  { label: 'Chemical\nApplication', icon: 'flask-outline' },
  { label: 'Weed Control', icon: 'sprout-outline' },
  { label: 'Soil / Water\nManagement', icon: 'water-outline' },
  { label: 'Other', icon: 'dots-horizontal' },
];

const visitTypes: { label: string; icon: IconName }[] = [
  { label: 'Routine', icon: 'clipboard-check-outline' },
  { label: 'Plucking', icon: 'leaf' },
  { label: 'Crop Quality', icon: 'quality-high' },
  { label: 'Agrochemical', icon: 'flask-outline' },
  { label: 'Land Maintenance', icon: 'sprout-outline' },
  { label: 'Other', icon: 'dots-horizontal' },
];

function DiaryField({
  label,
  placeholder,
  value,
  icon,
  onChangeText,
  trailing,
  multiline = false,
}: {
  label: string;
  placeholder: string;
  value: string;
  icon: IconName;
  onChangeText?: (value: string) => void;
  trailing?: IconName;
  multiline?: boolean;
}) {
  return (
    <View style={styles.fieldGroup}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>
        <MaterialCommunityIcons name={icon} size={12} color="#14774D" /> {label}
      </ThemedText>
      <View style={[styles.field, multiline && styles.multilineField]}>
        <TextInput
          accessibilityLabel={label}
          multiline={multiline}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#98AAB2"
          style={[styles.fieldInput, multiline && styles.multilineInput]}
          value={value}
        />
        {trailing && <MaterialCommunityIcons name={trailing} size={16} color="#23845C" />}
      </View>
    </View>
  );
}

function QuantityStepper({
  label,
  value,
  onChange,
  step,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: number;
  keyboardType: 'number-pad' | 'decimal-pad';
}) {
  const adjust = (direction: -1 | 1) => {
    const current = Number(value) || 0;
    const next = Math.max(0, current + direction * step);
    onChange(next === 0 ? '' : String(Number(next.toFixed(2))));
  };

  return (
    <View style={styles.stepperGroup}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>{label}</ThemedText>
      <View style={styles.stepper}>
        <Pressable accessibilityLabel={`Decrease ${label.toLowerCase()}`} accessibilityRole="button" onPress={() => adjust(-1)} style={styles.stepperButton}>
          <MaterialCommunityIcons name="minus" size={18} color="#176A3C" />
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          keyboardType={keyboardType}
          onChangeText={onChange}
          placeholder="0"
          placeholderTextColor="#71877A"
          style={styles.stepperValue}
          value={value}
        />
        <Pressable accessibilityLabel={`Increase ${label.toLowerCase()}`} accessibilityRole="button" onPress={() => adjust(1)} style={styles.stepperButton}>
          <MaterialCommunityIcons name="plus" size={18} color="#176A3C" />
        </Pressable>
      </View>
    </View>
  );
}

function colomboToday() {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

function formatDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { day: '2-digit', month: 'long', year: 'numeric' });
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
  const [step, setStep] = useState(0);
  const [date, setDate] = useState(colomboToday());
  const [farmers, setFarmers] = useState<CollectionFarmer[]>([]);
  const [lands, setLands] = useState<FarmerTeaLand[]>([]);
  const [selectedFarmer, setSelectedFarmer] = useState<CollectionFarmer | null>(null);
  const [selectedLand, setSelectedLand] = useState<FarmerTeaLand | null>(null);
  const [hours, setHours] = useState('');
  const [workers, setWorkers] = useState('');
  const [remarks, setRemarks] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [selectedVisitType, setSelectedVisitType] = useState('');
  const [selectedWork, setSelectedWork] = useState('Plucking');
  const [farmerSearch, setFarmerSearch] = useState('');
  const [loadingFarmers, setLoadingFarmers] = useState(true);
  const [loadingLands, setLoadingLands] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState('');
  const [saveError, setSaveError] = useState('');

  const fetchFarmers = useCallback(() => getCollectionFarmers(), []);

  useEffect(() => {
    let active = true;
    fetchFarmers()
      .then((farmerRecords) => {
        if (active) {
          setFarmers(farmerRecords);
          setDataError('');
        }
      })
      .catch((error: unknown) => {
        if (active) setDataError(error instanceof Error ? error.message : 'Unable to load farmers.');
      })
      .finally(() => {
        if (active) setLoadingFarmers(false);
      });
    return () => {
      active = false;
    };
  }, [fetchFarmers]);

  const loadFarmers = useCallback(async () => {
    try {
      const farmerRecords = await fetchFarmers();
      setFarmers(farmerRecords);
      setDataError('');
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to load farmers.');
    } finally {
      setLoadingFarmers(false);
    }
  }, [fetchFarmers]);

  const chooseFarmer = async (farmerRecord: CollectionFarmer) => {
    setSelectedFarmer(farmerRecord);
    setSelectedLand(null);
    setLands([]);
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

  const filteredFarmers = farmers.filter((farmerRecord) =>
    `${farmerRecord.fullName} ${farmerRecord.mobile ?? ''} ${farmerRecord.district ?? ''}`
      .toLowerCase()
      .includes(farmerSearch.trim().toLowerCase()),
  );
  const stepTitles = ['Select Farmer', 'Select Tea Land', 'Select Activities', 'Confirm Details'];

  const continueToNext = () => {
    setSaveError('');
    if (step === 0) {
      if (!selectedFarmer) {
        setSaveError('Select a farmer to continue.');
        return;
      }
      if (loadingLands) {
        setSaveError('Wait for the farmer’s tea lands to finish loading.');
        return;
      }
    } else if (step === 1 && !selectedLand) {
      setSaveError('Select a tea land to continue.');
      return;
    } else if (step === 2) {
      const workerCount = Number(workers);
      const workingHours = Number(hours);
      if (!selectedVisitType) {
        setSaveError('Select a visit type to continue.');
        return;
      }
      if (followUpDate.trim() && !isValidIsoDate(followUpDate.trim())) {
        setSaveError('Enter the follow-up date in YYYY-MM-DD format.');
        return;
      }
      if (!isValidIsoDate(date.trim()) || !Number.isInteger(workerCount) || workerCount <= 0
        || !Number.isFinite(workingHours) || workingHours <= 0 || workingHours > 24) {
        setSaveError('Enter a valid date, worker count, and working hours (up to 24).');
        return;
      }
    }
    setStep((current) => Math.min(current + 1, 3));
  };

  const saveDiary = async () => {
    setSaveError('');
    const workerCount = Number(workers);
    const workingHours = Number(hours);
    if (!selectedFarmer || !selectedLand) {
      setSaveError('Select a farmer and one of that farmer’s tea lands.');
      return;
    }
    if (!selectedVisitType) {
      setSaveError('Select a visit type.');
      return;
    }
    if (followUpDate.trim() && !isValidIsoDate(followUpDate.trim())) {
      setSaveError('Enter the follow-up date in YYYY-MM-DD format.');
      return;
    }
    if (!isValidIsoDate(date.trim()) || !Number.isInteger(workerCount) || workerCount <= 0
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
        visitType: selectedVisitType,
        workers: workerCount,
        workingHours,
        remarks: remarks.trim(),
        advice: advice.trim(),
        followUpDate: followUpDate.trim() || undefined,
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
                <BrandHeaderLogo />
              </View>

              <View style={styles.stepIntro}>
                <ThemedText style={styles.stepEyebrow}>STEP {step + 1} OF 4</ThemedText>
                <ThemedText type="smallBold" style={styles.stepTitle}>{stepTitles[step]}</ThemedText>
                <ThemedText style={styles.stepSubtitle}>
                  {step === 0 ? 'Choose the farmer for this field visit.' :
                    step === 1 ? 'Choose the tea land where work was completed.' :
                      step === 2 ? 'Record the work and the team details.' :
                        'Check the diary details before saving.'}
                </ThemedText>
              </View>

              {step === 0 && (
                <>
                  <View style={styles.dateNotice}>
                    <MaterialCommunityIcons name="calendar-check-outline" size={19} color="#087A4A" />
                    <View>
                      <ThemedText style={styles.dateNoticeLabel}>FIELD DIARY DATE</ThemedText>
                      <ThemedText style={styles.dateNoticeValue}>{formatDate(date)}</ThemedText>
                    </View>
                  </View>
                  <View style={styles.sectionHeading}>
                    <ThemedText type="smallBold" style={styles.sectionTitle}>Select Farmer</ThemedText>
                    <ThemedText style={styles.resultCount}>{farmers.length} farmers</ThemedText>
                  </View>
                  <View style={styles.searchField}>
                    <MaterialCommunityIcons name="magnify" size={19} color="#748A7E" />
                    <TextInput
                      accessibilityLabel="Search farmer name or phone"
                      onChangeText={setFarmerSearch}
                      placeholder="Search farmer name or phone"
                      placeholderTextColor="#71877A"
                      style={styles.searchInput}
                      value={farmerSearch}
                    />
                  </View>
                  {loadingFarmers ? (
                    <ActivityIndicator color="#087A4A" style={styles.listStatus} />
                  ) : filteredFarmers.length ? filteredFarmers.map((farmerRecord) => {
                    const isSelected = selectedFarmer?.id === farmerRecord.id;
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isSelected, disabled: loadingLands }}
                        disabled={loadingLands}
                        key={farmerRecord.id}
                        onPress={() => void chooseFarmer(farmerRecord)}
                        style={[styles.farmerCard, isSelected && styles.choiceSelected, loadingLands && styles.farmerCardDisabled]}>
                        <View style={styles.farmerAvatar}>
                          <MaterialCommunityIcons name="account-outline" size={22} color="#087A4A" />
                        </View>
                        <View style={styles.choiceDetails}>
                          <ThemedText type="smallBold" style={styles.choiceTitle}>{farmerRecord.fullName}</ThemedText>
                          <ThemedText style={styles.choiceSubtitle}>
                            {[farmerRecord.mobile, farmerRecord.district].filter(Boolean).join(' · ') || 'Registered farmer'}
                          </ThemedText>
                        </View>
                        <MaterialCommunityIcons
                          name={isSelected ? 'check-circle' : 'chevron-right'}
                          size={21}
                          color={isSelected ? '#087A4A' : '#82958C'}
                        />
                      </Pressable>
                    );
                  }) : (
                    <ThemedText style={styles.emptyMessage}>
                      {farmers.length ? 'No farmers match your search.' : 'No farmers are available.'}
                    </ThemedText>
                  )}
                  {loadingLands && selectedFarmer ? (
                    <View style={styles.loadingSelection}>
                      <ActivityIndicator color="#087A4A" size="small" />
                      <ThemedText style={styles.choiceSubtitle}>
                        Loading {selectedFarmer.fullName}&apos;s tea lands...
                      </ThemedText>
                    </View>
                  ) : null}
                </>
              )}

              {step === 1 && (
                <>
                  {selectedFarmer && (
                    <View style={styles.contextCard}>
                      <MaterialCommunityIcons name="account-check-outline" size={21} color="#087A4A" />
                      <View style={styles.choiceDetails}>
                        <ThemedText style={styles.contextLabel}>SELECTED FARMER</ThemedText>
                        <ThemedText type="smallBold" style={styles.contextValue}>{selectedFarmer.fullName}</ThemedText>
                      </View>
                    </View>
                  )}
                  <View style={styles.sectionHeading}>
                    <ThemedText type="smallBold" style={styles.sectionTitle}>Select Tea Land</ThemedText>
                    <ThemedText style={styles.resultCount}>{lands.length} lands</ThemedText>
                  </View>
                  {loadingLands ? (
                    <ActivityIndicator color="#087A4A" style={styles.listStatus} />
                  ) : lands.length ? lands.map((landRecord) => {
                    const isSelected = selectedLand?.id === landRecord.id;
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isSelected }}
                        key={landRecord.id}
                        onPress={() => setSelectedLand(landRecord)}
                        style={[styles.landCard, isSelected && styles.choiceSelected]}>
                        <View style={styles.landIcon}>
                          <MaterialCommunityIcons name="sprout-outline" size={22} color="#087A4A" />
                        </View>
                        <View style={styles.choiceDetails}>
                          <ThemedText type="smallBold" style={styles.choiceTitle}>{landRecord.landName}</ThemedText>
                          <ThemedText style={styles.choiceSubtitle}>{landRecord.area} ha · {landRecord.district}</ThemedText>
                          <ThemedText style={styles.choiceMeta} numberOfLines={1}>
                            {landRecord.address}{landRecord.teaVariety ? ` · ${landRecord.teaVariety}` : ''}
                          </ThemedText>
                        </View>
                        <MaterialCommunityIcons
                          name={isSelected ? 'check-circle' : 'chevron-right'}
                          size={21}
                          color={isSelected ? '#087A4A' : '#82958C'}
                        />
                      </Pressable>
                    );
                  }) : (
                    <ThemedText style={styles.emptyMessage}>No tea lands are registered for this farmer.</ThemedText>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <View style={styles.contextCard}>
                    <MaterialCommunityIcons name="map-marker-radius-outline" size={21} color="#087A4A" />
                    <View style={styles.choiceDetails}>
                      <ThemedText type="smallBold" style={styles.contextValue}>{selectedFarmer?.fullName}</ThemedText>
                      <ThemedText style={styles.contextLabel}>{selectedLand?.landName}</ThemedText>
                    </View>
                  </View>
                  <DiaryField
                    icon="calendar-outline"
                    label="Date (YYYY-MM-DD)"
                    placeholder="YYYY-MM-DD"
                    trailing="calendar-outline"
                    value={date}
                    onChangeText={setDate}
                  />
                  <ThemedText type="smallBold" style={styles.sectionTitle}>Today&apos;s Field Work</ThemedText>
                  <View style={styles.workGrid}>
                    {workTypes.map((work) => (
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityLabel={work.label.replace('\n', ' ')}
                        accessibilityState={{ checked: selectedWork === work.label }}
                        key={work.label}
                        onPress={() => setSelectedWork(work.label)}
                        style={[styles.workCard, selectedWork === work.label && styles.workCardSelected]}>
                        <MaterialCommunityIcons name={work.icon} size={19} color="#087A4A" />
                        <ThemedText style={styles.workText}>{work.label.replace('\n', ' ')}</ThemedText>
                        <View style={[styles.workCheckbox, selectedWork === work.label && styles.workCheckboxSelected]}>
                          {selectedWork === work.label && <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />}
                        </View>
                      </Pressable>
                    ))}
                  </View>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>Visit Type</ThemedText>
                  <View style={styles.workGrid}>
                    {visitTypes.map((visitType) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityLabel={visitType.label}
                      accessibilityState={{ checked: selectedVisitType === visitType.label }}
                      key={visitType.label}
                      onPress={() => setSelectedVisitType(visitType.label)}
                      style={[styles.workCard, selectedVisitType === visitType.label && styles.workCardSelected]}>
                      <MaterialCommunityIcons name={visitType.icon} size={19} color="#087A4A" />
                      <ThemedText style={styles.workText}>{visitType.label}</ThemedText>
                      <View style={[styles.workCheckbox, selectedVisitType === visitType.label && styles.workCheckboxSelected]}>
                        {selectedVisitType === visitType.label && <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />}
                      </View>
                    </Pressable>
                    ))}
                  </View>
                  <View style={styles.stepperRow}>
                    <QuantityStepper label="Workers" keyboardType="number-pad" onChange={setWorkers} step={1} value={workers} />
                    <QuantityStepper label="Working Hours" keyboardType="decimal-pad" onChange={setHours} step={0.5} value={hours} />
                  </View>
                  <DiaryField
                    icon="lightbulb-on-outline"
                    label="Advice (optional)"
                    placeholder="Add advice for the farmer..."
                    value={advice}
                    onChangeText={setAdvice}
                    multiline
                  />
                  <DiaryField
                    icon="calendar-arrow-right"
                    label="Follow-up Date (optional, YYYY-MM-DD)"
                    placeholder="YYYY-MM-DD"
                    value={followUpDate}
                    onChangeText={setFollowUpDate}
                  />
                  <DiaryField
                    icon="comment-outline"
                    label="Remarks (optional)"
                    placeholder="Add any additional notes..."
                    value={remarks}
                    onChangeText={setRemarks}
                  />
                </>
              )}

              {step === 3 && (
                <>
                  <View style={styles.reviewCard}>
                    <ThemedText type="smallBold" style={styles.reviewHeading}>Diary Summary</ThemedText>
                    {[
                      ['Farmer', selectedFarmer?.fullName ?? ''],
                      ['Tea land', selectedLand?.landName ?? ''],
                      ['Date', formatDate(date)],
                      ['Activity', selectedWork.replace('\n', ' ')],
                      ['Visit type', selectedVisitType],
                      ['Workers', workers],
                      ['Working hours', hours],
                      ...(advice.trim() ? [['Advice', advice.trim()]] : []),
                      ...(followUpDate.trim() ? [['Follow-up date', formatDate(followUpDate.trim())]] : []),
                    ].map(([label, value]) => (
                      <View key={label} style={styles.reviewRow}>
                        <ThemedText style={styles.reviewLabel}>{label}</ThemedText>
                        <ThemedText style={styles.reviewValue}>{value}</ThemedText>
                      </View>
                    ))}
                    {remarks.trim() ? (
                      <View style={styles.reviewRemarks}>
                        <ThemedText style={styles.reviewLabel}>Remarks</ThemedText>
                        <ThemedText style={styles.reviewValue}>{remarks.trim()}</ThemedText>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.confirmNotice}>
                    <MaterialCommunityIcons name="check-circle-outline" size={20} color="#087A4A" />
                    <ThemedText style={styles.confirmText}>Confirm these details to save the field diary.</ThemedText>
                  </View>
                </>
              )}
            </ScrollView>

            {dataError ? (
              <View style={styles.errorGroup}>
                <ThemedText accessibilityRole="alert" style={styles.errorText}>{dataError}</ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (selectedFarmer) void chooseFarmer(selectedFarmer);
                    else {
                      setLoadingFarmers(true);
                      setDataError('');
                      void loadFarmers();
                    }
                  }}>
                  <ThemedText style={styles.retryText}>Retry</ThemedText>
                </Pressable>
              </View>
            ) : null}
            {saveError ? <ThemedText accessibilityRole="alert" style={styles.errorText}>{saveError}</ThemedText> : null}
            <View style={styles.actionRow}>
              {step > 0 && (
                <Pressable
                  accessibilityLabel="Previous step"
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => {
                    setSaveError('');
                    setStep((current) => Math.max(current - 1, 0));
                  }}
                  style={({ pressed }) => [styles.backStepButton, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="arrow-left" size={18} color="#087A4A" />
                  <ThemedText type="smallBold" style={styles.backStepText}>Back</ThemedText>
                </Pressable>
              )}
              {step < 3 ? (
                <Pressable
                  accessibilityLabel={step === 2 ? 'Review field diary' : 'Continue'}
                  accessibilityRole="button"
                  onPress={continueToNext}
                  style={({ pressed }) => [styles.nextButton, step === 0 && styles.nextButtonFull, pressed && styles.pressed]}>
                  <ThemedText type="smallBold" style={styles.saveText}>{step === 2 ? 'Review Diary' : 'Continue'}</ThemedText>
                  <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
                </Pressable>
              ) : (
                <Pressable
                  accessibilityLabel="Confirm and save field diary"
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void saveDiary()}
                  style={({ pressed }) => [styles.nextButton, pressed && styles.pressed, saving && styles.disabledButton]}>
                  <MaterialCommunityIcons name={saving ? 'timer-sand' : 'content-save-outline'} size={18} color="#FFFFFF" />
                  <ThemedText type="smallBold" style={styles.saveText}>{saving ? 'Saving...' : 'Confirm & Save'}</ThemedText>
                </Pressable>
              )}
            </View>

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
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  keyboard: { flex: 1 },
  page: { flex: 1 },
  content: { paddingBottom: 14 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: 'rgba(250,255,251,0.74)' },
  backButton: { width: 38, height: 38, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1C3444', fontSize: 18, lineHeight: 24, marginLeft: 5 },
  headerBrand: { color: '#428362', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  stepIntro: { marginHorizontal: 16, marginTop: 17, marginBottom: 13 },
  stepEyebrow: { color: '#087A4A', fontSize: 11, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8 },
  stepTitle: { color: '#1B3B30', fontSize: 22, lineHeight: 29, marginTop: 2 },
  stepSubtitle: { color: '#425F54', fontSize: 14, lineHeight: 20, marginTop: 3 },
  dateNotice: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 14, marginBottom: 12, padding: 12, borderRadius: 12, backgroundColor: 'rgba(245,255,248,0.86)' },
  dateNoticeLabel: { color: '#61766B', fontSize: 10, lineHeight: 14, fontWeight: '700' },
  dateNoticeValue: { color: '#173F2D', fontSize: 16, lineHeight: 22, fontWeight: '700', marginTop: 2 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 14, marginTop: 5, marginBottom: 7 },
  sectionTitle: { color: '#234A3B', fontSize: 16, lineHeight: 22, marginHorizontal: 14, marginTop: 14, marginBottom: 8 },
  resultCount: { color: '#566D62', fontSize: 12, lineHeight: 17 },
  searchField: { height: 46, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(184,238,208,0.95)', backgroundColor: 'rgba(255,255,255,0.92)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginHorizontal: 14, marginBottom: 10 },
  searchInput: { flex: 1, color: '#263F36', fontSize: 14, paddingVertical: 0, marginLeft: 8 },
  listStatus: { paddingVertical: 28 },
  farmerCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginBottom: 9, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(231,242,235,0.9)' },
  farmerCardDisabled: { opacity: 0.65 },
  loadingSelection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingVertical: 11 },
  choiceSelected: { borderColor: '#188456', backgroundColor: 'rgba(237,255,245,0.93)' },
  farmerAvatar: { width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(215,244,227,0.9)', marginRight: 11 },
  choiceDetails: { flex: 1 },
  choiceTitle: { color: '#203D32', fontSize: 15, lineHeight: 21 },
  choiceSubtitle: { color: '#425D52', fontSize: 13, lineHeight: 18, marginTop: 3 },
  choiceMeta: { color: '#60766B', fontSize: 12, lineHeight: 17, marginTop: 2 },
  contextCard: { minHeight: 61, flexDirection: 'row', alignItems: 'center', gap: 11, marginHorizontal: 14, marginTop: 3, marginBottom: 12, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 11, backgroundColor: 'rgba(245,255,248,0.88)' },
  contextLabel: { color: '#5F756A', fontSize: 11, lineHeight: 16, marginTop: 2 },
  contextValue: { color: '#203D32', fontSize: 15, lineHeight: 21 },
  landCard: { minHeight: 88, flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(231,242,235,0.9)' },
  landIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(215,244,227,0.9)', marginRight: 11 },
  emptyMessage: { color: '#435F53', fontSize: 14, lineHeight: 20, textAlign: 'center', marginHorizontal: 22, marginVertical: 24 },
  fieldGroup: { marginHorizontal: 14, marginTop: 9 },
  fieldLabel: { color: '#234A3B', fontSize: 13, lineHeight: 18, marginBottom: 6 },
  field: { minHeight: 44, borderRadius: 9, borderWidth: 1, borderColor: '#B8EED0', backgroundColor: 'rgba(255,255,255,0.94)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11 },
  multilineField: { minHeight: 82, alignItems: 'flex-start' },
  fieldInput: { flex: 1, color: '#263F36', fontSize: 14, lineHeight: 20, paddingVertical: 8 },
  multilineInput: { minHeight: 72, textAlignVertical: 'top' },
  workGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 9, marginHorizontal: 14 },
  workCard: { width: '48.5%', minHeight: 55, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.92)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: 'rgba(231,242,235,0.9)' },
  workCardSelected: { borderColor: '#00A66F', backgroundColor: 'rgba(238,255,246,0.94)' },
  workText: { flex: 1, color: '#355348', fontSize: 13, lineHeight: 17, marginLeft: 8 },
  workCheckbox: { width: 17, height: 17, borderRadius: 5, borderWidth: 1, borderColor: '#A8BBB0' },
  workCheckboxSelected: { borderColor: '#159467', backgroundColor: '#159467', alignItems: 'center', justifyContent: 'center' },
  stepperRow: { flexDirection: 'row', gap: 10, marginHorizontal: 14, marginTop: 11 },
  stepperGroup: { flex: 1 },
  stepper: { minHeight: 45, borderRadius: 9, borderWidth: 1, borderColor: '#B8EED0', backgroundColor: 'rgba(255,255,255,0.94)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepperButton: { width: 39, height: 43, alignItems: 'center', justifyContent: 'center' },
  stepperValue: { flex: 1, color: '#263F36', fontSize: 15, textAlign: 'center', paddingVertical: 6 },
  reviewCard: { marginHorizontal: 14, padding: 15, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: 'rgba(231,242,235,0.9)' },
  reviewHeading: { color: '#1B4E32', fontSize: 17, lineHeight: 23, marginBottom: 9 },
  reviewRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(221,234,226,0.9)' },
  reviewLabel: { color: '#526B5F', fontSize: 13, lineHeight: 18, flex: 1 },
  reviewValue: { color: '#1D382B', fontSize: 14, lineHeight: 19, fontWeight: '600', flex: 1.3, textAlign: 'right' },
  reviewRemarks: { paddingTop: 10 },
  confirmNotice: { flexDirection: 'row', alignItems: 'center', gap: 9, marginHorizontal: 16, marginTop: 14 },
  confirmText: { flex: 1, color: '#37584A', fontSize: 13, lineHeight: 18 },
  errorText: { color: '#A32620', fontSize: 13, lineHeight: 18, textAlign: 'center', marginHorizontal: 14, marginTop: 5 },
  errorGroup: { alignItems: 'center' },
  retryText: { color: '#087A4A', fontSize: 13, fontWeight: '700', marginTop: 4 },
  actionRow: { flexDirection: 'row', gap: 9, marginHorizontal: 14, marginTop: 8, marginBottom: 9 },
  backStepButton: { minWidth: 90, height: 48, borderRadius: 10, borderWidth: 1, borderColor: '#78B896', backgroundColor: 'rgba(255,255,255,0.92)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  backStepText: { color: '#087A4A', fontSize: 14 },
  nextButton: { flex: 1, height: 48, borderRadius: 10, backgroundColor: '#056D31', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  nextButtonFull: { flex: 1 },
  saveText: { color: '#FFFFFF', fontSize: 15, lineHeight: 20 },
  disabledButton: { opacity: 0.65 },
  pressed: { opacity: 0.82 },
  bottomNavigation: { height: 60, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#667A70', fontSize: 10, lineHeight: 14 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
});
