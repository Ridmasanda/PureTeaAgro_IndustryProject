import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  ImageBackground,
  Image,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  createAgrochemicalApplication,
  getMyAgrochemicalApplications,
  type AgrochemicalApplication,
} from '@/services/agrochemical-api';
import {
  getApprovedAgrochemicals,
  type ApprovedAgrochemical,
} from '@/services/approved-agrochemical-api';
import { getMyTeaLands, type TeaLand, type TeaLandSector } from '@/services/tea-land-api';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const green = '#087A38';
const paleGreen = '#E9F8EC';
const applicationStatusLabels = {
  pending: 'Pending Review',
  verified: 'Verified',
  rejected: 'Rejected',
} as const;
export default function FarmerAgrochemicalsScreen() {
  const { landId: initialLandId = '', sectorId: initialSectorId = '' } = useLocalSearchParams<{
    landId?: string;
    sectorId?: string;
  }>();
  const [step, setStep] = useState<Step | null>(initialLandId && initialSectorId ? 1 : null);
  const [showHistory, setShowHistory] = useState(false);
  const [showApproved, setShowApproved] = useState(false);
  const [chemicalType, setChemicalType] = useState<'Fertilizer' | 'Pesticide'>('Fertilizer');
  const [product, setProduct] = useState('');
  const [approvedChemicals, setApprovedChemicals] = useState<ApprovedAgrochemical[]>([]);
  const [approvedChemicalsLoading, setApprovedChemicalsLoading] = useState(true);
  const [approvedChemicalsError, setApprovedChemicalsError] = useState('');
  const [quantity, setQuantity] = useState('5');
  const [unit, setUnit] = useState('kg');
  const [date, setDate] = useState(getLocalDateString);
  const [time, setTime] = useState('Morning');
  const [reason, setReason] = useState('Pest or Insects');
  const [submitted, setSubmitted] = useState(false);
  const [recordId, setRecordId] = useState('');
  const [applications, setApplications] = useState<AgrochemicalApplication[]>([]);
  const [applicationsError, setApplicationsError] = useState('');

  useEffect(() => {
    let active = true;
    getMyAgrochemicalApplications().then((items) => {
      if (active) {
        setApplications(items);
        setApplicationsError('');
      }
    }).catch((error: unknown) => {
      if (active) setApplicationsError(error instanceof Error ? error.message : 'Could not load agrochemical applications.');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getApprovedAgrochemicals().then((items) => {
      if (active) {
        setApprovedChemicals(items);
        setProduct((current) => current || items.find((item) =>
          item.chemicalType === 'Fertilizer'
          && item.phiDays !== null
          && item.minimumGapDays !== null)?.productName || '');
        setApprovedChemicalsError('');
      }
    }).catch((error: unknown) => {
      if (active) setApprovedChemicalsError(error instanceof Error ? error.message : 'Could not load approved chemicals.');
    }).finally(() => {
      if (active) setApprovedChemicalsLoading(false);
    });
    return () => { active = false; };
  }, []);

  if (showHistory) {
    return <ApplicationHistory onBack={() => setShowHistory(false)} />;
  }

  if (showApproved) {
    return (
      <ApprovedChemicals
        chemicals={approvedChemicals}
        loading={approvedChemicalsLoading}
        error={approvedChemicalsError}
        onBack={() => setShowApproved(false)}
      />
    );
  }

  if (step !== null) {
    return (
      <RecordFlow
        step={step}
        initialLandId={initialLandId}
        initialSectorId={initialSectorId}
        chemicalType={chemicalType}
        setChemicalType={setChemicalType}
        product={product}
        setProduct={setProduct}
        approvedChemicals={approvedChemicals}
        approvedChemicalsLoading={approvedChemicalsLoading}
        approvedChemicalsError={approvedChemicalsError}
        quantity={quantity}
        setQuantity={setQuantity}
        unit={unit}
        setUnit={setUnit}
        date={date}
        setDate={setDate}
        time={time}
        setTime={setTime}
        reason={reason}
        setReason={setReason}
        recordId={recordId}
        onBack={() => setStep(step === 0 ? null : ((step - 1) as Step))}
        onNext={() => setStep((step + 1) as Step)}
        submitted={submitted}
        onSave={(application) => {
          setApplications((current) => [application, ...current]);
          setRecordId(application.id);
          setSubmitted(true);
        }}
        onClose={() => { setSubmitted(false); setRecordId(''); setStep(null); }}
      />
    );
  }

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.backgroundOverlay} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Header title="Agrochemical Overview" />
          <View style={styles.statsGrid}>
            <Stat icon="flask-outline" label="Total Applications" value={String(applications.length)} />
            <Stat icon="calendar-month-outline" label="This Month's Applications" value={String(countApplicationsThisMonth(applications))} />
            <Stat icon="clock-outline" label="Pending Verification" value={String(applications.filter((application) => application.status === 'pending').length)} />
            <Stat icon="alert-circle" label="Compliance Alerts" value="0" alert />
          </View>
          {!!applicationsError && <ThemedText type="small" style={styles.flowError}>{applicationsError}</ThemedText>}
          <ActionButton icon="plus-circle" label="Record Agrochemical Usage" primary onPress={() => setStep(0)} />
          <ActionButton icon="file-document-outline" label="View Application History" onPress={() => setShowHistory(true)} />
          <ActionButton icon="sprout-outline" label="View Approved Agrochemicals" onPress={() => setShowApproved(true)} />
          <View style={styles.tipCard}>
            <MaterialCommunityIcons name="shield-check-outline" size={24} color={green} />
            <View style={styles.tipCopy}>
              <ThemedText type="smallBold" style={styles.tipTitle}>Keep your records up to date</ThemedText>
              <ThemedText type="small" style={styles.tipText}>Record every application to maintain compliance and traceability.</ThemedText>
            </View>
          </View>
        </ScrollView>
        <BottomNav active="Agrochemicals" />
      </SafeAreaView>
    </ImageBackground>
  );
}

function ApplicationHistory({ onBack }: { onBack: () => void }) {
  const [applications, setApplications] = useState<AgrochemicalApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyAgrochemicalApplications().then((items) => {
      if (active) setApplications(items);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load application history.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.backgroundOverlay} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.historyContent} showsVerticalScrollIndicator={false}>
          <Header title="Application History" onBack={onBack} />
          <View style={styles.filterGrid}>
            <HistoryFilter label="Select Land" value="All Lands" />
            <HistoryFilter label="Date Range" value="Last 3 Months" icon="calendar-month-outline" />
            <HistoryFilter label="Chemical Type" value="All Types" />
            <HistoryFilter label="Status" value="All Status" />
          </View>
          {loading && <ThemedText type="small" style={styles.flowMessage}>Loading application history...</ThemedText>}
          {!!error && <ThemedText type="small" style={styles.flowError}>{error}</ThemedText>}
          {!loading && !error && applications.length === 0 && (
            <ThemedText type="small" style={styles.flowMessage}>No agrochemical applications have been recorded yet.</ThemedText>
          )}
          {applications.map((application) => (
            <ApplicationCard
              key={application.id}
              title={`${application.chemicalType} Application`}
              land={application.landName}
              product={application.productName}
              quantity={`${application.quantity} ${application.unit}`}
              date={formatApplicationDate(application.applicationDate)}
              status={applicationStatusLabels[application.status]}
            />
          ))}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function ApprovedChemicals({
  chemicals, loading, error, onBack,
}: {
  chemicals: ApprovedAgrochemical[];
  loading: boolean;
  error: string;
  onBack: () => void;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | 'Pesticide' | 'Fertilizer'>('All');
  const visibleChemicals = chemicals.filter((chemical) => {
    const matchesFilter = filter === 'All' || chemical.chemicalType === filter;
    const matchesSearch = `${chemical.productName} ${chemical.activeIngredient}`.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.backgroundOverlay} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.historyContent} showsVerticalScrollIndicator={false}>
          <Header title="Approved Chemicals" onBack={onBack} />
          <View style={styles.searchWrap}>
            <MaterialCommunityIcons name="magnify" size={21} color="#527568" />
            <TextInput value={search} onChangeText={setSearch} placeholder="Search chemical..." placeholderTextColor="#9AB4A6" style={styles.searchInput} />
          </View>
          <View style={styles.chemicalTabs}>
            {(['All', 'Pesticide', 'Fertilizer'] as const).map((tab) => (
              <Pressable key={tab} onPress={() => setFilter(tab)} style={[styles.chemicalTab, filter === tab && styles.chemicalTabActive]}>
                <ThemedText type="smallBold" style={filter === tab ? styles.chemicalTabActiveText : styles.chemicalTabText}>{tab}</ThemedText>
              </Pressable>
            ))}
          </View>
          {loading && <ThemedText type="small" style={styles.flowMessage}>Loading approved chemicals...</ThemedText>}
          {!!error && <ThemedText type="small" style={styles.flowError}>{error}</ThemedText>}
          {!loading && !error && visibleChemicals.length === 0 && (
            <ThemedText type="small" style={styles.flowMessage}>No configured approved chemicals are available.</ThemedText>
          )}
          {visibleChemicals.map((chemical) => <ApprovedChemicalCard key={chemical.id} chemical={chemical} />)}
          <View style={styles.restrictedNotice}>
            <MaterialCommunityIcons name="alert" size={20} color="#E0443E" />
            <ThemedText type="small" style={styles.restrictedNoticeText}>Restricted chemical not available</ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function ApprovedChemicalCard({ chemical }: { chemical: ApprovedAgrochemical }) {
  const minimumGap = chemical.minimumGapLabel
    ?? (chemical.minimumGapDays === null ? 'Not configured' : `${chemical.minimumGapDays} days`);
  return (
    <View style={styles.chemicalCard}>
      <View style={styles.chemicalCardTop}>
        <View style={styles.chemicalIcon}><MaterialCommunityIcons name="flask-round-bottom" size={27} color={green} /></View>
        <View style={styles.chemicalCopy}>
          <ThemedText type="smallBold" style={styles.chemicalName}>{chemical.productName}</ThemedText>
          <ThemedText type="smallBold" style={styles.chemicalType}>{chemical.chemicalType}</ThemedText>
          <ThemedText type="small" style={styles.chemicalMeta}>Active Ingredient: {chemical.activeIngredient}</ThemedText>
          <ThemedText type="small" style={styles.chemicalMeta}>PHI: {chemical.phiDays === null ? 'Not configured' : `${chemical.phiDays} days`}</ThemedText>
          <ThemedText type="small" style={styles.chemicalMeta}>Minimum gap: {minimumGap}</ThemedText>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color="#2E7950" />
      </View>
      <Pressable style={styles.chemicalDetails}><ThemedText type="smallBold" style={styles.chemicalDetailsText}>View Details</ThemedText></Pressable>
    </View>
  );
}

function HistoryFilter({ label, value, icon }: { label: string; value: string; icon?: IconName }) {
  return (
    <View style={styles.historyFilter}>
      <ThemedText type="small" style={styles.historyFilterLabel}>{label}</ThemedText>
      <View style={styles.historyFilterValue}>
        {icon && <MaterialCommunityIcons name={icon} size={18} color="#527568" />}
        <ThemedText type="small" style={styles.historyFilterText}>{value}</ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={18} color="#47745C" />
      </View>
    </View>
  );
}

function ApplicationCard({
  title, land, product, quantity, date, status,
}: {
  title: string; land: string; product: string; quantity: string; date: string; status: string;
}) {
  const statusStyle = status === 'Verified'
    ? styles.verifiedBadge
    : status === 'Rejected'
      ? styles.rejectedBadge
      : styles.pendingBadge;

  return (
    <View style={styles.applicationCard}>
      <View style={styles.applicationTop}>
        <View style={styles.applicationIcon}><MaterialCommunityIcons name="flask-outline" size={23} color="#FFF" /></View>
        <View style={styles.applicationCopy}>
          <ThemedText type="smallBold" style={styles.applicationTitle}>{title}</ThemedText>
          <ThemedText type="small" style={styles.applicationLand}>{land}</ThemedText>
          <View style={styles.applicationInfo}><MaterialCommunityIcons name="flask-outline" size={14} color="#4B7962" /><ThemedText type="small" style={styles.applicationMeta}>{product}</ThemedText></View>
          <View style={styles.applicationInfo}><MaterialCommunityIcons name="weight-kilogram" size={14} color="#4B7962" /><ThemedText type="small" style={styles.applicationMeta}>{quantity}</ThemedText><MaterialCommunityIcons name="calendar-month-outline" size={14} color="#4B7962" /><ThemedText type="small" style={styles.applicationMeta}>{date}</ThemedText></View>
        </View>
        <ThemedText type="smallBold" style={[styles.applicationStatus, statusStyle]}>{status}</ThemedText>
      </View>
      <View style={styles.applicationActions}>
        <Pressable style={styles.historyAction}><ThemedText type="smallBold" style={styles.historyActionText}>View Details</ThemedText></Pressable>
        <Pressable style={styles.historyAction}><ThemedText type="smallBold" style={styles.historyActionText}>Inspector Findings</ThemedText></Pressable>
      </View>
    </View>
  );
}

function Header({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityLabel="Go back" onPress={onBack ?? (() => router.back())} style={styles.backButton}>
        <MaterialCommunityIcons name="arrow-left" size={23} color="#173F25" />
      </Pressable>
      <ThemedText type="smallBold" style={styles.headerTitle}>{title}</ThemedText>
      <Image source={require('@/assets/images/icon.png')} style={styles.headerLogo} resizeMode="contain" />
    </View>
  );
}

function Stat({ icon, label, value, alert }: { icon: IconName; label: string; value: string; alert?: boolean }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, alert && styles.alertIcon]}>
        <MaterialCommunityIcons name={icon} size={23} color={alert ? '#F04438' : green} />
      </View>
      <View style={styles.statCopy}>
        <ThemedText type="small" style={styles.statLabel}>{label}</ThemedText>
        <ThemedText style={styles.statValue}>{value}</ThemedText>
      </View>
    </View>
  );
}

function ActionButton({ icon, label, primary, onPress }: { icon: IconName; label: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, primary && styles.primaryAction, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={22} color={primary ? '#FFF' : green} />
      <ThemedText type="smallBold" style={[styles.actionText, primary && styles.primaryActionText]}>{label}</ThemedText>
      <MaterialCommunityIcons name="chevron-right" size={21} color={primary ? '#FFF' : '#47745C'} />
    </Pressable>
  );
}

function RecordFlow({
  step, initialLandId, initialSectorId, chemicalType, setChemicalType, product, setProduct, approvedChemicals, approvedChemicalsLoading, approvedChemicalsError, quantity, setQuantity, unit, setUnit, date, setDate, time, setTime, reason, setReason, recordId, onBack, onNext, submitted, onSave, onClose,
}: {
  step: Step; initialLandId: string; initialSectorId: string; chemicalType: 'Fertilizer' | 'Pesticide'; setChemicalType: (value: 'Fertilizer' | 'Pesticide') => void;
  product: string; setProduct: (value: string) => void; quantity: string; setQuantity: (value: string) => void; unit: string; setUnit: (value: string) => void;
  approvedChemicals: ApprovedAgrochemical[]; approvedChemicalsLoading: boolean; approvedChemicalsError: string;
  date: string; setDate: (value: string) => void; time: string; setTime: (value: string) => void; reason: string; setReason: (value: string) => void;
  recordId: string;
  onBack: () => void; onNext: () => void; submitted: boolean; onSave: (application: AgrochemicalApplication) => void; onClose: () => void;
}) {
  const [teaLands, setTeaLands] = useState<TeaLand[]>([]);
  const [selectedLandId, setSelectedLandId] = useState(initialLandId);
  const [selectedSectorIds, setSelectedSectorIds] = useState<string[]>(initialSectorId ? [initialSectorId] : []);
  const [landsLoading, setLandsLoading] = useState(true);
  const [landsError, setLandsError] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    getMyTeaLands().then((items) => {
      if (active) {
        setTeaLands(items);
        setLandsError('');
      }
    }).catch((error: unknown) => {
      if (active) setLandsError(error instanceof Error ? error.message : 'Could not load your tea lands.');
    }).finally(() => {
      if (active) setLandsLoading(false);
    });
    return () => { active = false; };
  }, []);

  const selectedLand = teaLands.find((item) => item.id === selectedLandId);
  const selectableSectors = selectedLand?.sectors.filter((sector) => !isLockedSector(sector)) ?? [];
  const selectedSectors = selectedLand?.sectors.filter((sector) => selectedSectorIds.includes(sector.id)) ?? [];
  const selectedArea = selectedSectors.reduce((total, sector) => total + sector.area, 0);

  const saveApplication = async () => {
    if (!selectedLand || selectedSectors.length === 0) {
      setSubmitError('Select a tea land and at least one sector before submitting.');
      return;
    }

    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSubmitError('Enter an amount greater than zero.');
      return;
    }

    setSaving(true);
    setSubmitError('');
    try {
      const application = await createAgrochemicalApplication({
        landId: selectedLand.id,
        sectorIds: selectedSectors.map((sector) => sector.id),
        chemicalType,
        productName: product,
        quantity: amount,
        unit,
        applicationDate: date,
        timeOfDay: time,
        reason,
      });
      onSave(application);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not save this application. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSector = (sector: TeaLandSector) => {
    if (isLockedSector(sector)) return;
    setSelectedSectorIds((current) => current.includes(sector.id)
      ? current.filter((id) => id !== sector.id)
      : [...current, sector.id]);
  };

  const toggleAllSectors = () => {
    const allSelected = selectableSectors.length > 0
      && selectableSectors.every((sector) => selectedSectorIds.includes(sector.id));
    setSelectedSectorIds(allSelected ? [] : selectableSectors.map((sector) => sector.id));
  };

  if (submitted) {
    return (
      <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
        <StatusBar style="dark" />
        <View pointerEvents="none" style={styles.backgroundOverlay} />
        <SafeAreaView style={styles.success}>
          <MaterialCommunityIcons name="check-circle" size={78} color={green} />
          <ThemedText type="subtitle" style={styles.successTitle}>Record Saved!</ThemedText>
          <ThemedText type="small" style={styles.successText}>Your application has been saved successfully.</ThemedText>
          <View style={styles.referenceCard}>
            <ThemedText type="small" style={styles.muted}>Record Reference</ThemedText>
            <ThemedText type="smallBold" style={styles.referenceText}>AGR-{recordId.toUpperCase()}</ThemedText>
            <MaterialCommunityIcons name="content-copy" size={18} color={green} />
          </View>
          <View style={styles.waitingCard}>
            <MaterialCommunityIcons name="clock-outline" size={20} color="#6D8C00" />
            <View>
              <ThemedText type="smallBold" style={styles.waitingTitle}>Waiting for Review</ThemedText>
              <ThemedText type="small" style={styles.muted}>Your record will be checked soon.</ThemedText>
            </View>
          </View>
          <Pressable onPress={onClose} style={styles.primaryButton}>
            <MaterialCommunityIcons name="home" size={18} color="#FFF" />
            <ThemedText type="smallBold" style={styles.primaryButtonText}>Back to Home</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  const titles: Record<Step, string> = {
    0: 'Which land did you use it on?',
    1: 'Which parts did you spray?',
    2: 'What did you use?',
    3: 'How much did you use?',
    4: 'When was it used?',
    5: 'Why did you use it?',
    6: 'Check your record',
  };
  const canContinue = step === 0
    ? !!selectedLand
    : step === 1
      ? selectedSectors.length > 0
      : step === 2
        ? !approvedChemicalsLoading && approvedChemicals.some((item) =>
          item.chemicalType === chemicalType
          && item.productName === product
          && item.phiDays !== null
          && item.minimumGapDays !== null)
        : true;

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.backgroundOverlay} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Header title={titles[step]} onBack={onBack} />
          <View style={styles.progress}><View style={[styles.progressFill, { width: `${((step + 1) / 7) * 100}%` }]} /></View>
          {step === 0 && (
            <LandStep
              lands={teaLands}
              selectedLandId={selectedLandId}
              loading={landsLoading}
              error={landsError}
              onSelect={(id) => {
                setSelectedLandId(id);
                setSelectedSectorIds([]);
              }}
            />
          )}
          {step === 1 && selectedLand && (
            <SectorSelectionStep
              land={selectedLand}
              selectedSectorIds={selectedSectorIds}
              selectableSectors={selectableSectors}
              selectedArea={selectedArea}
              onToggleSector={toggleSector}
              onToggleAll={toggleAllSectors}
            />
          )}
          {step === 2 && (
            <ChemicalStep
              chemicals={approvedChemicals}
              loading={approvedChemicalsLoading}
              error={approvedChemicalsError}
              chemicalType={chemicalType}
              setChemicalType={setChemicalType}
              product={product}
              setProduct={setProduct}
            />
          )}
          {step === 3 && <QuantityStep quantity={quantity} setQuantity={setQuantity} unit={unit} setUnit={setUnit} />}
          {step === 4 && <DateStep date={date} setDate={setDate} time={time} setTime={setTime} />}
          {step === 5 && <DetailsStep reason={reason} setReason={setReason} />}
          {step === 6 && selectedLand && <ReviewStep land={selectedLand} sectors={selectedSectors} chemicalType={chemicalType} product={product} quantity={quantity} unit={unit} date={date} time={time} reason={reason} />}
          <Pressable
            accessibilityRole="button"
            disabled={!canContinue || (step === 6 && saving)}
            onPress={step === 6 ? saveApplication : onNext}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (!canContinue || (step === 6 && saving)) && styles.disabledButton]}>
            <ThemedText type="smallBold" style={styles.primaryButtonText}>{step === 6 ? saving ? 'Saving...' : 'Submit Record' : step === 1 ? 'Continue' : 'Next'}</ThemedText>
            <MaterialCommunityIcons name={step === 6 ? 'send' : 'arrow-right'} size={20} color="#FFF" />
          </Pressable>
          {!!submitError && <ThemedText type="small" style={styles.flowError}>{submitError}</ThemedText>}
          {step > 0 && <Pressable onPress={onBack} style={styles.backLink}><ThemedText type="small" style={styles.backLinkText}>Back</ThemedText></Pressable>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function LandStep({
  lands, selectedLandId, loading, error, onSelect,
}: {
  lands: TeaLand[];
  selectedLandId: string;
  loading: boolean;
  error: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.stepBody}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>Your tea lands</ThemedText>
      {loading && <ThemedText type="small" style={styles.flowMessage}>Loading your tea lands...</ThemedText>}
      {!!error && <ThemedText type="small" style={styles.flowError}>{error}</ThemedText>}
      {!loading && !error && lands.length === 0 && <ThemedText type="small" style={styles.flowMessage}>No tea lands found. Add a tea land before recording an application.</ThemedText>}
      {lands.map((land) => (
        <Pressable
          key={land.id}
          accessibilityRole="button"
          accessibilityState={{ selected: selectedLandId === land.id }}
          onPress={() => onSelect(land.id)}
          style={[styles.landCard, selectedLandId === land.id && styles.selectedCard]}>
          <View style={styles.landImage}><MaterialCommunityIcons name="image-outline" size={30} color="#6BA777" /></View>
          <View style={styles.landCopy}>
            <ThemedText type="smallBold" style={styles.landName}>{land.landName}</ThemedText>
            <ThemedText type="small" style={styles.muted}>{land.area} hectares</ThemedText>
            <View style={styles.sector}><ThemedText type="small" style={styles.sectorText}>{land.sectors.length} {land.sectors.length === 1 ? 'sector' : 'sectors'}</ThemedText></View>
          </View>
          <MaterialCommunityIcons name={selectedLandId === land.id ? 'radiobox-marked' : 'radiobox-blank'} size={26} color={selectedLandId === land.id ? green : '#B6D8C0'} />
        </Pressable>
      ))}
    </View>
  );
}

function isLockedSector(sector: TeaLandSector) {
  return (sector.status ?? '').toLowerCase().includes('lock');
}

function SectorSelectionStep({
  land, selectedSectorIds, selectableSectors, selectedArea, onToggleSector, onToggleAll,
}: {
  land: TeaLand;
  selectedSectorIds: string[];
  selectableSectors: TeaLandSector[];
  selectedArea: number;
  onToggleSector: (sector: TeaLandSector) => void;
  onToggleAll: () => void;
}) {
  const allSelected = selectableSectors.length > 0
    && selectableSectors.every((sector) => selectedSectorIds.includes(sector.id));
  return (
    <View style={styles.stepBody}>
      <ThemedText type="small" style={styles.sectorStepSubtitle}>Step 2 of 7 · Choose one or more</ThemedText>
      <View style={styles.sectorListHeader}>
        <ThemedText type="smallBold" style={styles.sectorListTitle}>All sectors</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: allSelected }}
          disabled={selectableSectors.length === 0}
          onPress={onToggleAll}
          style={[styles.selectAllButton, selectableSectors.length === 0 && styles.disabledSelectAll]}>
          <ThemedText type="smallBold" style={styles.selectAllText}>{allSelected ? 'Deselect all' : 'Select all'}</ThemedText>
        </Pressable>
      </View>
      {land.sectors.map((sector) => {
        const locked = isLockedSector(sector);
        const selected = selectedSectorIds.includes(sector.id);
        const status = sector.status || 'Ready';
        return (
          <Pressable
            key={sector.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected, disabled: locked }}
            disabled={locked}
            onPress={() => onToggleSector(sector)}
            style={[
              styles.sectorCard,
              selected && styles.selectedSectorCard,
              locked && styles.lockedSectorCard,
            ]}>
            <View style={styles.sectorCardCopy}>
              <ThemedText type="smallBold" style={[styles.sectorName, locked && styles.lockedSectorText]}>{sector.name}</ThemedText>
              <ThemedText type="small" style={[styles.sectorArea, locked && styles.lockedSectorText]}>{sector.area} ha</ThemedText>
            </View>
            <View style={styles.sectorCardTrailing}>
              {selected && <MaterialCommunityIcons name="check" size={18} color={green} />}
              <View style={[styles.statusBadge, locked && styles.lockedStatusBadge, status.toLowerCase().includes('prun') && styles.prunedStatusBadge]}>
                <ThemedText type="smallBold" style={[styles.statusText, locked && styles.lockedStatusText]}>{status}</ThemedText>
              </View>
            </View>
          </Pressable>
        );
      })}
      {land.sectors.length === 0 && <ThemedText type="small" style={styles.flowMessage}>No sectors have been added to this land yet.</ThemedText>}
      <View style={styles.selectedSummary}>
        <ThemedText type="smallBold" style={styles.selectedSummaryTitle}>{selectedSectorIds.length} {selectedSectorIds.length === 1 ? 'sector' : 'sectors'} selected · {selectedArea.toFixed(1)} ha</ThemedText>
        <ThemedText type="small" style={styles.selectedSummaryText}>Sectors not selected will not be recorded.</ThemedText>
      </View>
    </View>
  );
}

function ChemicalStep({
  chemicals, loading, error, chemicalType, setChemicalType, product, setProduct,
}: {
  chemicals: ApprovedAgrochemical[];
  loading: boolean;
  error: string;
  chemicalType: 'Fertilizer' | 'Pesticide';
  setChemicalType: (value: 'Fertilizer' | 'Pesticide') => void;
  product: string;
  setProduct: (value: string) => void;
}) {
  const products = chemicals.filter((chemical) => chemical.chemicalType === chemicalType);
  const selectChemicalType = (type: 'Fertilizer' | 'Pesticide') => {
    setChemicalType(type);
    setProduct(chemicals.find((chemical) =>
      chemical.chemicalType === type
      && chemical.phiDays !== null
      && chemical.minimumGapDays !== null)?.productName ?? '');
  };
  return (
    <View style={styles.stepBody}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>What did you use?</ThemedText>
      <View style={styles.segment}>
        <Pressable onPress={() => selectChemicalType('Fertilizer')} style={[styles.segmentItem, chemicalType === 'Fertilizer' && styles.segmentActive]}>
          <MaterialCommunityIcons name="flask" size={20} color={chemicalType === 'Fertilizer' ? '#FFF' : green} />
          <ThemedText type="smallBold" style={chemicalType === 'Fertilizer' ? styles.segmentTextActive : styles.muted}>Fertilizer</ThemedText>
        </Pressable>
        <Pressable onPress={() => selectChemicalType('Pesticide')} style={[styles.segmentItem, chemicalType === 'Pesticide' && styles.segmentActive]}>
          <MaterialCommunityIcons name="bug-outline" size={20} color={chemicalType === 'Pesticide' ? '#FFF' : green} />
          <ThemedText type="smallBold" style={chemicalType === 'Pesticide' ? styles.segmentTextActive : styles.muted}>Pest Control</ThemedText>
        </Pressable>
      </View>
      <ThemedText type="smallBold" style={styles.fieldLabel}>Select an approved product</ThemedText>
      {loading && <ThemedText type="small" style={styles.flowMessage}>Loading approved chemicals...</ThemedText>}
      {!!error && <ThemedText type="small" style={styles.flowError}>{error}</ThemedText>}
      {!loading && !error && products.length === 0 && (
        <ThemedText type="small" style={styles.flowMessage}>No approved products of this type are available.</ThemedText>
      )}
      {products.map((chemical) => {
        const configured = chemical.phiDays !== null && chemical.minimumGapDays !== null;
        const minimumGap = chemical.minimumGapLabel
          ?? (chemical.minimumGapDays === null ? 'Not configured' : `${chemical.minimumGapDays} days`);
        return (
        <Pressable
          key={chemical.id}
          disabled={!configured}
          accessibilityState={{ disabled: !configured, selected: product === chemical.productName }}
          onPress={() => setProduct(chemical.productName)}
          style={[styles.productCard, product === chemical.productName && styles.selectedCard, !configured && { opacity: 0.62 }]}>
          <View style={styles.productIcon}><MaterialCommunityIcons name="flask-outline" size={24} color={green} /></View>
          <View style={styles.landCopy}>
            <ThemedText type="smallBold">{chemical.productName}</ThemedText>
            <ThemedText type="small" style={styles.muted}>PHI {chemical.phiDays === null ? 'Not configured' : `${chemical.phiDays} days`} · gap {minimumGap}</ThemedText>
            {!configured && <ThemedText type="small" style={styles.muted}>Awaiting administrator configuration</ThemedText>}
          </View>
          <MaterialCommunityIcons name={product === chemical.productName ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={product === chemical.productName ? green : '#B6D8C0'} />
        </Pressable>
        );
      })}
    </View>
  );
}

function QuantityStep({ quantity, setQuantity, unit, setUnit }: { quantity: string; setQuantity: (value: string) => void; unit: string; setUnit: (value: string) => void }) {
  return <View style={styles.stepBody}><ThemedText type="smallBold" style={styles.fieldLabel}>Enter quantity and unit</ThemedText><View style={styles.quantityControl}><Pressable onPress={() => setQuantity(String(Math.max(1, Number(quantity) - 1)))} style={styles.quantityButton}><ThemedText style={styles.quantityButtonText}>−</ThemedText></Pressable><ThemedText style={styles.quantityValue}>{quantity}</ThemedText><Pressable onPress={() => setQuantity(String(Number(quantity) + 1))} style={styles.quantityButton}><ThemedText style={styles.quantityButtonText}>+</ThemedText></Pressable></View><View style={styles.unitRow}>{['kg', 'L', 'packs'].map((item) => <Pressable key={item} onPress={() => setUnit(item)} style={[styles.unitButton, unit === item && styles.unitButtonActive]}><ThemedText type="smallBold" style={unit === item ? styles.segmentTextActive : styles.muted}>{item}</ThemedText></Pressable>)}</View><Field label="Application area (optional)" value="" placeholder="Where did you apply it?" /></View>;
}

function DateStep({ date, setDate, time, setTime }: { date: string; setDate: (value: string) => void; time: string; setTime: (value: string) => void }) {
  const dateOptions = [
    { label: 'Today', value: getDateDaysAgo(0) },
    { label: 'Yesterday', value: getDateDaysAgo(1) },
  ];
  return (
    <View style={styles.stepBody}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>Choose an application date</ThemedText>
      {dateOptions.map(({ label, value }) => (
        <Pressable key={label} onPress={() => setDate(value)} style={[styles.choiceRow, date === value && styles.choiceRowActive]}>
          <MaterialCommunityIcons name="calendar-month-outline" size={19} color={date === value ? '#FFF' : green} />
          <ThemedText type="smallBold" style={date === value ? styles.segmentTextActive : styles.muted}>{label}</ThemedText>
        </Pressable>
      ))}
      <Field label="Or enter date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <ThemedText type="smallBold" style={styles.fieldLabel}>Time of day</ThemedText>
      <View style={styles.timeRow}>
        {['Morning', 'Afternoon', 'Evening'].map((item) => (
          <Pressable key={item} onPress={() => setTime(item)} style={[styles.timeButton, time === item && styles.segmentActive]}>
            <MaterialCommunityIcons name={item === 'Morning' ? 'weather-sunny' : item === 'Afternoon' ? 'white-balance-sunny' : 'weather-night'} size={17} color={time === item ? '#FFF' : green} />
            <ThemedText type="smallBold" style={time === item ? styles.segmentTextActive : styles.muted}>{item}</ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DetailsStep({ reason, setReason }: { reason: string; setReason: (value: string) => void }) {
  const reasons = ['Pest or Insects', 'Plant Disease', 'Weeds', 'Help Plants Grow', 'Other'];
  return <View style={styles.stepBody}><ThemedText type="smallBold" style={styles.fieldLabel}>Choose one option</ThemedText><View style={styles.reasonGrid}>{reasons.map((item, index) => <Pressable key={item} onPress={() => setReason(item)} style={[styles.reasonCard, reason === item && styles.selectedCard]}><MaterialCommunityIcons name={index === 0 ? 'bug-outline' : index === 1 ? 'weather-lightning' : index === 2 ? 'grass' : index === 3 ? 'sprout-outline' : 'dots-horizontal'} size={24} color={reason === item ? green : '#4D8A63'} /><ThemedText type="smallBold" style={styles.reasonText}>{item}</ThemedText></Pressable>)}</View><Pressable style={styles.upload}><MaterialCommunityIcons name="camera-outline" size={23} color={green} /><View><ThemedText type="smallBold">Add photo (optional)</ThemedText><ThemedText type="small" style={styles.muted}>Take or choose a photo</ThemedText></View><MaterialCommunityIcons name="chevron-right" size={20} color={green} /></Pressable><Pressable style={styles.upload}><MaterialCommunityIcons name="microphone-outline" size={23} color={green} /><View><ThemedText type="smallBold">Add voice note (optional)</ThemedText><ThemedText type="small" style={styles.muted}>Tap to record</ThemedText></View><MaterialCommunityIcons name="chevron-right" size={20} color={green} /></Pressable></View>;
}

function ReviewStep({ land, sectors, chemicalType, product, quantity, unit, date, time, reason }: {
  land: TeaLand; sectors: TeaLandSector[]; chemicalType: string; product: string; quantity: string; unit: string; date: string; time: string; reason: string;
}) {
  const sectorDetails = sectors.map((sector) => `${sector.name} (${sector.area} ha)`).join(', ');
  return <View style={styles.reviewCard}><ReviewRow icon="map-marker-outline" label="Tea Land" value={`${land.landName} • ${land.area} hectares`} /><ReviewRow icon="select-group" label="Selected sectors" value={sectorDetails} /><ReviewRow icon="flask-outline" label="Chemical" value={`${chemicalType} • ${product}`} /><ReviewRow icon="scale-balance" label="Amount" value={`${quantity} ${unit}`} /><ReviewRow icon="calendar-month-outline" label="Date" value={`${date} • ${time}`} /><ReviewRow icon="shield-check-outline" label="Reason" value={reason} /></View>;
}

function ReviewRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return <View style={styles.reviewRow}><MaterialCommunityIcons name={icon} size={21} color={green} /><View><ThemedText type="small" style={styles.muted}>{label}</ThemedText><ThemedText type="smallBold">{value}</ThemedText></View></View>;
}

function Field({ label, value, onChangeText, placeholder, suffix, icon }: { label: string; value: string; onChangeText?: (value: string) => void; placeholder?: string; suffix?: string; icon?: IconName }) {
  return <View style={styles.field}><ThemedText type="smallBold" style={styles.fieldLabel}>{label}</ThemedText><View style={styles.inputWrap}>{icon && <MaterialCommunityIcons name={icon} size={20} color="#527568" />}<TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#9AB4A6" style={styles.input} /><ThemedText type="small" style={styles.suffix}>{suffix}</ThemedText></View></View>;
}

function BottomNav({ active }: { active: string }) {
  const items: [IconName, string, () => void][] = [
    ['home', 'Home', () => router.replace('/farmer-dashboard')],
    ['map-outline', 'My Lands', () => router.push('/farmer-my-tea-lands')],
    ['flask-outline', 'Agrochemicals', () => router.push('/farmer-agrochemicals')],
    ['bell-outline', 'Notifications', () => router.push('/farmer-notification')],
    ['account-outline', 'Profile', () => router.push('/farmer-profile')],
  ];
  return <View style={styles.bottomNav}>{items.map(([icon, label, onPress]) => <Pressable key={label} onPress={onPress} style={styles.navItem}><MaterialCommunityIcons name={icon} size={21} color={label === active ? green : '#58776A'} /><ThemedText type="small" style={[styles.navLabel, label === active && styles.navLabelActive]}>{label}</ThemedText></Pressable>)}</View>;
}

function getLocalDateString() {
  return getDateDaysAgo(0);
}

function getDateDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatApplicationDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return value;
  }
  return `${String(day).padStart(2, '0')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]} ${year}`;
}

function countApplicationsThisMonth(applications: AgrochemicalApplication[]) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return applications.filter((application) => application.applicationDate.startsWith(currentMonth)).length;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' },
  backgroundOverlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.72 },
  safeArea: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 18 },
  historyContent: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backButton: { width: 40, height: 42, justifyContent: 'center' },
  headerTitle: { color: '#173F25', fontSize: 19, flex: 1, textAlign: 'center' },
  headerLogo: { width: 36, height: 36 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  stat: { width: '48%', minHeight: 76, borderWidth: 1, borderColor: '#CFE8D5', borderRadius: 14, backgroundColor: '#FBFFFC', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  statIcon: { width: 32, height: 32, borderRadius: 17, backgroundColor: '#DDF6E2', justifyContent: 'center', alignItems: 'center' },
  alertIcon: { backgroundColor: '#FFE3DF' },
  statCopy: { flex: 1 },
  statLabel: { color: '#597467', fontSize: 10, lineHeight: 13 },
  statValue: { color: '#123F2C', fontWeight: '700', fontSize: 18, lineHeight: 23 },
  action: { minHeight: 46, borderWidth: 1, borderColor: '#B8DCC2', borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, marginTop: 8, backgroundColor: '#FAFFFB' },
  primaryAction: { backgroundColor: green, borderColor: green },
  actionText: { color: '#2D5C49', flex: 1 },
  primaryActionText: { color: '#FFF' },
  tipCard: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14, backgroundColor: paleGreen, marginTop: 18, alignItems: 'center' },
  tipCopy: { flex: 1 },
  tipTitle: { color: '#1C5635' },
  tipText: { color: '#5A7868', fontSize: 12, lineHeight: 17 },
  bottomNav: { height: 67, borderTopWidth: 1, borderTopColor: '#DCEDE0', backgroundColor: '#FFF', flexDirection: 'row', justifyContent: 'space-around', paddingTop: 8 },
  navItem: { alignItems: 'center', gap: 2, minWidth: 58 },
  navLabel: { color: '#58776A', fontSize: 10 },
  navLabelActive: { color: green, fontWeight: '700' },
  pressed: { opacity: 0.78 },
  progress: { height: 6, backgroundColor: '#DCEDE0', borderRadius: 3, marginBottom: 24 },
  progressFill: { height: 6, backgroundColor: green, borderRadius: 3 },
  stepBody: { gap: 14, minHeight: 280, flexGrow: 1 },
  fieldLabel: { color: '#315D4A', fontSize: 15, marginBottom: -2 },
  flowMessage: { color: '#527568', fontSize: 13, textAlign: 'center', marginVertical: 14 },
  flowError: { color: '#B42318', fontSize: 13, marginVertical: 10 },
  landCard: { minHeight: 94, borderWidth: 1, borderColor: '#D4E9D9', borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFF' },
  selectedCard: { borderColor: green, backgroundColor: '#F3FFF5' },
  landImage: { width: 72, height: 72, borderRadius: 11, backgroundColor: '#DCEED7', alignItems: 'center', justifyContent: 'center' },
  landCopy: { flex: 1, gap: 4 },
  landName: { color: '#244B39', fontSize: 15 },
  sectorStepSubtitle: { color: '#71867A', fontSize: 13, marginTop: -5 },
  sectorListHeader: { minHeight: 58, borderWidth: 1, borderColor: '#DCE9DF', borderRadius: 13, backgroundColor: '#FFF', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectorListTitle: { color: '#315D4A', fontSize: 14 },
  selectAllButton: { minHeight: 40, borderWidth: 1, borderColor: '#6B9E7C', borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  disabledSelectAll: { opacity: 0.5 },
  selectAllText: { color: '#286341', fontSize: 12 },
  sectorCard: { minHeight: 76, borderWidth: 1, borderColor: '#DFEAE1', borderRadius: 13, backgroundColor: '#FFF', paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 12 },
  selectedSectorCard: { borderColor: green, backgroundColor: '#F3FFF5' },
  lockedSectorCard: { backgroundColor: '#F8FAF8', borderColor: '#E8EEE9' },
  sectorCardCopy: { flex: 1, gap: 6 },
  sectorName: { color: '#263F32', fontSize: 15 },
  sectorArea: { color: '#72887B', fontSize: 13 },
  lockedSectorText: { color: '#93A199' },
  sectorCardTrailing: { alignItems: 'flex-end', justifyContent: 'center', gap: 4 },
  statusBadge: { borderRadius: 11, backgroundColor: '#E5F5E9', paddingHorizontal: 9, paddingVertical: 6 },
  lockedStatusBadge: { backgroundColor: '#F9E8E6' },
  prunedStatusBadge: { backgroundColor: '#E8E9F7' },
  statusText: { color: '#247244', fontSize: 11 },
  lockedStatusText: { color: '#B34B45' },
  selectedSummary: { borderWidth: 1, borderColor: '#D9EADF', borderRadius: 13, backgroundColor: '#EAF7ED', padding: 14, gap: 6 },
  selectedSummaryTitle: { color: '#176333', fontSize: 13 },
  selectedSummaryText: { color: '#71867A', fontSize: 11 },
  productCard: { borderWidth: 1, borderColor: '#D4E9D9', borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF' },
  productIcon: { width: 43, height: 43, borderRadius: 9, backgroundColor: '#DCEED7', alignItems: 'center', justifyContent: 'center' },
  muted: { color: '#6E8B7C', fontSize: 14 },
  sector: { backgroundColor: '#DDF5E1', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  sectorText: { color: green, fontSize: 12 },
  segment: { flexDirection: 'row', gap: 6 },
  segmentItem: { flex: 1, height: 43, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: green, borderColor: green },
  segmentTextActive: { color: '#FFF' },
  quantityControl: { minHeight: 78, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 13, backgroundColor: '#FFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  quantityButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: green, alignItems: 'center', justifyContent: 'center' },
  quantityButtonText: { color: '#FFF', fontSize: 24, lineHeight: 28 },
  quantityValue: { color: '#244B39', fontSize: 30, fontWeight: '700' },
  unitRow: { flexDirection: 'row', gap: 8 },
  unitButton: { flex: 1, minHeight: 48, borderRadius: 11, backgroundColor: '#E8F8EA', alignItems: 'center', justifyContent: 'center' },
  unitButtonActive: { backgroundColor: green },
  choiceRow: { minHeight: 42, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 9, backgroundColor: '#FFF', flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12 },
  choiceRowActive: { backgroundColor: green, borderColor: green },
  timeRow: { flexDirection: 'row', gap: 7 },
  timeButton: { flex: 1, minHeight: 42, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 9, backgroundColor: '#E8F8EA', alignItems: 'center', justifyContent: 'center', gap: 2 },
  reasonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reasonCard: { width: '48%', minHeight: 67, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 10, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 5 },
  reasonText: { color: '#315D4A', fontSize: 10, textAlign: 'center' },
  field: { gap: 5 },
  inputWrap: { minHeight: 54, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 11, backgroundColor: '#FFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  input: { flex: 1, color: '#244B39', fontSize: 15, paddingVertical: 12 },
  suffix: { color: '#527568' },
  notice: { backgroundColor: '#E5F9E4', borderRadius: 9, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noticeText: { color: '#2E6842', fontSize: 12 },
  upload: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#B6DCC1', borderRadius: 9, minHeight: 57, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FAFFFB' },
  reviewCard: { borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 12, backgroundColor: '#FFF', paddingHorizontal: 14, marginBottom: 20 },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E8F2EA' },
  primaryButton: { minHeight: 56, borderRadius: 28, backgroundColor: green, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, marginTop: 12 },
  disabledButton: { opacity: 0.55 },
  primaryButtonText: { color: '#FFF', fontSize: 15 },
  backLink: { alignSelf: 'center', padding: 12 },
  backLinkText: { color: '#467260' },
  searchWrap: { minHeight: 40, borderWidth: 1, borderColor: '#CFE5D5', borderRadius: 10, backgroundColor: '#FAFFFB', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 7, marginBottom: 10 },
  searchInput: { flex: 1, color: '#244B39', fontSize: 13, paddingVertical: 8 },
  chemicalTabs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chemicalTab: { flex: 1, minHeight: 36, borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFFFB' },
  chemicalTabActive: { backgroundColor: green, borderColor: green },
  chemicalTabText: { color: '#527568', fontSize: 12 },
  chemicalTabActiveText: { color: '#FFF', fontSize: 12 },
  chemicalCard: { borderWidth: 1, borderColor: '#CFE8D5', borderRadius: 14, backgroundColor: '#F8FFF9', marginBottom: 9, overflow: 'hidden' },
  chemicalCardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12 },
  chemicalIcon: { width: 42, height: 42, borderRadius: 22, backgroundColor: '#DDF6E2', alignItems: 'center', justifyContent: 'center' },
  chemicalCopy: { flex: 1, gap: 3 },
  chemicalName: { color: '#164B32' },
  chemicalType: { alignSelf: 'flex-start', color: '#147A2D', backgroundColor: '#BDF4B8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, fontSize: 10 },
  chemicalMeta: { color: '#4B7962', fontSize: 11 },
  chemicalDetails: { minHeight: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E4F9E5' },
  chemicalDetailsText: { color: '#2E7950', fontSize: 11 },
  restrictedNotice: { minHeight: 38, borderWidth: 1, borderColor: '#F1A8A3', borderRadius: 9, backgroundColor: '#FFF8F7', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, marginTop: 0 },
  restrictedNoticeText: { color: '#B34B45', fontSize: 12 },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  historyFilter: { width: '48%', gap: 5 },
  historyFilterLabel: { color: '#527568', fontSize: 12 },
  historyFilterValue: { minHeight: 40, borderWidth: 1, borderColor: '#CFE5D5', borderRadius: 9, backgroundColor: '#FAFFFB', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 },
  historyFilterText: { color: '#3A6652', flex: 1, fontSize: 12 },
  applicationCard: { borderWidth: 1, borderColor: '#CFE8D5', borderRadius: 14, backgroundColor: '#F8FFF9', padding: 12, marginBottom: 9 },
  applicationTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  applicationIcon: { width: 39, height: 39, borderRadius: 21, backgroundColor: green, alignItems: 'center', justifyContent: 'center' },
  applicationCopy: { flex: 1, gap: 3 },
  applicationTitle: { color: '#164B32' },
  applicationLand: { color: '#5C806E' },
  applicationInfo: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  applicationMeta: { color: '#4B7962', fontSize: 11, marginRight: 7 },
  applicationStatus: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  verifiedBadge: { color: '#147A2D', backgroundColor: '#BDF4B8' },
  pendingBadge: { color: '#8A6500', backgroundColor: '#FFE68A' },
  rejectedBadge: { color: '#B42318', backgroundColor: '#FEE4E2' },
  applicationActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  historyAction: { flex: 1, minHeight: 32, borderWidth: 1, borderColor: '#BCE6C5', borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4FFF5' },
  historyActionText: { color: '#2E7950', fontSize: 11 },
  success: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  successTitle: { color: '#173F25', textAlign: 'center', marginTop: 16 },
  successText: { color: '#597467', textAlign: 'center', marginTop: 8, marginBottom: 26 },
  referenceCard: { width: '100%', borderWidth: 1, borderColor: '#D1E6D7', borderRadius: 11, backgroundColor: '#FFF', padding: 12, marginBottom: 10 },
  referenceText: { color: '#174B32', marginTop: 3 },
  waitingCard: { width: '100%', borderRadius: 11, backgroundColor: '#F0FAD9', padding: 12, flexDirection: 'row', gap: 9, marginBottom: 20 },
  waitingTitle: { color: '#3E5B1B', marginBottom: 2 },
});
