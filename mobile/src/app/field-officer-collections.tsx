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
  getLeafCollectors,
  saveLeafCollection,
  type CollectionFarmer,
  type FarmerTeaLand,
  type LeafCollector,
} from '@/services/leaf-collection-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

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
          placeholderTextColor="#637A6D"
          style={styles.fieldInput}
          value={value}
        />
        {!noTrailing && <MaterialCommunityIcons name={trailing} size={16} color="#23845C" />}
      </View>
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

function formatCollectionDate(date: string) {
  const parsedDate = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function ProgressSteps({ activeStep }: { activeStep: number }) {
  const steps = ['Farmer', 'Land', 'Details', 'Review'];

  return (
    <View style={styles.progressRow}>
      {steps.map((label, index) => (
        <View key={label} style={styles.progressItem}>
          <View style={[styles.progressCircle, index <= activeStep && styles.progressCircleActive]}>
            {index < activeStep ? (
              <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
            ) : (
              <ThemedText style={[styles.progressNumber, index <= activeStep && styles.progressNumberActive]}>
                {index + 1}
              </ThemedText>
            )}
          </View>
          <ThemedText style={[styles.progressLabel, index <= activeStep && styles.progressLabelActive]}>
            {label}
          </ThemedText>
          {index < steps.length - 1 ? <View style={[styles.progressLine, index < activeStep && styles.progressLineActive]} /> : null}
        </View>
      ))}
    </View>
  );
}

function SummaryRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <MaterialCommunityIcons name={icon} size={15} color="#23784A" />
      <ThemedText style={styles.summaryLabel}>{label}</ThemedText>
      <ThemedText numberOfLines={1} style={styles.summaryValue}>{value}</ThemedText>
    </View>
  );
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
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [farmers, setFarmers] = useState<CollectionFarmer[]>([]);
  const [lands, setLands] = useState<FarmerTeaLand[]>([]);
  const [collectors, setCollectors] = useState<LeafCollector[]>([]);
  const [vehicleOptions, setVehicleOptions] = useState<string[]>([]);
  const [selectedFarmer, setSelectedFarmer] = useState<CollectionFarmer | null>(null);
  const [selectedLand, setSelectedLand] = useState<FarmerTeaLand | null>(null);
  const [selectedCollector, setSelectedCollector] = useState<LeafCollector | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [date, setDate] = useState(initialDateTime.date);
  const [time, setTime] = useState(initialDateTime.time);
  const [weight, setWeight] = useState('');
  const [remarks, setRemarks] = useState('');
  const [quality, setQuality] = useState<'Good' | 'Average' | 'Poor'>('Good');
  const [farmerSearch, setFarmerSearch] = useState('');
  const [loadingFarmers, setLoadingFarmers] = useState(true);
  const [loadingLands, setLoadingLands] = useState(false);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState('');
  const [saveError, setSaveError] = useState('');

  const fetchFarmers = useCallback(() => getCollectionFarmers(), []);

  useEffect(() => {
    let active = true;
    fetchFarmers()
      .then((loadedFarmers) => {
        if (active) setFarmers(loadedFarmers);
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

  const retryFarmers = async () => {
    setLoadingFarmers(true);
    setDataError('');
    try {
      setFarmers(await fetchFarmers());
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to load farmers.');
    } finally {
      setLoadingFarmers(false);
    }
  };

  const filteredFarmers = farmers.filter((farmerRecord) =>
    `${farmerRecord.fullName} ${farmerRecord.id} ${farmerRecord.mobile ?? ''} ${farmerRecord.district ?? ''}`
      .toLowerCase()
      .includes(farmerSearch.trim().toLowerCase()),
  );

  const chooseFarmer = async (farmerRecord: CollectionFarmer) => {
    setSelectedFarmer(farmerRecord);
    setSelectedLand(null);
    setLands([]);
    setSelectedCollector(null);
    setSelectedVehicle('');
    setCollectors([]);
    setVehicleOptions([]);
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

  const continueToDetails = async () => {
    setDataError('');
    setSaveError('');
    if (!selectedFarmer || !selectedLand) {
      setSaveError('Select a farmer and one of their tea lands to continue.');
      return;
    }

    setLoadingVehicles(true);
    try {
      const availableCollectors = await getLeafCollectors();
      const availableVehicles = Array.from(new Set(
        availableCollectors.map((collector) => collector.vehicleNumber.trim().toUpperCase()).filter(Boolean),
      ));
      if (availableVehicles.length === 0) {
        setDataError('No registered collector vehicles are available.');
        return;
      }
      setCollectors(availableCollectors);
      setVehicleOptions(availableVehicles);
      setStep(1);
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to load registered vehicles.');
    } finally {
      setLoadingVehicles(false);
    }
  };

  const continueToReview = () => {
    setDataError('');
    setSaveError('');
    if (!date.trim() || !time.trim() || !Number.isFinite(Number(weight)) || Number(weight) <= 0) {
      setSaveError('Enter a valid date, time, and green leaf weight greater than zero.');
      return;
    }
    if (!selectedVehicle) {
      setSaveError('Select a registered vehicle to continue.');
      return;
    }
    const vehicleCollectors = collectors.filter(
      (collector) => collector.vehicleNumber.trim().toUpperCase() === selectedVehicle,
    );
    if (vehicleCollectors.length === 0) {
      setDataError(`No registered collectors found for vehicle ${selectedVehicle}.`);
      return;
    }
    setCollectors(vehicleCollectors);
    setSelectedCollector(null);
    setStep(2);
  };

  const saveCollection = async () => {
    setSaveError('');
    if (!selectedFarmer || !selectedLand || !selectedCollector || !selectedVehicle) {
      setSaveError('Select a farmer, tea land, vehicle, and registered collector.');
      return;
    }
    if (selectedCollector.vehicleNumber.trim().toUpperCase() !== selectedVehicle) {
      setSaveError('Choose a collector registered to the selected vehicle.');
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
        vehicleNumber: selectedVehicle,
        collectionDate: date.trim(),
        collectionTime: time.trim(),
        weightKg: Number(weight),
        quality,
        remarks: remarks.trim(),
      });
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save the leaf collection.');
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.successOverlay} />
        <SafeAreaView style={styles.successSafeArea}>
          <View style={styles.successCard}>
            <View style={styles.successCircle}>
              <MaterialCommunityIcons name="check-bold" size={40} color="#FFFFFF" />
            </View>
            <ThemedText type="subtitle" style={styles.successTitle}>
              Collection Recorded{'\n'}Successfully!
            </ThemedText>
            <ThemedText style={styles.successMessage}>
              {weight} kg of green leaf has been recorded.
            </ThemedText>
            <View style={styles.successArt}>
              <View style={styles.successHillLeft} />
              <View style={styles.successHillRight} />
              <MaterialCommunityIcons name="sprout" size={64} color="#4E9D4A" style={styles.successSprout} />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/field-officer-dashboard')}
              style={({ pressed }) => [styles.successPrimary, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="home" size={17} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.successPrimaryText}>Back to Dashboard</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/field-officer-collection-history')}
              style={({ pressed }) => [styles.successSecondary, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="clock-outline" size={17} color="#176D40" />
              <ThemedText type="smallBold" style={styles.successSecondaryText}>View Collections</ThemedText>
            </Pressable>
          </View>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  const progressStep = step === 0 ? (selectedLand ? 1 : 0) : step === 1 ? 2 : 3;

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
          <View style={styles.page}>
              <View style={styles.header}>
                <Pressable
                  accessibilityLabel={step > 0 ? 'Previous step' : 'Go back'}
                  accessibilityRole="button"
                  onPress={() => {
                    if (step > 0) {
                      setStep((current) => current - 1);
                      setDataError('');
                      setSaveError('');
                    } else {
                      router.back();
                    }
                  }}
                  style={styles.backButton}>
                  <MaterialCommunityIcons name="arrow-left" size={21} color="#16834B" />
                </Pressable>
                <ThemedText type="smallBold" style={styles.headerTitle}>Record Leaf Collection</ThemedText>
                <BrandHeaderLogo />
              </View>

              <ScrollView
                bounces={false}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                {step === 0 && (
                  <>
                    <ProgressSteps activeStep={progressStep} />
                    <View style={styles.todayBanner}>
                      <MaterialCommunityIcons name="calendar-check-outline" size={19} color="#087A4A" />
                      <ThemedText type="smallBold" style={styles.todayText}>
                        Today · {formatCollectionDate(date)}
                      </ThemedText>
                    </View>

                    <View style={styles.sectionHeading}>
                      <ThemedText type="smallBold" style={styles.sectionTitle}>1. Select Farmer</ThemedText>
                      <ThemedText style={styles.itemCount}>{farmers.length} farmers</ThemedText>
                    </View>
                    <View style={styles.searchField}>
                      <MaterialCommunityIcons name="magnify" size={18} color="#176C45" />
                      <TextInput
                        accessibilityLabel="Search farmers"
                        onChangeText={setFarmerSearch}
                        placeholder="Search farmer..."
                        placeholderTextColor="#657A6C"
                        style={styles.searchInput}
                        value={farmerSearch}
                      />
                    </View>
                    {loadingFarmers ? (
                      <ActivityIndicator color="#087A4A" style={styles.loadingIndicator} />
                    ) : dataError && farmers.length === 0 ? (
                      <View style={styles.inlineError}>
                        <ThemedText accessibilityRole="alert" style={styles.errorText}>{dataError}</ThemedText>
                        <Pressable accessibilityRole="button" onPress={() => void retryFarmers()}>
                          <ThemedText style={styles.retryText}>Retry</ThemedText>
                        </Pressable>
                      </View>
                    ) : filteredFarmers.length ? (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.farmerCards}>
                        {filteredFarmers.map((farmerRecord, index) => {
                          const isSelected = selectedFarmer?.id === farmerRecord.id;
                          return (
                            <Pressable
                              accessibilityRole="radio"
                              accessibilityState={{ selected: isSelected, disabled: loadingLands }}
                              disabled={loadingLands}
                              key={farmerRecord.id}
                              onPress={() => void chooseFarmer(farmerRecord)}
                              style={[styles.farmerCard, isSelected && styles.selectedCard]}>
                              <View style={[styles.farmerAvatar, index % 3 === 1 && styles.farmerAvatarAlt]}>
                                <MaterialCommunityIcons name="account" size={25} color="#176C45" />
                              </View>
                              <ThemedText numberOfLines={1} type="smallBold" style={styles.farmerName}>
                                {farmerRecord.fullName}
                              </ThemedText>
                              <ThemedText numberOfLines={1} style={styles.farmerId}>
                                {farmerRecord.id}
                              </ThemedText>
                              {isSelected ? (
                                <MaterialCommunityIcons name="check-circle" size={16} color="#087A4A" style={styles.cardCheck} />
                              ) : null}
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    ) : (
                      <ThemedText style={styles.emptyText}>
                        {farmers.length ? 'No farmers match your search.' : 'No farmers are available.'}
                      </ThemedText>
                    )}

                    <View style={styles.sectionHeading}>
                      <ThemedText type="smallBold" style={styles.sectionTitle}>2. Select Tea Land</ThemedText>
                      {selectedFarmer ? <ThemedText style={styles.itemCount}>{lands.length} lands</ThemedText> : null}
                    </View>
                    {!selectedFarmer ? (
                      <ThemedText style={styles.helpText}>Choose a farmer to see their registered tea lands.</ThemedText>
                    ) : loadingLands ? (
                      <ActivityIndicator color="#087A4A" style={styles.loadingIndicator} />
                    ) : dataError && selectedFarmer && lands.length === 0 ? (
                      <View style={styles.inlineError}>
                        <ThemedText accessibilityRole="alert" style={styles.errorText}>Could not load tea lands.</ThemedText>
                        <Pressable accessibilityRole="button" onPress={() => void chooseFarmer(selectedFarmer)}>
                          <ThemedText style={styles.retryText}>Retry</ThemedText>
                        </Pressable>
                      </View>
                    ) : lands.length ? (
                      <View style={styles.landCards}>
                        {lands.map((landRecord) => {
                          const isSelected = selectedLand?.id === landRecord.id;
                          return (
                            <Pressable
                              accessibilityRole="radio"
                              accessibilityState={{ selected: isSelected }}
                              key={landRecord.id}
                              onPress={() => {
                                setSelectedLand(landRecord);
                                setDataError('');
                                setSaveError('');
                              }}
                              style={[styles.landCard, isSelected && styles.selectedCard]}>
                              <ImageBackground
                                source={require('@/assets/images/background.png')}
                                resizeMode="cover"
                                imageStyle={styles.landImageInner}
                                style={styles.landImage}>
                                <MaterialCommunityIcons name="sprout" size={29} color="#FFFFFF" />
                              </ImageBackground>
                              <View style={styles.landCopy}>
                                <ThemedText numberOfLines={1} type="smallBold" style={styles.landName}>
                                  {landRecord.landName}
                                </ThemedText>
                                <ThemedText numberOfLines={1} style={styles.landDetails}>
                                  {landRecord.registrationNumber || landRecord.id} · {landRecord.area} ha
                                </ThemedText>
                              </View>
                              {isSelected ? <MaterialCommunityIcons name="check-circle" size={19} color="#087A4A" /> : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : (
                      <ThemedText style={styles.emptyText}>No tea lands are registered for this farmer.</ThemedText>
                    )}
                  </>
                )}

                {step === 1 && (
                  <>
                    <ProgressSteps activeStep={progressStep} />
                    <ThemedText type="smallBold" style={styles.pageTitle}>3. Enter Collection Details</ThemedText>
                    <View style={styles.dateTimeRow}>
                      <View style={styles.dateField}>
                        <CollectionField
                          autoCapitalize="none"
                          icon="calendar-outline"
                          label="Collection Date"
                          placeholder="YYYY-MM-DD"
                          value={date}
                          onChangeText={setDate}
                          trailing="calendar-outline"
                        />
                      </View>
                      <View style={styles.timeInputField}>
                        <CollectionField
                          autoCapitalize="none"
                          icon="clock-outline"
                          label="Time"
                          placeholder="HH:mm"
                          value={time}
                          onChangeText={setTime}
                          trailing="clock-outline"
                        />
                      </View>
                    </View>

                    <View style={styles.weightGroup}>
                      <ThemedText type="smallBold" style={styles.fieldLabel}>
                        <MaterialCommunityIcons name="weight-gram" size={17} color="#14774D" /> Green Leaf Weight
                      </ThemedText>
                      <View style={styles.weightField}>
                        <TextInput
                          accessibilityLabel="Green Leaf Weight in kilograms"
                          keyboardType="decimal-pad"
                          onChangeText={setWeight}
                          placeholder="Enter weight"
                          placeholderTextColor="#637A6D"
                          style={styles.weightInput}
                          value={weight}
                        />
                        <ThemedText style={styles.unit}>kg</ThemedText>
                      </View>
                      <View style={styles.weightPresets}>
                        {[100, 150, 200, 250].map((amount) => (
                          <Pressable
                            accessibilityRole="button"
                            key={amount}
                            onPress={() => setWeight(String(amount))}
                            style={[styles.weightPreset, Number(weight) === amount && styles.weightPresetSelected]}>
                            <ThemedText style={[styles.weightPresetText, Number(weight) === amount && styles.weightPresetTextSelected]}>
                              {amount} kg
                            </ThemedText>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <ThemedText type="smallBold" style={styles.fieldLabel}>
                      <MaterialCommunityIcons name="leaf" size={17} color="#14774D" /> 4. Select Quality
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
                          <MaterialCommunityIcons name={item.icon} size={20} color={item.color} />
                          <ThemedText style={styles.qualityText}>{item.label}</ThemedText>
                          {quality === item.label ? <MaterialCommunityIcons name="check-circle" size={15} color={item.color} style={styles.qualityCheck} /> : null}
                        </Pressable>
                      ))}
                    </View>

                    <ThemedText type="smallBold" style={styles.fieldLabel}>
                      <MaterialCommunityIcons name="truck-outline" size={17} color="#14774D" /> 5. Select Vehicle
                    </ThemedText>
                    {loadingVehicles ? (
                      <ActivityIndicator color="#087A4A" style={styles.loadingIndicator} />
                    ) : (
                      <View style={styles.vehicleRow}>
                        {vehicleOptions.map((vehicleNumber) => {
                          const isSelected = selectedVehicle === vehicleNumber;
                          return (
                            <Pressable
                              accessibilityRole="radio"
                              accessibilityState={{ selected: isSelected }}
                              key={vehicleNumber}
                              onPress={() => {
                                setSelectedVehicle(vehicleNumber);
                                setSelectedCollector(null);
                                setDataError('');
                                setSaveError('');
                              }}
                              style={[styles.vehicleCard, isSelected && styles.selectedCard]}>
                              <MaterialCommunityIcons
                                name="truck-outline"
                                size={20}
                                color={isSelected ? '#087A4A' : '#557366'}
                              />
                              <ThemedText style={styles.vehicleText}>{vehicleNumber}</ThemedText>
                              {isSelected ? (
                                <MaterialCommunityIcons name="check-circle" size={15} color="#087A4A" style={styles.vehicleCheck} />
                              ) : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </>
                )}

                {step === 2 && (
                  <>
                    <ProgressSteps activeStep={progressStep} />
                    <ThemedText type="smallBold" style={styles.pageTitle}>6. Select Collector</ThemedText>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectorCards}>
                      {collectors.map((collector, index) => {
                        const isSelected = selectedCollector?.id === collector.id;
                        return (
                          <Pressable
                            accessibilityRole="radio"
                            accessibilityState={{ selected: isSelected }}
                            key={collector.id}
                            onPress={() => {
                              setSelectedCollector(collector);
                              setDataError('');
                              setSaveError('');
                            }}
                            style={[styles.collectorCard, isSelected && styles.selectedCard]}>
                            <View style={[styles.collectorAvatar, index % 2 === 1 && styles.farmerAvatarAlt]}>
                              <MaterialCommunityIcons name="account" size={25} color="#176C45" />
                            </View>
                            <ThemedText numberOfLines={1} type="smallBold" style={styles.collectorName}>{collector.fullName}</ThemedText>
                            <ThemedText numberOfLines={1} style={styles.collectorId}>
                              {collector.employeeId || 'Collector'}
                            </ThemedText>
                            <ThemedText numberOfLines={1} style={styles.collectorVehicle}>
                              Vehicle · {collector.vehicleNumber}
                            </ThemedText>
                            {isSelected ? <MaterialCommunityIcons name="check-circle" size={16} color="#087A4A" style={styles.cardCheck} /> : null}
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    <View style={styles.remarksGroup}>
                      <ThemedText type="smallBold" style={styles.fieldLabel}>
                        <MaterialCommunityIcons name="comment-outline" size={16} color="#14774D" /> 7. Remarks (Optional)
                      </ThemedText>
                      <TextInput
                        accessibilityLabel="Remarks"
                        multiline
                        onChangeText={setRemarks}
                        placeholder="Any additional notes..."
                        placeholderTextColor="#637A6D"
                        style={styles.remarks}
                        value={remarks}
                      />
                    </View>

                    <View style={styles.summaryCard}>
                      <ThemedText type="smallBold" style={styles.summaryTitle}>Collection Summary</ThemedText>
                      <SummaryRow icon="account-outline" label="Farmer" value={selectedFarmer?.fullName ?? '—'} />
                      <SummaryRow icon="leaf" label="Tea Land" value={selectedLand?.landName ?? '—'} />
                      <SummaryRow icon="weight-gram" label="Weight" value={`${weight || '—'} kg`} />
                      <SummaryRow icon="leaf" label="Quality" value={quality} />
                      <SummaryRow icon="truck-outline" label="Vehicle" value={selectedVehicle || '—'} />
                      <SummaryRow icon="account-check-outline" label="Collector" value={selectedCollector?.fullName ?? 'Select a collector'} />
                      <SummaryRow icon="calendar-clock" label="Date & Time" value={`${formatCollectionDate(date)} · ${time}`} />
                    </View>
                  </>
                )}

                {dataError && !(step === 0 && (!farmers.length || (selectedFarmer && !lands.length))) ? (
                  <ThemedText accessibilityRole="alert" style={styles.errorText}>{dataError}</ThemedText>
                ) : null}
                {saveError ? <ThemedText accessibilityRole="alert" style={styles.errorText}>{saveError}</ThemedText> : null}
              </ScrollView>

            <Pressable
              accessibilityLabel={step === 2 ? 'Confirm and save collection' : 'Next'}
              accessibilityRole="button"
              disabled={saving || loadingVehicles}
              onPress={() => {
                if (step === 0) void continueToDetails();
                else if (step === 1) continueToReview();
                else void saveCollection();
              }}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, (saving || loadingVehicles) && styles.disabledButton]}>
              <ThemedText type="smallBold" style={styles.saveText}>
                {saving ? 'Saving...' : loadingVehicles ? 'Loading...' : step === 2 ? 'Confirm & Save' : 'Next'}
              </ThemedText>
              <MaterialCommunityIcons name={saving ? 'timer-sand' : step === 2 ? 'check-circle-outline' : 'arrow-right'} size={19} color="#FFFFFF" />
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
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  keyboard: { flex: 1 },
  page: { flex: 1 },
  content: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 18 },
  header: { height: 57, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: 'rgba(250,255,251,0.76)' },
  backButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#173E36', fontSize: 17, lineHeight: 22, marginLeft: 5 },
  headerBrand: { color: '#397B59', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  progressRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginHorizontal: 5, marginBottom: 11 },
  progressItem: { flex: 1, alignItems: 'center', position: 'relative' },
  progressCircle: { width: 23, height: 23, borderRadius: 12, borderWidth: 1, borderColor: '#B8D9C1', backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  progressCircleActive: { backgroundColor: '#087A4A', borderColor: '#087A4A' },
  progressNumber: { color: '#597163', fontSize: 11, lineHeight: 15 },
  progressNumberActive: { color: '#FFFFFF', fontWeight: '700' },
  progressLabel: { color: '#708378', fontSize: 10, lineHeight: 14, marginTop: 3 },
  progressLabelActive: { color: '#176A40', fontWeight: '700' },
  progressLine: { position: 'absolute', top: 11, left: '61%', right: '-39%', height: 2, backgroundColor: '#DCE9DF', zIndex: -1 },
  progressLineActive: { backgroundColor: '#3AA66A' },
  todayBanner: { minHeight: 39, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, backgroundColor: 'rgba(224,248,227,0.83)', paddingHorizontal: 11, marginBottom: 8 },
  todayText: { color: '#1C5E38', fontSize: 13, lineHeight: 18 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7, marginBottom: 5 },
  sectionTitle: { color: '#1A442E', fontSize: 15, lineHeight: 20 },
  itemCount: { color: '#5C7566', fontSize: 11, lineHeight: 15 },
  searchField: { height: 40, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(185,226,196,0.95)', backgroundColor: 'rgba(255,255,255,0.86)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginBottom: 7 },
  searchInput: { flex: 1, color: '#263F32', fontSize: 13, paddingVertical: 0, marginLeft: 7 },
  loadingIndicator: { paddingVertical: 15 },
  farmerCards: { flexDirection: 'row', gap: 8, paddingVertical: 3 },
  farmerCard: { width: 91, minHeight: 92, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(216,233,220,0.9)', backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 7, position: 'relative' },
  selectedCard: { borderWidth: 1.5, borderColor: '#14834E', backgroundColor: 'rgba(231,250,238,0.91)' },
  farmerAvatar: { width: 43, height: 43, borderRadius: 22, backgroundColor: '#D9F0D8', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  farmerAvatarAlt: { backgroundColor: '#D8EAF0' },
  farmerName: { width: '100%', color: '#213A2D', textAlign: 'center', fontSize: 11, lineHeight: 14 },
  farmerId: { color: '#536B5E', textAlign: 'center', fontSize: 9, lineHeight: 12, marginTop: 1 },
  cardCheck: { position: 'absolute', top: 4, right: 4 },
  landCards: { gap: 7 },
  landCard: { minHeight: 65, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(216,233,220,0.9)', backgroundColor: 'rgba(255,255,255,0.82)', paddingHorizontal: 7, paddingVertical: 6 },
  landImage: { width: 83, height: 51, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  landImageInner: { borderRadius: 8 },
  landCopy: { flex: 1 },
  landName: { color: '#243D30', fontSize: 13, lineHeight: 17 },
  landDetails: { color: '#526D5E', fontSize: 11, lineHeight: 15, marginTop: 2 },
  helpText: { color: '#4C6657', fontSize: 12, lineHeight: 17, marginVertical: 5 },
  emptyText: { color: '#4C6657', fontSize: 12, lineHeight: 17, paddingVertical: 8 },
  inlineError: { alignItems: 'center', paddingVertical: 6 },
  pageTitle: { color: '#1A442E', fontSize: 17, lineHeight: 23, marginBottom: 8 },
  dateTimeRow: { flexDirection: 'row', gap: 8 },
  dateField: { flex: 1.25 },
  timeInputField: { flex: 0.8 },
  fieldGroup: { flex: 1, marginBottom: 9 },
  fieldLabel: { color: '#234A3B', fontSize: 13, lineHeight: 18, marginBottom: 5 },
  field: { minHeight: 43, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(184,222,194,0.95)', backgroundColor: 'rgba(255,255,255,0.88)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  fieldInput: { flex: 1, color: '#263F32', fontSize: 14, lineHeight: 19, paddingVertical: 5 },
  weightGroup: { marginTop: 3, marginBottom: 11 },
  weightField: { minHeight: 53, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(184,222,194,0.95)', backgroundColor: 'rgba(255,255,255,0.88)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  weightInput: { flex: 1, color: '#20382B', fontSize: 26, lineHeight: 32, textAlign: 'center', fontWeight: '700' },
  unit: { color: '#263F32', fontSize: 14, fontWeight: '600', paddingHorizontal: 8 },
  weightPresets: { flexDirection: 'row', gap: 7, marginTop: 7 },
  weightPreset: { flex: 1, minHeight: 31, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(221,235,224,0.9)' },
  weightPresetSelected: { backgroundColor: '#14834E', borderColor: '#14834E' },
  weightPresetText: { color: '#455F50', fontSize: 11, lineHeight: 15, fontWeight: '600' },
  weightPresetTextSelected: { color: '#FFFFFF' },
  qualityRow: { flexDirection: 'row', gap: 8, marginBottom: 11 },
  qualityCard: { flex: 1, minHeight: 60, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(221,235,224,0.9)', backgroundColor: 'rgba(255,255,255,0.84)', alignItems: 'center', justifyContent: 'center', gap: 3, position: 'relative' },
  qualitySelected: { borderWidth: 1.5, borderColor: '#14834E', backgroundColor: 'rgba(231,250,238,0.9)' },
  qualityText: { color: '#344F40', fontSize: 12, lineHeight: 16, fontWeight: '600' },
  qualityCheck: { position: 'absolute', top: 4, right: 4 },
  vehicleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 8 },
  vehicleCard: { width: '31.5%', minHeight: 51, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(221,235,224,0.9)', backgroundColor: 'rgba(255,255,255,0.84)', paddingHorizontal: 8, position: 'relative' },
  vehicleText: { color: '#344F40', fontSize: 11, lineHeight: 15, fontWeight: '600' },
  vehicleCheck: { position: 'absolute', top: 3, right: 3 },
  collectorCards: { flexDirection: 'row', gap: 8, paddingVertical: 3 },
  collectorCard: { width: 106, minHeight: 102, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(216,233,220,0.9)', backgroundColor: 'rgba(255,255,255,0.82)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 7, position: 'relative' },
  collectorAvatar: { width: 42, height: 42, borderRadius: 22, backgroundColor: '#D9EAF0', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  collectorName: { width: '100%', color: '#243D30', fontSize: 11, lineHeight: 14, textAlign: 'center' },
  collectorId: { color: '#536B5E', fontSize: 9, lineHeight: 12, marginTop: 1 },
  collectorVehicle: { width: '100%', color: '#365B43', textAlign: 'center', fontSize: 9, lineHeight: 12, marginTop: 2 },
  remarksGroup: { marginTop: 7, marginBottom: 9 },
  remarks: { minHeight: 59, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(184,222,194,0.95)', backgroundColor: 'rgba(255,255,255,0.88)', padding: 10, textAlignVertical: 'top', color: '#263F32', fontSize: 13, lineHeight: 18 },
  summaryCard: { borderRadius: 12, borderWidth: 1, borderColor: 'rgba(202,235,208,0.94)', backgroundColor: 'rgba(231,250,232,0.85)', paddingHorizontal: 11, paddingVertical: 8 },
  summaryTitle: { color: '#1C5632', fontSize: 14, lineHeight: 19, marginBottom: 3 },
  summaryRow: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 7 },
  summaryLabel: { width: 89, color: '#365B43', fontSize: 10, lineHeight: 14 },
  summaryValue: { flex: 1, color: '#244331', fontSize: 10, lineHeight: 14, fontWeight: '600' },
  errorText: { color: '#A32620', fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 5 },
  retryText: { color: '#087A4A', fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 4 },
  saveButton: { minHeight: 48, marginHorizontal: 14, marginTop: 4, marginBottom: 7, borderRadius: 25, backgroundColor: '#087A3B', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveText: { color: '#FFFFFF', fontSize: 15, lineHeight: 20 },
  disabledButton: { opacity: 0.65 },
  pressed: { opacity: 0.82 },
  bottomNavigation: { height: 59, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#667A70', fontSize: 10, lineHeight: 14 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  successOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(246,255,248,0.58)' },
  successSafeArea: { flex: 1, paddingHorizontal: 18 },
  successCard: { flex: 1, justifyContent: 'center', alignItems: 'center', marginVertical: 10, borderRadius: 22, backgroundColor: 'transparent', overflow: 'hidden', paddingHorizontal: 22 },
  successCircle: { width: 82, height: 82, borderRadius: 42, backgroundColor: '#35A23B', alignItems: 'center', justifyContent: 'center', marginBottom: 17, elevation: 3 },
  successTitle: { color: '#155D32', fontSize: 23, lineHeight: 29, fontWeight: '800', textAlign: 'center', textShadowColor: 'rgba(255,255,255,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  successMessage: { color: '#304A39', fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center', marginTop: 9, textShadowColor: 'rgba(255,255,255,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  successArt: { position: 'absolute', left: 0, right: 0, bottom: 97, height: 96 },
  successHillLeft: { position: 'absolute', left: -20, right: 100, bottom: -40, height: 100, borderRadius: 100, backgroundColor: 'rgba(181,229,160,0.72)', transform: [{ rotate: '-8deg' }] },
  successHillRight: { position: 'absolute', left: 90, right: -25, bottom: -47, height: 105, borderRadius: 100, backgroundColor: 'rgba(142,207,114,0.72)', transform: [{ rotate: '8deg' }] },
  successSprout: { position: 'absolute', right: 18, bottom: 2 },
  successPrimary: { position: 'absolute', left: 18, right: 18, bottom: 54, minHeight: 45, borderRadius: 24, backgroundColor: '#087A3B', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  successPrimaryText: { color: '#FFFFFF', fontSize: 14 },
  successSecondary: { position: 'absolute', left: 18, right: 18, bottom: 8, minHeight: 42, borderRadius: 23, borderWidth: 1, borderColor: '#23834D', backgroundColor: 'rgba(255,255,255,0.24)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  successSecondaryText: { color: '#172B20', fontSize: 14 },
});
