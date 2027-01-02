import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { CollectorDashboardShell } from '@/app/collector-dashboard-shell';
import { getAssignedFarmers, getStoredUser, type AssignedFarmer } from '@/services/auth-api';
import { getAssignedFarmerTeaLands } from '@/services/collector-api';
import { createGreenLeafCollection } from '@/services/green-leaf-collection-api';
import type { TeaLand } from '@/services/tea-land-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Farmer = AssignedFarmer;
type CollectionDetails = {
  pluckedDate: string;
  date: string;
  time: string;
  weight: string;
  vehicle: string;
  collectorId: string;
  factory: string;
  moisture: string;
  remarks: string;
};

type WorkflowPage = 'steps' | 'success' | 'summary';

function currentDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: 'year' | 'month' | 'day') =>
    parts.find((part) => part.type === type)?.value || '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

function currentTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

function StepProgress({ step }: { step: number }) {
  const labels = ['Farmer', 'Land', 'Details', 'Quality', 'Review'];

  return (
    <View style={styles.progressBlock}>
      <View style={styles.progressRow}>
        {labels.map((label, index) => {
          const number = index + 1;
          const active = number === step;
          const completed = number < step;

          return (
            <View key={label} style={styles.progressItem}>
              <View
                style={[
                  styles.progressCircle,
                  active && styles.progressActive,
                  completed && styles.progressCompleted,
                ]}>
                {completed ? (
                  <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" />
                ) : (
                  <ThemedText type="smallBold" style={[styles.progressNumber, active && styles.progressNumberActive]}>
                    {number}
                  </ThemedText>
                )}
              </View>
              {index < labels.length - 1 && (
                <View style={[styles.progressLine, completed && styles.progressLineCompleted]} />
              )}
            </View>
          );
        })}
      </View>
      <ThemedText type="smallBold" style={styles.progressCaption}>
        {step} / 5  ·  {labels[step - 1]}
      </ThemedText>
    </View>
  );
}

function SectionCard({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.sectionCard, style]}>{children}</View>;
}

function InfoRow({
  icon,
  label,
  value,
  variant = 'default',
}: {
  icon: IconName;
  label: string;
  value: string;
  variant?: 'default' | 'review';
}) {
  return (
    <View style={[styles.infoRow, variant === 'review' && styles.reviewInfoRow]}>
      <View style={[styles.infoIcon, variant === 'review' && styles.reviewInfoIcon]}>
        <MaterialCommunityIcons name={icon} size={16} color="#2D7A43" />
      </View>
      <View style={styles.infoText}>
        <ThemedText type="small" style={[styles.infoLabel, variant === 'review' && styles.reviewInfoLabel]}>{label}</ThemedText>
        <ThemedText type="smallBold" style={[styles.infoValue, variant === 'review' && styles.reviewInfoValue]}>{value}</ThemedText>
      </View>
    </View>
  );
}

export default function CollectorNewCollectionScreen() {
  const { farmerId: requestedFarmerId } = useLocalSearchParams<{ farmerId?: string }>();
  const [step, setStep] = useState(1);
  const [page, setPage] = useState<WorkflowPage>('steps');
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [isLoadingFarmers, setIsLoadingFarmers] = useState(true);
  const [farmerLoadError, setFarmerLoadError] = useState('');
  const [farmerSearch, setFarmerSearch] = useState('');
  const [selectedFarmer, setSelectedFarmer] = useState('');
  const [teaLands, setTeaLands] = useState<TeaLand[]>([]);
  const [selectedLand, setSelectedLand] = useState('');
  const [loadedFarmerId, setLoadedFarmerId] = useState('');
  const [landLoadError, setLandLoadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [collectionId, setCollectionId] = useState('');
  const quality = 'Good';
  const [error, setError] = useState('');
  const [details, setDetails] = useState<CollectionDetails>({
    pluckedDate: currentDate(),
    date: currentDate(),
    time: currentTime(),
    weight: '',
    vehicle: '',
    collectorId: '',
    factory: '',
    moisture: '68',
    remarks: '',
  });

  useEffect(() => {
    let isMounted = true;

    getStoredUser()
      .then((user) => {
        if (!isMounted) return;
        if (!user) {
          setError('Unable to load collector ID. Please log in again.');
          return;
        }
        setDetails((previous) => ({
          ...previous,
          collectorId: user?.collectorId ?? user?.employeeId ?? 'Not available',
        }));
      })
      .catch(() => {
        if (isMounted) {
          setError('Unable to load collector ID. Please log in again.');
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    getAssignedFarmers()
      .then((assignedFarmers) => {
        if (!isMounted) return;
        setFarmers(assignedFarmers);
        const requestedFarmer = assignedFarmers.find(
          (farmer) => farmer.farmerId === requestedFarmerId,
        );
        setSelectedFarmer(requestedFarmer?.farmerId ?? assignedFarmers[0]?.farmerId ?? '');
      })
      .catch((loadError: unknown) => {
        if (isMounted) {
          setFarmerLoadError(
            loadError instanceof Error ? loadError.message : 'Unable to load your assigned farmers.',
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingFarmers(false);
      });

    return () => {
      isMounted = false;
    };
  }, [requestedFarmerId]);

  useEffect(() => {
    let isMounted = true;

    if (!selectedFarmer) {
      return;
    }

    getAssignedFarmerTeaLands(selectedFarmer)
      .then((assignedLands) => {
        if (!isMounted) return;
        setTeaLands(assignedLands);
        setSelectedLand(assignedLands[0]?.id ?? '');
        setLandLoadError('');
        setLoadedFarmerId(selectedFarmer);
      })
      .catch((loadError: unknown) => {
        if (!isMounted) return;
        setTeaLands([]);
        setSelectedLand('');
        setLandLoadError(
          loadError instanceof Error ? loadError.message : 'Unable to load this farmer’s tea lands.',
        );
        setLoadedFarmerId(selectedFarmer);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedFarmer]);

  const farmer = farmers.find((item) => item.farmerId === selectedFarmer);
  const land = loadedFarmerId === selectedFarmer
    ? teaLands.find((item) => item.id === selectedLand)
    : undefined;
  const isLoadingLands = selectedFarmer !== '' && loadedFarmerId !== selectedFarmer;
  const currentLandError = loadedFarmerId === selectedFarmer ? landLoadError : '';
  function updateDetails(field: keyof CollectionDetails, value: string) {
    setDetails((previous) => ({ ...previous, [field]: value }));
    setError('');
  }

  function goBack() {
    setError('');
    if (page === 'summary') {
      setPage('success');
      return;
    }
    if (page === 'success') {
      setPage('steps');
      setStep(5);
      return;
    }
    if (step > 1) {
      setStep((current) => current - 1);
      return;
    }
    router.back();
  }

  async function goNext() {
    setError('');
    if (step === 1 && !selectedFarmer) {
      setError('Select an assigned farmer before continuing.');
      return;
    }
    if (step === 2 && !selectedLand) {
      setError('Select an associated tea land before continuing.');
      return;
    }
    if (step === 3 && (!details.weight.trim() || !Number.isFinite(Number(details.weight)) || Number(details.weight) <= 0)) {
      setError('Enter a valid green leaf weight.');
      return;
    }
    if (step === 3 && (
      !isValidDateOnly(details.pluckedDate)
      || !isValidDateOnly(details.date)
      || details.pluckedDate > details.date
    )) {
      setError('Enter a valid plucked date that is on or before the collection date.');
      return;
    }
    if (step === 3 && (!details.vehicle.trim() || !details.factory.trim())) {
      setError('Enter a vehicle number and factory destination.');
      return;
    }
    if (step === 4 && (
      !details.moisture.trim()
      || !Number.isFinite(Number(details.moisture))
      || Number(details.moisture) < 0
      || Number(details.moisture) > 100
    )) {
      setError('Enter a moisture value between 0 and 100%.');
      return;
    }
    if (step < 5) {
      setStep((current) => current + 1);
      return;
    }
    if (!farmer || !land) {
      setError('Select a farmer and tea land before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await createGreenLeafCollection({
        farmerId: farmer.farmerId,
        teaLandId: land.id,
        pluckedDate: details.pluckedDate,
        collectionDate: details.date,
        collectionTime: details.time,
        weight: Number(details.weight),
        vehicleNumber: details.vehicle,
        factoryDestination: details.factory,
        qualityDetails: {
          leafQuality: quality,
          moisture: Number(details.moisture),
          remarks: details.remarks.trim() || null,
        },
      });
      setCollectionId(saved.collectionCode ?? saved.id);
      setPage('success');
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not save this collection. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateField(
    label: string,
    key: keyof CollectionDetails,
    options: {
      keyboardType?: 'default' | 'decimal-pad';
      icon?: IconName;
      readOnly?: boolean;
      placeholder?: string;
    } = {},
  ) {
    return (
      <View style={styles.fieldGroup}>
        <View style={styles.fieldIcon}>
          {options.icon && <MaterialCommunityIcons name={options.icon} size={24} color="#168B3E" />}
        </View>
        <View style={styles.fieldContent}>
          <ThemedText type="smallBold" style={styles.fieldLabel}>{label}</ThemedText>
          <TextInput
            accessibilityLabel={label}
            value={details[key]}
            onChangeText={(value) => updateDetails(key, value)}
            style={[styles.textInput, options.readOnly && styles.readOnlyInput]}
            placeholder={options.placeholder ?? label}
            placeholderTextColor="#87958A"
            keyboardType={options.keyboardType ?? 'default'}
            autoCapitalize="none"
            editable={!options.readOnly}
          />
        </View>
      </View>
    );
  }

  function renderStep() {
    if (step === 1) {
      const matchingFarmers = farmers.filter((item) =>
        `${item.name} ${item.farmerId}`.toLowerCase().includes(farmerSearch.trim().toLowerCase()),
      ).filter((item) => item.farmerId !== selectedFarmer);
      const selectedFarmerData = farmers.find((item) => item.farmerId === selectedFarmer);

      return (
        <View style={styles.stepBody}>
          {selectedFarmerData && (
            <View style={styles.selectedFarmerCard}>
              <View style={styles.selectedFarmerAvatar}>
                <MaterialCommunityIcons name="account-tie-hat" size={55} color="#2D7A43" />
              </View>
              <View style={styles.personText}>
                <ThemedText type="smallBold" style={styles.selectedFarmerName}>
                  {selectedFarmerData.name}
                </ThemedText>
                <ThemedText type="small" style={styles.selectedFarmerId}>
                  {selectedFarmerData.farmerId}
                </ThemedText>
                <View style={styles.locationRow}>
                  <MaterialCommunityIcons name="map-marker" size={17} color="#267541" />
                  <ThemedText type="small" style={styles.locationText}>
                    {selectedFarmerData.district || 'District not set'}
                  </ThemedText>
                </View>
              </View>
              <MaterialCommunityIcons name="check-circle" size={27} color="#238144" />
            </View>
          )}

          <SectionCard style={styles.searchCard}>
            <MaterialCommunityIcons name="magnify" size={19} color="#779181" />
            <TextInput
              accessibilityLabel="Search farmer"
              onChangeText={setFarmerSearch}
              placeholder="Search farmer name or ID..."
              placeholderTextColor="#8A988F"
              style={styles.searchInput}
              value={farmerSearch}
            />
          </SectionCard>
          <ThemedText type="smallBold" style={styles.availableTitle}>Available Farmers</ThemedText>
          {isLoadingFarmers ? (
            <ThemedText type="small" style={styles.emptySearch}>Loading assigned farmers...</ThemedText>
          ) : farmerLoadError ? (
            <ThemedText accessibilityRole="alert" type="small" style={styles.emptySearch}>
              {farmerLoadError}
            </ThemedText>
          ) : (
          <View style={styles.list}>
            {matchingFarmers.map((item) => {
              const selected = selectedFarmer === item.farmerId;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={item.id}
                  onPress={() => setSelectedFarmer(item.farmerId)}
                  style={({ pressed }) => [styles.farmerCard, selected && styles.selectedCard, pressed && styles.pressed]}>
                  <View style={styles.personAvatar}>
                    <MaterialCommunityIcons
                      name="account-tie-hat"
                      size={43}
                      color="#2D7A43"
                    />
                  </View>
                  <View style={styles.personText}>
                    <ThemedText type="smallBold" style={styles.personName}>{item.name}</ThemedText>
                    <ThemedText type="small" style={styles.personId}>{item.farmerId}</ThemedText>
                    <View style={styles.locationRow}>
                      <MaterialCommunityIcons name="map-marker" size={15} color="#267541" />
                      <ThemedText type="small" style={styles.locationText}>
                        {item.district || 'District not set'}
                      </ThemedText>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={selected ? 'check-circle' : 'chevron-right'}
                    size={21}
                    color={selected ? '#238144' : '#6E8E77'}
                  />
                </Pressable>
              );
            })}
            {matchingFarmers.length === 0 && (
              <ThemedText type="small" style={styles.emptySearch}>
                {farmers.length === 0 ? 'No farmers are assigned to your account.' : 'No farmers match that search.'}
              </ThemedText>
            )}
          </View>
          )}
        </View>
      );
    }

    if (step === 2) {
      return (
        <View style={styles.stepBody}>
          <ThemedText type="smallBold" style={styles.stepTitle}>Select Tea Land</ThemedText>
          <SectionCard style={styles.selectedPerson}>
            <View style={styles.personAvatar}>
              <MaterialCommunityIcons name="account-tie-hat-outline" size={25} color="#2D7A43" />
            </View>
            <View style={styles.personText}>
              <ThemedText type="smallBold" style={styles.personName}>{farmer?.name}</ThemedText>
              <ThemedText type="small" style={styles.personId}>{farmer?.farmerId}</ThemedText>
            </View>
          </SectionCard>
          <ThemedText type="smallBold" style={styles.subsectionTitle}>Associated Lands</ThemedText>
          {isLoadingLands && (
            <View style={styles.landState}>
              <ThemedText type="small" style={styles.landStateText}>Loading associated lands...</ThemedText>
            </View>
          )}
          {!isLoadingLands && currentLandError !== '' && (
            <View style={styles.landState}>
              <ThemedText type="small" style={styles.landStateText}>{currentLandError}</ThemedText>
            </View>
          )}
          <View style={styles.list}>
            {!isLoadingLands && currentLandError === '' && teaLands.map((item) => {
              const selected = selectedLand === item.id;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={item.id}
                  onPress={() => setSelectedLand(item.id)}
                  style={({ pressed }) => [styles.landCard, selected && styles.selectedCard, pressed && styles.pressed]}>
                  <View style={styles.landIcon}>
                    <MaterialCommunityIcons name="leaf" size={20} color="#4C9B48" />
                  </View>
                  <View style={styles.personText}>
                    <ThemedText type="smallBold" style={styles.personName}>{item.landName}</ThemedText>
                    <ThemedText type="small" style={styles.personId}>{item.id}</ThemedText>
                  </View>
                  <MaterialCommunityIcons
                    name={selected ? 'check-circle' : 'checkbox-blank-circle-outline'}
                    size={21}
                    color={selected ? '#238144' : '#A7BBB0'}
                  />
                </Pressable>
              );
            })}
            {!isLoadingLands && currentLandError === '' && teaLands.length === 0 && (
              <View style={styles.landState}>
                <ThemedText type="small" style={styles.landStateText}>
                  This farmer has no registered tea lands.
                </ThemedText>
              </View>
            )}
          </View>
          {land && (
            <SectionCard style={styles.selectedLand}>
              <MaterialCommunityIcons name="map-marker-check-outline" size={20} color="#317B43" />
              <View style={styles.selectedLandText}>
                <ThemedText type="smallBold" style={styles.personName}>Selected Land</ThemedText>
                <ThemedText type="small" style={styles.personId}>{land.id} · {land.landName}</ThemedText>
              </View>
            </SectionCard>
          )}
        </View>
      );
    }

    if (step === 3) {
      return (
        <View style={styles.stepBody}>
          <View style={styles.collectionFarmerCard}>
            <View style={styles.collectionFarmerImage}>
              <MaterialCommunityIcons name="account-tie-hat" size={42} color="#2D7A43" />
            </View>
            <View style={styles.collectionFarmerText}>
              <ThemedText type="smallBold" style={styles.collectionFarmerName}>
                {farmer?.name ?? 'Selected Farmer'}
              </ThemedText>
              <ThemedText type="small" style={styles.collectionFarmerMeta}>
                {farmer?.farmerId ?? '—'} · Land: {land?.id ?? '—'}
              </ThemedText>
            </View>
          </View>
          <SectionCard style={styles.detailsCard}>
            {updateField('Plucked Date (YYYY-MM-DD)', 'pluckedDate', {
              icon: 'calendar-outline',
              placeholder: 'YYYY-MM-DD',
            })}
            {updateField('Collection Date', 'date', { icon: 'calendar-month-outline', readOnly: true })}
            {updateField('Collection Time', 'time', { icon: 'clock-outline', readOnly: true })}
            {updateField('Green Leaf Weight (kg)', 'weight', {
              keyboardType: 'decimal-pad',
              icon: 'leaf',
              placeholder: 'Green Leaf Weight (kg)',
            })}
            {updateField('Vehicle Number', 'vehicle', {
              icon: 'truck-outline',
              placeholder: 'Vehicle Number',
            })}
            {updateField('Collector ID', 'collectorId', { icon: 'badge-account-outline', readOnly: true })}
            {updateField('Factory Destination', 'factory', {
              icon: 'factory',
              placeholder: 'Factory Destination',
            })}
          </SectionCard>
        </View>
      );
    }

    if (step === 4) {
      return (
        <View style={styles.stepBody}>
          <ThemedText type="smallBold" style={styles.stepTitle}>Quality Details</ThemedText>
          <SectionCard style={styles.remarksCard}>
            <ThemedText type="smallBold" style={styles.fieldLabel}>Remarks (Optional)</ThemedText>
            <TextInput
              accessibilityLabel="Remarks (Optional)"
              value={details.remarks}
              onChangeText={(value) => updateDetails('remarks', value)}
              placeholder="Fresh leaves, good quality..."
              placeholderTextColor="#87958A"
              style={[styles.textInput, styles.remarksInput]}
              multiline
              textAlignVertical="top"
            />
          </SectionCard>
          <SectionCard style={styles.photoCard}>
            <View style={styles.photoPlaceholder}>
              <MaterialCommunityIcons name="camera-plus-outline" size={25} color="#448650" />
              <ThemedText type="smallBold" style={styles.photoText}>Add leaf quality photo</ThemedText>
              <ThemedText type="small" style={styles.photoHint}>Photo upload will be available when connected</ThemedText>
            </View>
          </SectionCard>
        </View>
      );
    }

    return (
      <View style={styles.stepBody}>
        <ThemedText type="smallBold" style={[styles.stepTitle, styles.reviewTitle]}>Review &amp; Submit</ThemedText>
        <ThemedText type="small" style={styles.reviewHint}>Confirm your details before recording.</ThemedText>
        <SectionCard style={styles.reviewCard}>
          <InfoRow variant="review" icon="account-outline" label="Farmer" value={`${farmer?.name ?? ''} (${farmer?.farmerId ?? ''})`} />
          <InfoRow variant="review" icon="leaf" label="Land" value={`${land?.id ?? ''} · ${land?.landName ?? ''}`} />
          <View style={styles.reviewDivider} />
          <InfoRow variant="review" icon="calendar-clock-outline" label="Collection Details" value={`${details.date}  ·  ${details.time}`} />
          <InfoRow variant="review" icon="calendar-outline" label="Plucked Date" value={details.pluckedDate} />
          <InfoRow variant="review" icon="weight-kilogram" label="Green Leaf Weight" value={`${details.weight} kg`} />
          <InfoRow variant="review" icon="truck-outline" label="Vehicle" value={details.vehicle} />
          <InfoRow variant="review" icon="badge-account-outline" label="Collector ID" value={details.collectorId} />
          <InfoRow variant="review" icon="factory" label="Factory Destination" value={details.factory} />
          <View style={styles.reviewDivider} />
          {details.remarks.trim() ? <InfoRow variant="review" icon="note-text-outline" label="Remarks" value={details.remarks} /> : null}
        </SectionCard>
      </View>
    );
  }

  function renderSuccess() {
    return (
      <View style={styles.resultBody}>
        <View style={styles.resultIcon}>
          <MaterialCommunityIcons name="check" size={56} color="#FFFFFF" />
        </View>
        <ThemedText type="smallBold" style={styles.resultTitle}>Collection Recorded!</ThemedText>
        <ThemedText type="small" style={styles.resultSubtitle}>
          Green leaf collection details are ready.
        </ThemedText>
        <SectionCard style={styles.receiptCard}>
          <InfoRow icon="card-text-outline" label="Collection ID" value={collectionId} />
          <InfoRow icon="clock-time-four-outline" label="Date & Time" value={`${details.date}  ·  ${details.time}`} />
        </SectionCard>
      </View>
    );
  }

  function renderSummary() {
    return (
      <View style={styles.stepBody}>
        <ThemedText type="smallBold" style={styles.stepTitle}>Collection Summary</ThemedText>
        <SectionCard style={styles.summaryCard}>
          <Image source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.summaryLogo} />
          <ThemedText type="smallBold" style={styles.summaryHeading}>Green Leaf Collection</ThemedText>
          <InfoRow icon="account-outline" label="Farmer" value={`${farmer?.name ?? ''} (${farmer?.farmerId ?? ''})`} />
          <InfoRow icon="leaf" label="Land" value={`${land?.id ?? ''} · ${land?.landName ?? ''}`} />
          <InfoRow icon="weight-kilogram" label="Weight" value={`${details.weight} kg`} />
          <InfoRow icon="truck-outline" label="Vehicle" value={details.vehicle} />
          <InfoRow icon="badge-account-outline" label="Collector" value={details.collectorId} />
          <InfoRow icon="factory" label="Factory" value={details.factory} />
          <InfoRow icon="calendar-clock-outline" label="Date & Time" value={`${details.date}  ·  ${details.time}`} />
          <InfoRow icon="leaf-circle-outline" label="Quality" value={`${quality}  ·  ${details.moisture}% moisture`} />
          <View style={styles.reviewDivider} />
        </SectionCard>
      </View>
    );
  }

  const title = page === 'summary'
    ? 'Collection Summary'
    : page === 'success'
      ? 'Collection Recorded'
      : step === 1
        ? 'Select Farmer'
        : step === 2
          ? 'Select Tea Land'
          : step === 3
            ? 'Collection Details'
            : step === 4
              ? 'Quality Details'
              : 'Review & Submit';
  const buttonTitle = page === 'summary'
    ? 'Done'
    : page === 'success'
    ? 'View Receipt'
    : step === 5
      ? 'Submit Collection'
      : 'Next';

  function handlePrimaryAction() {
    if (page === 'success') {
      setPage('summary');
      return;
    }
    if (page === 'summary') {
      router.back();
      return;
    }
    void goNext();
  }

  function returnHome() {
    router.dismissTo('/collector-home');
  }

  return (
    <CollectorDashboardShell activeTab="Collections" scrollable={false}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardArea}>
          <View style={styles.header}>
            <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={goBack} style={styles.backButton}>
              <MaterialCommunityIcons name="arrow-left" size={25} color="#FFFFFF" />
            </Pressable>
            <ThemedText type="smallBold" style={styles.headerTitle}>{title}</ThemedText>
            <BrandHeaderLogo />
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {page === 'steps' && step !== 1 && step !== 3 && <StepProgress step={step} />}
            {page === 'steps' ? renderStep() : page === 'success' ? renderSuccess() : renderSummary()}
          </ScrollView>

          {error ? (
            <ThemedText accessibilityRole="alert" type="small" style={styles.errorText}>
              {error}
            </ThemedText>
          ) : null}
          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              onPress={handlePrimaryAction}
              disabled={isSubmitting}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
              <ThemedText type="smallBold" style={styles.primaryButtonText}>
                {isSubmitting ? 'Submitting...' : buttonTitle}
              </ThemedText>
              <MaterialCommunityIcons
                name={page === 'summary' ? 'check' : page === 'success' ? 'receipt-text-outline' : 'arrow-right'}
                size={18}
                color="#FFFFFF"
              />
            </Pressable>
            {page === 'success' && (
              <Pressable
                accessibilityRole="button"
                onPress={returnHome}
                style={({ pressed }) => [styles.homeButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={styles.homeButtonText}>Back to Collections</ThemedText>
              </Pressable>
            )}
          </View>
      </KeyboardAvoidingView>
    </CollectorDashboardShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5FBF4',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(247, 253, 246, 0.87)',
  },
  safeArea: {
    flex: 1,
  },
  keyboardArea: {
    flex: 1,
  },
  header: {
    minHeight: 74,
    marginHorizontal: -16,
    marginTop: -4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#08763B',
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 21,
    lineHeight: 27,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 38,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 17,
    paddingTop: 12,
    paddingBottom: 14,
  },
  progressBlock: {
    marginBottom: 8,
    paddingHorizontal: 5,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressCircle: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: '#E5EFE7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D4E5D7',
  },
  progressActive: {
    backgroundColor: '#176B32',
    borderColor: '#176B32',
  },
  progressCompleted: {
    backgroundColor: '#65A768',
    borderColor: '#65A768',
  },
  progressNumber: {
    color: '#698172',
    fontSize: 10,
  },
  progressNumberActive: {
    color: '#FFFFFF',
  },
  progressLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#C8D9CB',
    marginHorizontal: 4,
  },
  progressLineCompleted: {
    backgroundColor: '#65A768',
  },
  progressCaption: {
    color: '#617466',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 5,
  },
  stepBody: {
    flex: 1,
  },
  stepTitle: {
    color: '#19472A',
    fontSize: 16,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 10,
  },
  collectionFarmerCard: {
    minHeight: 92,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDECE0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  collectionFarmerImage: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#DCEED8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  collectionFarmerText: {
    flex: 1,
    minWidth: 0,
  },
  collectionFarmerName: {
    color: '#294C33',
    fontSize: 18,
    lineHeight: 23,
  },
  collectionFarmerMeta: {
    color: '#61766A',
    fontSize: 14,
    lineHeight: 19,
  },
  selectedFarmerCard: {
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#5B9E65',
    backgroundColor: '#ECF8EA',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  selectedFarmerAvatar: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#DCEED8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  selectedFarmerName: {
    color: '#294C33',
    fontSize: 18,
    lineHeight: 23,
  },
  selectedFarmerId: {
    color: '#61766A',
    fontSize: 15,
    lineHeight: 20,
  },
  subsectionTitle: {
    color: '#365C3F',
    fontSize: 12,
    marginTop: 11,
    marginBottom: 7,
  },
  searchCard: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    marginBottom: 9,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    color: '#203B29',
    fontSize: 15,
    paddingHorizontal: 8,
  },
  emptySearch: {
    color: '#76867A',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 18,
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E0ECE2',
    backgroundColor: 'rgba(255,255,255,0.95)',
    padding: 12,
    shadowColor: '#285D35',
    shadowOpacity: 0.05,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  list: {
    gap: 7,
  },
  farmerCard: {
    minHeight: 92,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#DFECE1',
    backgroundColor: 'rgba(255,255,255,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  landState: {
    minHeight: 72,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  landStateText: { color: '#71877A', fontSize: 10, textAlign: 'center' },
  selectedCard: {
    borderColor: '#5B9E65',
    backgroundColor: 'rgba(236,248,234,0.97)',
  },
  personAvatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E0F1DE',
    marginRight: 12,
  },
  personText: {
    flex: 1,
  },
  personName: {
    color: '#294C33',
    fontSize: 17,
    lineHeight: 22,
  },
  personId: {
    color: '#78897D',
    fontSize: 14,
    lineHeight: 18,
    marginTop: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  locationText: {
    color: '#668274',
    fontSize: 13,
    lineHeight: 17,
  },
  availableTitle: {
    color: '#19472A',
    fontSize: 17,
    lineHeight: 22,
    marginTop: 13,
    marginBottom: 8,
  },
  selectedPerson: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  landCard: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DFECE1',
    backgroundColor: 'rgba(255,255,255,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  landIcon: {
    width: 37,
    height: 37,
    borderRadius: 19,
    backgroundColor: '#EAF7E6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  selectedLand: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(229,244,223,0.95)',
    marginTop: 11,
  },
  selectedLandText: {
    flex: 1,
    marginLeft: 8,
  },
  fieldGroup: {
    minHeight: 69,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2ED',
    paddingVertical: 8,
  },
  fieldIcon: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#E4F6E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  fieldContent: {
    flex: 1,
    minWidth: 0,
  },
  fieldLabel: {
    color: '#31563A',
    fontSize: 14,
    lineHeight: 18,
    marginBottom: 2,
  },
  textInput: {
    minHeight: 28,
    paddingHorizontal: 0,
    color: '#28442F',
    fontSize: 17,
    lineHeight: 22,
  },
  readOnlyInput: { color: '#60766A' },
  detailsCard: {
    paddingHorizontal: 13,
    paddingVertical: 3,
  },
  selectInput: {
    minHeight: 39,
    borderWidth: 1,
    borderColor: '#DCE9DE',
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectText: {
    flex: 1,
    color: '#28442F',
    fontSize: 12,
  },
  optionsList: {
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE9DE',
    marginTop: 4,
    overflow: 'hidden',
  },
  optionRow: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2ED',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionText: {
    color: '#36543D',
    fontSize: 12,
  },
  remarksCard: {
    marginBottom: 10,
  },
  remarksInput: {
    minHeight: 74,
    paddingTop: 9,
  },
  photoCard: {
    padding: 10,
  },
  photoPlaceholder: {
    minHeight: 82,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#BFD7C2',
    borderRadius: 10,
    backgroundColor: '#F7FBF6',
    marginTop: 0,
  },
  photoText: {
    color: '#3D7048',
    fontSize: 11,
    marginTop: 3,
  },
  photoHint: {
    color: '#88958B',
    fontSize: 9,
    marginTop: 1,
  },
  reviewHint: {
    color: '#728276',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: -2,
    marginBottom: 10,
  },
  reviewTitle: {
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 8,
  },
  reviewCard: {
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 43,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2ED',
    paddingVertical: 5,
  },
  infoIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: '#E9F5E6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  infoText: {
    flex: 1,
  },
  infoLabel: {
    color: '#7B897E',
    fontSize: 9,
    lineHeight: 12,
  },
  infoValue: {
    color: '#36543D',
    fontSize: 11,
    lineHeight: 15,
  },
  reviewInfoRow: {
    minHeight: 51,
    paddingVertical: 6,
  },
  reviewInfoIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    marginRight: 10,
  },
  reviewInfoLabel: {
    fontSize: 10,
    lineHeight: 13,
  },
  reviewInfoValue: {
    fontSize: 13,
    lineHeight: 17,
  },
  reviewDivider: {
    height: 1,
    backgroundColor: '#DCE9DE',
    marginVertical: 4,
  },
  resultBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  resultIcon: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#38A64A',
    borderWidth: 6,
    borderColor: '#DBF1D7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
  },
  resultTitle: {
    color: '#1D5731',
    fontSize: 21,
    lineHeight: 27,
    textAlign: 'center',
  },
  resultSubtitle: {
    color: '#637568',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 5,
  },
  receiptCard: {
    width: '100%',
    marginTop: 25,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  demoNote: {
    color: '#8A7650',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 12,
  },
  summaryCard: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  summaryLogo: {
    width: 64,
    height: 55,
    alignSelf: 'center',
    marginBottom: 2,
  },
  summaryHeading: {
    color: '#265335',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 5,
  },
  errorText: {
    color: '#B42318',
    fontSize: 11,
    paddingHorizontal: 18,
    paddingBottom: 5,
  },
  footer: {
    paddingHorizontal: 17,
    paddingTop: 9,
    paddingBottom: 10,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderTopWidth: 1,
    borderTopColor: '#E2ECE3',
  },
  primaryButton: {
    minHeight: 56,
    borderRadius: 15,
    backgroundColor: '#14743A',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    lineHeight: 22,
  },
  homeButton: {
    minHeight: 43,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#B9DCC0',
    backgroundColor: '#F2FAF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  homeButtonText: {
    color: '#216837',
    fontSize: 12,
  },
  pressed: {
    opacity: 0.87,
  },
});
