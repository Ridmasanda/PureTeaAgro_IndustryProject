import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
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
  useCreateVisit,
  useFarmer,
  useFarmerLands,
  useFarmers,
  useFollowUpsDue,
  useUpdateVisit,
  useCompleteFollowUp,
  useVisitProofs,
  useReviewCorrectiveProof,
  useUpcomingVisits,
  useVisits,
  useVisit,
} from '@/hooks/useTeaInspector';
import type { AdviceCategory, Visit as ApiVisit, VisitInput, VisitTime } from '@/services/teaInspector';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Screen = 'visits' | 'record' | 'history' | 'details';
type HomeFilter = 'All Visits' | 'Upcoming' | 'Completed' | 'Follow-up Required';
type HistoryFilter = 'All' | 'Completed' | 'Follow-up Required';
type DatePickerTarget = 'visitDate' | 'visitTime' | 'nextVisitDate' | 'fromDate' | 'toDate';
type FormErrors = Partial<Record<'farmer' | 'land' | 'advice' | 'nextVisitDate' | 'form', string>>;
type DashboardTab = 'Home' | 'Farmers' | 'Visits' | 'Alerts' | 'Profile';

const homeFilters: HomeFilter[] = [
  'All Visits',
  'Upcoming',
  'Completed',
  'Follow-up Required',
];
const historyFilters: HistoryFilter[] = ['All', 'Completed', 'Follow-up Required'];

const adviceCategories: { value: AdviceCategory; label: string; icon: IconName }[] = [
  { value: 'approved_chemicals', label: 'Approved Chemicals', icon: 'flask-outline' },
  { value: 'safe_chemical_application', label: 'Safe Chemical Application', icon: 'shield-check-outline' },
  { value: 'phi_waiting_period', label: 'PHI Harvest Waiting Period', icon: 'calendar-clock-outline' },
  { value: 'fertilizer_use', label: 'Fertilizer Use', icon: 'leaf' },
  { value: 'pest_management', label: 'Pest Management', icon: 'bug-outline' },
  { value: 'other', label: 'Other', icon: 'dots-horizontal' },
];

const tabs: { label: DashboardTab; icon: IconName }[] = [
  { label: 'Home', icon: 'home' },
  { label: 'Farmers', icon: 'account-group-outline' },
  { label: 'Visits', icon: 'calendar-month-outline' },
  { label: 'Alerts', icon: 'bell-outline' },
  { label: 'Profile', icon: 'account-outline' },
];

function dateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDate(value: string | null | undefined): Date {
  if (!value) return new Date();
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(year, month - 1, day);
}

function formatDate(value: string | null): string {
  if (!value) return 'Not scheduled';
  return parseDate(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime(date: Date): VisitTime {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` as VisitTime;
}

function formatTimeDisplay(value: string): string {
  const [hours, minutes] = value.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  return `${String(hours % 12 || 12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

function timeAsDate(value: string | null, baseDate: Date): Date | null {
  if (!value) return null;
  const [hours, minutes] = value.split(':').map(Number);
  const time = new Date(baseDate);
  time.setHours(hours, minutes, 0, 0);
  return time;
}

function formatCategory(category: AdviceCategory): string {
  return adviceCategories.find((item) => item.value === category)?.label ?? 'Other';
}

function visitStatusLabel(visit: ApiVisit, completedLabel: 'Advice Given' | 'Completed' = 'Completed') {
  return visit.status === 'follow_up_required' ? 'Follow-up Required' : completedLabel;
}

function statusStyle(status: string) {
  if (status === 'Completed') return styles.statusCompleted;
  if (status === 'Follow-up Required') return styles.statusFollowUp;
  if (status === 'Upcoming') return styles.statusUpcoming;
  return styles.statusActive;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <View style={[styles.statusBadge, statusStyle(status)]}>
      <ThemedText type="smallBold" style={[styles.statusText, status === 'Follow-up Required' && styles.statusTextFollowUp]}>
        {status}
      </ThemedText>
    </View>
  );
}

function SectionTitle({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <MaterialCommunityIcons name={icon} size={14} color="#087B56" />
      <ThemedText type="smallBold" style={styles.sectionTitle}>{title}</ThemedText>
    </View>
  );
}

function VisitHistoryCard({
  visit,
  onPress,
  compact = false,
  completedLabel = 'Completed',
}: {
  visit: ApiVisit;
  onPress: () => void;
  compact?: boolean;
  completedLabel?: 'Advice Given' | 'Completed';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View visit for ${visit.farmerName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.visitCard, compact && styles.visitCardCompact, pressed && styles.pressed]}>
      <View style={styles.visitAvatar}>
        <MaterialCommunityIcons name="account" size={17} color="#138456" />
      </View>
      <View style={styles.visitCardCopy}>
        <View style={styles.visitCardHeading}>
          <ThemedText type="smallBold" style={styles.visitFarmerName}>{visit.farmerName}</ThemedText>
          <StatusBadge status={visitStatusLabel(visit, completedLabel)} />
        </View>
        <ThemedText type="small" style={styles.visitLandText}>{formatDate(visit.visitDate)} • {visit.landCode}</ThemedText>
        <View style={styles.visitMetaRow}>
          <MaterialCommunityIcons name="map-marker" size={11} color="#22885F" />
          <ThemedText type="small" style={styles.visitAreaText}>{visit.location || 'Location not available'}</ThemedText>
        </View>
        {!compact ? (
          <View style={styles.visitCardFooter}>
            <View style={styles.visitCategoryRow}>
              <MaterialCommunityIcons name="check-circle-outline" size={11} color="#168458" />
              <ThemedText type="small" style={styles.visitCategoryText}>{formatCategory(visit.adviceCategory)}</ThemedText>
            </View>
            <View style={styles.viewVisitButton}>
              <ThemedText type="smallBold" style={styles.viewVisitText}>View Details</ThemedText>
              <MaterialCommunityIcons name="arrow-right" size={11} color="#FFFFFF" />
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function ActionButton({
  icon,
  label,
  primary,
  onPress,
}: {
  icon: IconName;
  label: string;
  primary?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        primary ? styles.actionButtonPrimary : styles.actionButtonSecondary,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.actionIcon, primary && styles.actionIconPrimary]}>
        <MaterialCommunityIcons name={icon} size={15} color={primary ? '#FFFFFF' : '#087B56'} />
      </View>
      <ThemedText type="smallBold" style={[styles.actionLabel, primary && styles.actionLabelPrimary]}>{label}</ThemedText>
      <MaterialCommunityIcons name="chevron-right" size={16} color={primary ? '#D7F3E2' : '#6A8878'} />
    </Pressable>
  );
}

export default function TeaInspectorVisitsScreen() {
  const {
    fullName,
    inspectorId,
    district,
    mobile,
    organization,
    visitId,
    screen: requestedScreen,
    farmerId,
    landId,
  } = useLocalSearchParams<{
    fullName?: string;
    inspectorId?: string;
    district?: string;
    mobile?: string;
    organization?: string;
    visitId?: string;
    screen?: string;
    farmerId?: string;
    landId?: string;
  }>();
  const routeVisitId = Array.isArray(visitId) ? visitId[0] : visitId;
  const routeFarmerId = Array.isArray(farmerId) ? farmerId[0] : farmerId;
  const routeLandId = Array.isArray(landId) ? landId[0] : landId;
  const [screen, setScreen] = useState<Screen>(
    routeVisitId ? 'details' : requestedScreen === 'record' && routeFarmerId ? 'record' : 'visits',
  );
  const [selectedVisitId, setSelectedVisitId] = useState(routeVisitId ?? '');
  const [homeFilter, setHomeFilter] = useState<HomeFilter>('All Visits');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('All');
  const [historySearch, setHistorySearch] = useState('');
  const [debouncedHistorySearch, setDebouncedHistorySearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [fromDate, setFromDate] = useState<Date | null>(null);
  const [toDate, setToDate] = useState<Date | null>(null);
  const [selectedFarmer, setSelectedFarmer] = useState(routeFarmerId ?? '');
  const [selectedLand, setSelectedLand] = useState(routeLandId ?? '');
  const [visitDate, setVisitDate] = useState(() => new Date());
  const [visitTime, setVisitTime] = useState<Date | null>(null);
  const [nextVisitDate, setNextVisitDate] = useState<Date | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<AdviceCategory>('fertilizer_use');
  const [advice, setAdvice] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState(true);
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [proofReviewNote, setProofReviewNote] = useState('');
  const [activePicker, setActivePicker] = useState<DatePickerTarget | null>(null);
  const [farmerSearch, setFarmerSearch] = useState('');
  const [debouncedFarmerSearch, setDebouncedFarmerSearch] = useState('');
  const [showFarmerOptions, setShowFarmerOptions] = useState(false);
  const [showLandOptions, setShowLandOptions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const saveVisitInProgress = useRef(false);

  const selectedVisitQuery = useVisit(selectedVisitId);
  const selectedFarmerQuery = useFarmer(selectedFarmer);
  const selectedLandsQuery = useFarmerLands(selectedFarmer);
  const farmerOptionsQuery = useFarmers({
    search: debouncedFarmerSearch || undefined,
    page: 1,
    pageSize: 20,
  });
  const followUpsQuery = useFollowUpsDue();
  const upcomingVisitsQuery = useUpcomingVisits();
  const homeVisitsQuery = useVisits({
    status: homeFilter === 'Completed'
      ? 'completed'
      : homeFilter === 'Follow-up Required'
        ? 'follow_up_required'
        : 'all',
    page: 1,
    pageSize: 5,
  });
  const historyQuery = useVisits({
    status: historyFilter === 'Completed'
      ? 'completed'
      : historyFilter === 'Follow-up Required'
        ? 'follow_up_required'
        : 'all',
    from: fromDate ? dateOnly(fromDate) : undefined,
    to: toDate ? dateOnly(toDate) : undefined,
    search: debouncedHistorySearch || undefined,
    page: historyPage,
    pageSize: 10,
  });
  const createVisitMutation = useCreateVisit();
  const updateVisitMutation = useUpdateVisit();
  const completeFollowUpMutation = useCompleteFollowUp();
  const proofQuery = useVisitProofs(selectedVisitId);
  const reviewProofMutation = useReviewCorrectiveProof();
  const selectedVisit = selectedVisitQuery.data;
  const selectedLands = selectedLandsQuery.data ?? [];
  const homeVisits = homeFilter === 'Upcoming'
    ? upcomingVisitsQuery.data ?? []
    : homeVisitsQuery.data?.items ?? [];
  const homeQuery = homeFilter === 'Upcoming' ? upcomingVisitsQuery : homeVisitsQuery;
  const isSubmitting = createVisitMutation.isPending || updateVisitMutation.isPending;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedHistorySearch(historySearch.trim()), 400);
    return () => clearTimeout(timer);
  }, [historySearch]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedFarmerSearch(farmerSearch.trim()), 300);
    return () => clearTimeout(timer);
  }, [farmerSearch]);

  const navigateToDashboard = (tab: Exclude<DashboardTab, 'Visits'>) => {
    if (tab === 'Farmers') {
      router.replace({
        pathname: './tea-inspector-farmers',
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
      pathname: './tea-inspector-dashboard',
      params: { tab, fullName, inspectorId, district, mobile, organization },
    });
  };

  const beginNewVisit = () => {
    setEditingVisitId(null);
    setSelectedFarmer('');
    setSelectedLand('');
    setVisitDate(new Date());
    setVisitTime(null);
    setNextVisitDate(null);
    setSelectedCategory('fertilizer_use');
    setAdvice('');
    setFollowUpRequired(true);
    setFormErrors({});
    setScreen('record');
  };

  const openVisit = (visit: ApiVisit) => {
    setSelectedVisitId(visit.id);
    setScreen('details');
  };

  const editVisit = (visit: ApiVisit) => {
    const date = parseDate(visit.visitDate);
    setEditingVisitId(visit.id);
    setSelectedFarmer(visit.farmerId);
    setSelectedLand(visit.teaLandId);
    setVisitDate(date);
    setVisitTime(timeAsDate(visit.visitTime, date));
    setNextVisitDate(visit.nextVisitDate ? parseDate(visit.nextVisitDate) : null);
    setSelectedCategory(visit.adviceCategory);
    setAdvice(visit.adviceText);
    setFollowUpRequired(visit.followUpRequired);
    setFormErrors({});
    setScreen('record');
  };

  const saveVisit = async () => {
    if (saveVisitInProgress.current) return;
    const errors: FormErrors = {};
    if (!selectedFarmer) errors.farmer = 'Choose a farmer.';
    if (!selectedLand) errors.land = 'Choose a tea land.';
    if (!advice.trim()) errors.advice = 'Advice provided is required.';
    if (followUpRequired && (!nextVisitDate || dateOnly(nextVisitDate) <= dateOnly(visitDate))) {
      errors.nextVisitDate = 'Choose a next visit date after the visit date.';
    }

    if (Object.keys(errors).length) {
      setFormErrors(errors);
      return;
    }

    const input: VisitInput = {
      farmerId: selectedFarmer,
      teaLandId: selectedLand,
      visitDate: dateOnly(visitDate),
      adviceCategory: selectedCategory,
      adviceText: advice.trim(),
      followUpRequired,
      nextVisitDate: followUpRequired && nextVisitDate ? dateOnly(nextVisitDate) : undefined,
      visitTime: visitTime ? formatTime(visitTime) : '',
    };

    setFormErrors({});
    const wasEditing = Boolean(editingVisitId);
    saveVisitInProgress.current = true;
    try {
      const savedVisit = editingVisitId
        ? await updateVisitMutation.mutateAsync({ id: editingVisitId, visit: input })
        : await createVisitMutation.mutateAsync(input);
      setEditingVisitId(null);
      setSelectedVisitId(savedVisit.id);
      setScreen('details');
      Alert.alert(
        wasEditing ? 'Visit updated' : 'Visit recorded',
        wasEditing ? 'The visit was updated successfully.' : 'The visit was recorded successfully.',
        [{ text: 'OK' }],
      );
    } catch (error) {
      setFormErrors({
        form: error instanceof Error ? error.message : 'Could not save this visit. Please try again.',
      });
    } finally {
      saveVisitInProgress.current = false;
    }
  };

  const onDatePickerChange = (event: DateTimePickerEvent, value?: Date) => {
    if (event.type === 'dismissed') {
      setActivePicker(null);
      return;
    }
    if (!value || !activePicker) return;

    if (activePicker === 'visitDate') setVisitDate(value);
    if (activePicker === 'visitTime') setVisitTime(value);
    if (activePicker === 'nextVisitDate') setNextVisitDate(value);
    if (activePicker === 'fromDate') {
      setFromDate(value);
      setHistoryPage(1);
    }
    if (activePicker === 'toDate') {
      setToDate(value);
      setHistoryPage(1);
    }
    setActivePicker(null);
  };

  const retryHome = () => {
    void Promise.all([
      homeQuery.refetch(),
      followUpsQuery.refetch(),
      upcomingVisitsQuery.refetch(),
    ]);
  };

  const resetToVisits = () => {
    setScreen('visits');
    setHomeFilter('All Visits');
    setHistoryFilter('All');
    setHistorySearch('');
    setDebouncedHistorySearch('');
    setHistoryPage(1);
  };

  const screenTitle =
    screen === 'history'
      ? 'Visit History'
      : screen === 'details'
        ? 'Visit Details'
        : screen === 'record'
          ? editingVisitId ? 'Edit Visit' : 'Record Visit & Advice'
          : 'Visits';
  const showBack = screen !== 'visits';

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.background}>
      <View pointerEvents="none" style={styles.backgroundWash} />
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => setScreen(screen === 'details' ? 'history' : 'visits')}
            style={styles.backButton}>
            <MaterialCommunityIcons name="chevron-left" size={22} color="#243649" />
          </Pressable>
        ) : null}
        <View style={styles.headerTitleWrap}>
          <ThemedText type="smallBold" style={styles.headerTitle}>{screenTitle}</ThemedText>
          {screen === 'visits' ? (
            <ThemedText type="small" style={styles.headerSubtitle}>Guide farmers and record your visits</ThemedText>
          ) : null}
        </View>
        {screen === 'record' ? (
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={saveVisit}
            style={[styles.saveHeaderButton, isSubmitting && styles.disabledButton]}>
            <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" />
            <ThemedText type="smallBold" style={styles.saveHeaderText}>
              {isSubmitting ? 'Saving...' : editingVisitId ? 'Update' : 'Save'}
            </ThemedText>
          </Pressable>
        ) : (
          <View style={styles.headerLogo}>
            <MaterialCommunityIcons name="leaf" size={13} color="#07815A" />
            <ThemedText type="smallBold" style={styles.headerLogoText}>PureTeaAgro</ThemedText>
          </View>
        )}
        </View>

        <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {screen === 'visits' ? (
          <View style={styles.homeContent}>
            <ActionButton
              icon="calendar-plus"
              label="Record New Visit"
              primary
              onPress={beginNewVisit}
            />
            <ActionButton
              icon="clipboard-list-outline"
              label="View Visit History"
              onPress={() => setScreen('history')}
            />

            <View style={styles.sectionHeading}>
              <SectionTitle icon="account-clock-outline" title="Follow-ups Due" />
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setHistoryFilter('Follow-up Required');
                  setHistoryPage(1);
                  setScreen('history');
                }}>
                <ThemedText type="smallBold" style={styles.viewAllText}>View All</ThemedText>
              </Pressable>
            </View>
            <View style={styles.cardsList}>
              {followUpsQuery.isLoading ? (
                <View style={styles.emptyState}><ActivityIndicator size="small" color="#087B56" /></View>
              ) : followUpsQuery.isError ? (
                <View style={styles.inlineError}>
                  <ThemedText type="small" style={styles.inlineErrorText}>
                    {followUpsQuery.error instanceof Error
                      ? followUpsQuery.error.message
                      : 'Could not load follow-ups.'}
                  </ThemedText>
                  <Pressable accessibilityRole="button" onPress={() => { void followUpsQuery.refetch(); }}>
                    <ThemedText type="smallBold" style={styles.viewAllText}>Retry</ThemedText>
                  </Pressable>
                </View>
              ) : followUpsQuery.data?.length ? (
                followUpsQuery.data.slice(0, 2).map((visit) => (
                  <Pressable
                    accessibilityRole="button"
                    key={visit.id}
                    onPress={() => openVisit(visit)}
                    style={({ pressed }) => [styles.visitCard, styles.visitCardCompact, pressed && styles.pressed]}>
                    <View style={styles.visitAvatar}>
                      <MaterialCommunityIcons name="account-clock-outline" size={15} color="#138456" />
                    </View>
                    <View style={styles.visitCardCopy}>
                      <View style={styles.visitCardHeading}>
                        <ThemedText type="smallBold" style={styles.visitFarmerName}>{visit.farmerName}</ThemedText>
                        <StatusBadge status="Follow-up Required" />
                      </View>
                      <ThemedText type="small" style={styles.visitLandText}>
                        {visit.landCode} · Next visit {formatDate(visit.nextVisitDate)}
                      </ThemedText>
                      <ThemedText numberOfLines={2} type="small" style={styles.visitAreaText}>
                        {visit.adviceText}
                      </ThemedText>
                    </View>
                  </Pressable>
                ))
              ) : (
                <View style={styles.emptyState}>
                  <ThemedText type="small" style={styles.emptyStateText}>No follow-ups due.</ThemedText>
                </View>
              )}
            </View>

            <View style={styles.sectionHeading}>
              <SectionTitle icon="clipboard-text-clock-outline" title="Recent Visits" />
            </View>
            <View style={styles.statusFilters}>
              {homeFilters.map((status) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: homeFilter === status }}
                  key={status}
                  onPress={() => setHomeFilter(status)}
                  style={[styles.statusFilter, homeFilter === status && styles.statusFilterSelected]}>
                  <ThemedText type="smallBold" style={[styles.statusFilterText, homeFilter === status && styles.statusFilterTextSelected]}>
                    {status === 'Follow-up Required' ? 'Follow-up' : status}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
            <View style={styles.cardsList}>
              {homeQuery.isLoading ? (
                <View style={styles.emptyState}><ActivityIndicator size="small" color="#087B56" /></View>
              ) : homeQuery.isError ? (
                <View style={styles.inlineError}>
                  <ThemedText type="small" style={styles.inlineErrorText}>
                    {homeQuery.error instanceof Error ? homeQuery.error.message : 'Could not load visits.'}
                  </ThemedText>
                  <Pressable accessibilityRole="button" onPress={retryHome}>
                    <ThemedText type="smallBold" style={styles.viewAllText}>Retry</ThemedText>
                  </Pressable>
                </View>
              ) : homeVisits.length ? (
                homeVisits.slice(0, 5).map((visit) => (
                  <VisitHistoryCard
                    key={visit.id}
                    visit={visit}
                    completedLabel="Advice Given"
                    onPress={() => openVisit(visit)}
                  />
                ))
              ) : (
                <View style={styles.emptyState}>
                  <ThemedText type="small" style={styles.emptyStateText}>No visits found.</ThemedText>
                </View>
              )}
            </View>
          </View>
        ) : null}

        {screen === 'record' ? (
          <View style={styles.formContent}>
            <FormSelect
              icon="account"
              label="FARMER"
              placeholder="Search by name or ID"
              value={selectedFarmerQuery.data?.name ?? (selectedFarmer ? 'Loading farmer...' : '')}
              expanded={showFarmerOptions}
              onPress={() => setShowFarmerOptions((current) => !current)}
            />
            {selectedFarmer && selectedFarmerQuery.isError ? (
              <View style={styles.inlineError}>
                <ThemedText type="small" style={styles.inlineErrorText}>
                  {selectedFarmerQuery.error instanceof Error
                    ? selectedFarmerQuery.error.message
                    : 'Could not load the selected farmer.'}
                </ThemedText>
                <Pressable accessibilityRole="button" onPress={() => { void selectedFarmerQuery.refetch(); }}>
                  <ThemedText type="smallBold" style={styles.viewAllText}>Retry</ThemedText>
                </Pressable>
              </View>
            ) : null}
            {showFarmerOptions ? (
              <View style={styles.optionList}>
                <TextInput
                  accessibilityLabel="Search farmers by name or ID"
                  placeholder="Search farmers by name or ID"
                  placeholderTextColor="#84918F"
                  value={farmerSearch}
                  onChangeText={setFarmerSearch}
                  style={styles.farmerPickerSearch}
                />
                {farmerOptionsQuery.isLoading ? (
                  <View style={styles.emptyState}><ActivityIndicator size="small" color="#087B56" /></View>
                ) : null}
                {farmerOptionsQuery.isError ? (
                  <View style={styles.inlineError}>
                    <ThemedText type="small" style={styles.inlineErrorText}>
                      {farmerOptionsQuery.error instanceof Error
                        ? farmerOptionsQuery.error.message
                        : 'Could not load farmers.'}
                    </ThemedText>
                    <Pressable accessibilityRole="button" onPress={() => { void farmerOptionsQuery.refetch(); }}>
                      <ThemedText type="smallBold" style={styles.viewAllText}>Retry</ThemedText>
                    </Pressable>
                  </View>
                ) : null}
                {farmerOptionsQuery.data?.items.map((farmer) => (
                  <Pressable
                    accessibilityRole="button"
                    key={farmer.id}
                    onPress={() => {
                      setSelectedFarmer(farmer.id);
                      setSelectedLand(farmer.id === routeFarmerId ? routeLandId ?? '' : '');
                      setShowFarmerOptions(false);
                      setFarmerSearch('');
                      setFormErrors((current) => ({ ...current, farmer: undefined, land: undefined }));
                    }}
                    style={styles.selectOption}>
                    <ThemedText type="smallBold" style={styles.selectOptionTitle}>{farmer.name}</ThemedText>
                    <ThemedText type="small" style={styles.selectOptionMeta}>
                      {farmer.farmerCode || farmer.id} · {farmer.village || 'Location unavailable'}
                    </ThemedText>
                  </Pressable>
                ))}
                {!farmerOptionsQuery.isLoading && !farmerOptionsQuery.isError
                  && !farmerOptionsQuery.data?.items.length ? (
                    <ThemedText type="small" style={styles.emptyStateText}>No farmers found.</ThemedText>
                  ) : null}
              </View>
            ) : null}

            <FormSelect
              icon="sprout"
              label="TEA LAND"
              placeholder={selectedFarmer ? 'Select tea land' : 'Choose a farmer first'}
              value={
                selectedLands.find((land) => land.id === selectedLand)?.landCode ?? ''
              }
              expanded={showLandOptions}
              disabled={!selectedFarmer || selectedLandsQuery.isLoading}
              onPress={() => setShowLandOptions((current) => !current)}
            />
            {selectedFarmer && selectedLandsQuery.isError ? (
              <View style={styles.inlineError}>
                <ThemedText type="small" style={styles.inlineErrorText}>
                  {selectedLandsQuery.error instanceof Error
                    ? selectedLandsQuery.error.message
                    : 'Could not load tea lands.'}
                </ThemedText>
                <Pressable accessibilityRole="button" onPress={() => { void selectedLandsQuery.refetch(); }}>
                  <ThemedText type="smallBold" style={styles.viewAllText}>Retry</ThemedText>
                </Pressable>
              </View>
            ) : null}
            {showLandOptions && selectedFarmer ? (
              <View style={styles.optionList}>
                {selectedLands.map((land) => (
                  <Pressable
                    accessibilityRole="button"
                    key={land.id}
                    onPress={() => {
                      setSelectedLand(land.id);
                      setShowLandOptions(false);
                      setFormErrors((current) => ({ ...current, land: undefined }));
                    }}
                    style={styles.selectOption}>
                    <ThemedText type="smallBold" style={styles.selectOptionTitle}>{land.landCode}</ThemedText>
                    <ThemedText type="small" style={styles.selectOptionMeta}>
                      {land.location || 'Location not available'}
                    </ThemedText>
                  </Pressable>
                ))}
                {!selectedLandsQuery.isLoading && !selectedLands.length ? (
                  <ThemedText type="small" style={styles.emptyStateText}>No tea lands found.</ThemedText>
                ) : null}
              </View>
            ) : null}
            {formErrors.farmer ? <ThemedText type="small" style={styles.inlineErrorText}>{formErrors.farmer}</ThemedText> : null}
            {formErrors.land ? <ThemedText type="small" style={styles.inlineErrorText}>{formErrors.land}</ThemedText> : null}

            <DateField
              label="VISIT DATE"
              icon="calendar-month-outline"
              value={formatDate(dateOnly(visitDate))}
              onPress={() => setActivePicker('visitDate')}
            />
            <DateField
              label="VISIT TIME (OPTIONAL)"
              icon="clock-outline"
              value={visitTime ? formatTime(visitTime) : 'Not set'}
              onPress={() => setActivePicker('visitTime')}
              onClear={visitTime ? () => setVisitTime(null) : undefined}
            />
            {activePicker === 'visitDate' || activePicker === 'visitTime' ? (
              <DateTimePicker
                value={activePicker === 'visitTime' ? visitTime ?? visitDate : visitDate}
                mode={activePicker === 'visitTime' ? 'time' : 'date'}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={onDatePickerChange}
              />
            ) : null}

            <View style={styles.categorySection}>
              <ThemedText type="smallBold" style={styles.formLabel}>ADVICE CATEGORY</ThemedText>
              <View style={styles.categoryGrid}>
                {adviceCategories.map((category) => {
                  const selected = selectedCategory === category.value;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={category.value}
                      onPress={() => setSelectedCategory(category.value)}
                      style={[styles.categoryCard, selected && styles.categoryCardSelected]}>
                      <MaterialCommunityIcons name={category.icon} size={16} color={selected ? '#087B56' : '#3884A0'} />
                      <ThemedText type="smallBold" style={[styles.categoryText, selected && styles.categoryTextSelected]}>
                        {category.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.adviceSection}>
              <ThemedText type="smallBold" style={styles.formLabel}>ADVICE PROVIDED</ThemedText>
              <TextInput
                accessibilityLabel="Advice provided"
                multiline
                numberOfLines={4}
                placeholder="Write the advice given to the farmer..."
                placeholderTextColor="#899995"
                textAlignVertical="top"
                value={advice}
                onChangeText={(value) => {
                  setAdvice(value);
                  setFormErrors((current) => ({ ...current, advice: undefined, form: undefined }));
                }}
                style={styles.adviceInput}
              />
              {formErrors.advice ? (
                <ThemedText type="small" style={styles.inlineErrorText}>{formErrors.advice}</ThemedText>
              ) : null}
            </View>

            <View style={styles.followUpSection}>
              <ThemedText type="smallBold" style={styles.formLabel}>FOLLOW-UP REQUIRED?</ThemedText>
              <View style={styles.followUpButtons}>
                {[true, false].map((required) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: followUpRequired === required }}
                    key={String(required)}
                    onPress={() => {
                      setFollowUpRequired(required);
                      if (!required) setNextVisitDate(null);
                      setFormErrors((current) => ({ ...current, nextVisitDate: undefined }));
                    }}
                    style={[styles.followUpButton, followUpRequired === required && styles.followUpButtonSelected]}>
                    <ThemedText type="smallBold" style={[styles.followUpButtonText, followUpRequired === required && styles.followUpButtonTextSelected]}>
                      {required ? 'Yes' : 'No'}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
            {followUpRequired ? (
              <>
                <DateField
                  label="NEXT VISIT DATE"
                  icon="calendar-alert"
                  value={nextVisitDate ? formatDate(dateOnly(nextVisitDate)) : 'Select next visit date'}
                  onPress={() => setActivePicker('nextVisitDate')}
                  error={formErrors.nextVisitDate}
                />
                {activePicker === 'nextVisitDate' ? (
                  <DateTimePicker
                    value={nextVisitDate ?? visitDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    minimumDate={new Date(visitDate.getFullYear(), visitDate.getMonth(), visitDate.getDate() + 1)}
                    onChange={onDatePickerChange}
                  />
                ) : null}
              </>
            ) : null}
            {formErrors.form ? <ThemedText type="small" style={styles.inlineErrorText}>{formErrors.form}</ThemedText> : null}
            <View style={styles.formActions}>
              <Pressable accessibilityRole="button" onPress={resetToVisits} style={styles.cancelButton}>
                <ThemedText type="smallBold" style={styles.cancelButtonText}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!selectedFarmer || isSubmitting}
                onPress={saveVisit}
                style={({ pressed }) => [
                  styles.saveVisitButton,
                  (!selectedFarmer || isSubmitting) && styles.disabledButton,
                  pressed && styles.pressed,
                ]}>
                <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />
                <ThemedText type="smallBold" style={styles.saveVisitText}>
                  {isSubmitting ? 'Saving...' : editingVisitId ? 'Update Visit' : 'Save Visit'}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        ) : null}

        {screen === 'history' ? (
          <View style={styles.historyContent}>
            <View style={styles.historySearchRow}>
              <View style={styles.historySearch}>
                <MaterialCommunityIcons name="magnify" size={16} color="#82908E" />
                <TextInput
                  accessibilityLabel="Search visit history"
                  placeholder="Search by farmer name or ID"
                  placeholderTextColor="#84918F"
                  value={historySearch}
                  onChangeText={(value) => {
                    setHistorySearch(value);
                    setHistoryPage(1);
                  }}
                  style={styles.historySearchInput}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Toggle visit filters"
                onPress={() => setShowFilters((current) => !current)}
                style={styles.filterButton}>
                <MaterialCommunityIcons name="tune-variant" size={16} color="#168256" />
              </Pressable>
            </View>
            {showFilters ? (
              <View style={styles.historyFilterPanel}>
                <ThemedText type="smallBold" style={styles.formLabel}>FILTER VISITS BY DATE</ThemedText>
                <View style={styles.dateRangeButtons}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setActivePicker('fromDate')}
                    style={styles.dateRange}>
                    <MaterialCommunityIcons name="calendar-month-outline" size={14} color="#168256" />
                    <ThemedText type="small" style={styles.dateRangeText}>
                      {fromDate ? `From ${formatDate(dateOnly(fromDate))}` : 'From date'}
                    </ThemedText>
                    <MaterialCommunityIcons name="chevron-down" size={15} color="#74857F" />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setActivePicker('toDate')}
                    style={styles.dateRange}>
                    <MaterialCommunityIcons name="calendar-month-outline" size={14} color="#168256" />
                    <ThemedText type="small" style={styles.dateRangeText}>
                      {toDate ? `To ${formatDate(dateOnly(toDate))}` : 'To date'}
                    </ThemedText>
                    <MaterialCommunityIcons name="chevron-down" size={15} color="#74857F" />
                  </Pressable>
                  {fromDate || toDate ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setFromDate(null);
                        setToDate(null);
                        setHistoryPage(1);
                      }}
                      style={styles.clearDateButton}>
                      <ThemedText type="smallBold" style={styles.viewAllText}>Clear dates</ThemedText>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
            <View style={styles.statusFilters}>
              {historyFilters.map((filter) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: historyFilter === filter }}
                  key={filter}
                  onPress={() => {
                    setHistoryFilter(filter);
                    setHistoryPage(1);
                  }}
                  style={[styles.statusFilter, historyFilter === filter && styles.statusFilterSelected]}>
                  <ThemedText type="smallBold" style={[styles.statusFilterText, historyFilter === filter && styles.statusFilterTextSelected]}>
                    {filter === 'Follow-up Required' ? 'Follow-up' : filter}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
            {activePicker === 'fromDate' || activePicker === 'toDate' ? (
              <DateTimePicker
                value={
                  activePicker === 'fromDate'
                    ? fromDate ?? new Date()
                    : toDate ?? fromDate ?? new Date()
                }
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={activePicker === 'toDate' ? fromDate ?? undefined : undefined}
                maximumDate={activePicker === 'fromDate' ? toDate ?? undefined : undefined}
                onChange={onDatePickerChange}
              />
            ) : null}
            <View style={styles.cardsList}>
              {historyQuery.isLoading ? (
                <View style={styles.emptyState}><ActivityIndicator size="small" color="#087B56" /></View>
              ) : historyQuery.isError ? (
                <View style={styles.inlineError}>
                  <ThemedText type="small" style={styles.inlineErrorText}>
                    {historyQuery.error instanceof Error
                      ? historyQuery.error.message
                      : 'Could not load visit history.'}
                  </ThemedText>
                  <Pressable accessibilityRole="button" onPress={() => { void historyQuery.refetch(); }}>
                    <ThemedText type="smallBold" style={styles.viewAllText}>Retry</ThemedText>
                  </Pressable>
                </View>
              ) : historyQuery.data?.items.length ? (
                historyQuery.data.items.map((visit) => (
                  <VisitHistoryCard key={visit.id} visit={visit} onPress={() => openVisit(visit)} />
                ))
              ) : (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="clipboard-search-outline" size={28} color="#83A194" />
                  <ThemedText type="small" style={styles.emptyStateText}>No visits match your search.</ThemedText>
                </View>
              )}
            </View>
            {historyQuery.data ? (
              <View style={styles.paginationRow}>
                <ThemedText type="small" style={styles.paginationText}>
                  {historyQuery.data.total} visits · Page {historyPage} of {Math.max(1, Math.ceil(historyQuery.data.total / 10))}
                </ThemedText>
                <View style={styles.paginationButtons}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={historyPage <= 1}
                    onPress={() => setHistoryPage((page) => Math.max(1, page - 1))}
                    style={[styles.pageButton, historyPage <= 1 && styles.disabledButton]}>
                    <ThemedText type="smallBold" style={styles.pageButtonText}>Previous</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={historyPage >= Math.ceil(historyQuery.data.total / 10)}
                    onPress={() => setHistoryPage((page) => page + 1)}
                    style={[styles.pageButton, historyPage >= Math.ceil(historyQuery.data.total / 10) && styles.disabledButton]}>
                    <ThemedText type="smallBold" style={styles.pageButtonText}>Next</ThemedText>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {screen === 'details' && selectedVisitQuery.isLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="small" color="#087B56" />
          </View>
        ) : null}
        {screen === 'details' && selectedVisitQuery.isError ? (
          <View style={styles.emptyState}>
            <ThemedText type="small" style={styles.emptyStateText}>
              {selectedVisitQuery.error instanceof Error
                ? selectedVisitQuery.error.message
                : 'Could not load visit details.'}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => { void selectedVisitQuery.refetch(); }}
              style={styles.viewVisitButton}>
              <ThemedText type="smallBold" style={styles.viewVisitText}>Retry</ThemedText>
              <MaterialCommunityIcons name="refresh" size={11} color="#FFFFFF" />
            </Pressable>
          </View>
        ) : null}
        {screen === 'details' && selectedVisit ? (
          <View style={styles.detailsContent}>
            <View style={styles.visitIdRow}>
              <ThemedText type="smallBold" style={styles.visitIdText}>{selectedVisit.visitCode}</ThemedText>
              <StatusBadge status={visitStatusLabel(selectedVisit)} />
            </View>
            <View style={styles.detailFarmerCard}>
              <View style={styles.detailAvatar}>
                <MaterialCommunityIcons name="account" size={19} color="#168458" />
              </View>
              <View style={styles.detailFarmerCopy}>
                <ThemedText type="smallBold" style={styles.detailFarmerName}>{selectedVisit.farmerName}</ThemedText>
                <ThemedText type="small" style={styles.detailMeta}>
                  Farmer ID: {selectedVisit.farmerCode || selectedVisit.farmerId} · {selectedVisit.landCode}
                </ThemedText>
                <View style={styles.visitMetaRow}>
                  <MaterialCommunityIcons name="map-marker" size={11} color="#22885F" />
                  <ThemedText type="small" style={styles.detailMeta}>
                    {selectedVisit.location || 'Location not available'}
                  </ThemedText>
                </View>
              </View>
            </View>

            <DetailRow icon="calendar-month-outline" label="Visit Date" value={formatDate(selectedVisit.visitDate)} />
            {selectedVisit.visitTime ? (
              <DetailRow icon="clock-outline" label="Visit Time" value={formatTimeDisplay(selectedVisit.visitTime)} />
            ) : null}
            <DetailRow icon="sprout" label="Advice Category" value={formatCategory(selectedVisit.adviceCategory)} />
            <DetailRow icon="text-box-check-outline" label="Advice Provided" value={selectedVisit.adviceText} />
            <DetailRow
              icon="calendar-alert"
              label="Follow-up Required"
              value={selectedVisit.followUpRequired ? 'Yes' : 'No'}
              trailing={selectedVisit.followUpRequired ? formatDate(selectedVisit.nextVisitDate) : undefined}
            />
            <View style={styles.recordStatusRow}>
              <MaterialCommunityIcons name="check-circle-outline" size={14} color="#168458" />
              <ThemedText type="small" style={styles.recordStatusLabel}>Record Status</ThemedText>
              <View style={styles.submittedBadge}>
                <ThemedText type="smallBold" style={styles.submittedText}>{selectedVisit.recordStatus}</ThemedText>
              </View>
            </View>
            {selectedVisit.followUpRequired && selectedVisit.nextVisitDate ? (
              <View style={styles.reminderCard}>
                <View style={styles.reminderIcon}>
                  <MaterialCommunityIcons name="bell-outline" size={15} color="#168458" />
                </View>
                <View style={styles.reminderCopy}>
                  <ThemedText type="smallBold" style={styles.reminderTitle}>Follow-up reminder</ThemedText>
                  <ThemedText type="small" style={styles.reminderDate}>
                    Next visit scheduled for {formatDate(selectedVisit.nextVisitDate)}
                  </ThemedText>
                </View>
              </View>
            ) : null}
            {selectedVisit.followUpRequired ? (
              <View style={styles.proofReviewCard}>
                <ThemedText type="smallBold" style={styles.proofReviewTitle}>Corrective Proof</ThemedText>
                {proofQuery.isLoading ? (
                  <ActivityIndicator size="small" color="#087B56" />
                ) : proofQuery.data?.length ? (
                  proofQuery.data.map((proof) => (
                    <View key={proof.id} style={styles.proofItem}>
                      <ThemedText type="small" style={styles.proofMeta}>
                        {proof.fileName || proof.proofUrl || 'Proof submitted'} · {proof.status}
                      </ThemedText>
                      {proof.note ? (
                        <ThemedText type="small" style={styles.proofMeta}>{proof.note}</ThemedText>
                      ) : null}
                      {proof.status === 'pending' ? (
                        <>
                          <TextInput
                            accessibilityLabel="Proof review note"
                            value={proofReviewNote}
                            onChangeText={setProofReviewNote}
                            placeholder="Review note"
                            placeholderTextColor="#91A79A"
                            style={styles.proofReviewInput}
                          />
                          <View style={styles.proofReviewActions}>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => {
                                if (!proofReviewNote.trim()) {
                                  Alert.alert('Review note required', 'Enter a note for the proof review.');
                                  return;
                                }
                                void reviewProofMutation.mutateAsync({
                                  proofId: proof.id,
                                  visitId: selectedVisit.id,
                                  status: 'accepted',
                                  reviewerNote: proofReviewNote.trim(),
                                }).then(() => {
                                  setProofReviewNote('');
                                  Alert.alert('Proof accepted', 'The follow-up is now closed.');
                                });
                              }}
                              style={styles.proofAcceptButton}>
                              <ThemedText type="smallBold" style={styles.proofAcceptText}>Accept</ThemedText>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => {
                                if (!proofReviewNote.trim()) {
                                  Alert.alert('Review note required', 'Enter a reason for rejection.');
                                  return;
                                }
                                void reviewProofMutation.mutateAsync({
                                  proofId: proof.id,
                                  visitId: selectedVisit.id,
                                  status: 'rejected',
                                  reviewerNote: proofReviewNote.trim(),
                                }).then(() => {
                                  setProofReviewNote('');
                                  Alert.alert('Proof rejected', 'The follow-up remains open.');
                                });
                              }}
                              style={styles.proofRejectButton}>
                              <ThemedText type="smallBold" style={styles.proofRejectText}>Reject</ThemedText>
                            </Pressable>
                          </View>
                        </>
                      ) : (
                        proof.reviewerNote ? (
                          <ThemedText type="small" style={styles.proofMeta}>Review: {proof.reviewerNote}</ThemedText>
                        ) : null
                      )}
                    </View>
                  ))
                ) : (
                  <ThemedText type="small" style={styles.proofMeta}>No corrective proof submitted.</ThemedText>
                )}
                <Pressable
                  accessibilityRole="button"
                  disabled={completeFollowUpMutation.isPending}
                  onPress={() => {
                    void completeFollowUpMutation.mutateAsync({
                      id: selectedVisit.id,
                      adviceText: selectedVisit.adviceText,
                    }).then(() => Alert.alert('Follow-up completed', 'The follow-up was marked completed.'));
                  }}
                  style={styles.completeFollowUpButton}>
                  <ThemedText type="smallBold" style={styles.completeFollowUpText}>
                    {completeFollowUpMutation.isPending ? 'Completing...' : 'Mark Follow-up Completed'}
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({
                pathname: './tea-inspector-farmers',
                params: { fullName, inspectorId, district, mobile, organization, farmerId: selectedVisit.farmerId },
              })}
              style={styles.viewFarmerButton}>
              <MaterialCommunityIcons name="account-outline" size={13} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.viewFarmerText}>View Farmer Details</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => editVisit(selectedVisit)}
              style={styles.editVisitButton}>
              <MaterialCommunityIcons name="pencil-outline" size={13} color="#4F675C" />
              <ThemedText type="smallBold" style={styles.editVisitText}>Edit Visit</ThemedText>
            </Pressable>
          </View>
        ) : null}
        </ScrollView>

        <View style={styles.bottomBar}>
        {tabs.map(({ label, icon }) => {
          const selected = label === 'Visits';
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
              key={label}
              onPress={() => {
                if (selected) resetToVisits();
                else navigateToDashboard(label);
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

function DateField({
  icon,
  label,
  value,
  onPress,
  onClear,
  error,
}: {
  icon: IconName;
  label: string;
  value: string;
  onPress: () => void;
  onClear?: () => void;
  error?: string;
}) {
  return (
    <View>
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.dateField}>
        <View style={styles.formFieldLabel}>
          <MaterialCommunityIcons name={icon} size={13} color="#138454" />
          <ThemedText type="smallBold" style={styles.formLabel}>{label}</ThemedText>
        </View>
        <View style={styles.dateFieldValue}>
          <ThemedText type="small" style={styles.dateInput}>{value}</ThemedText>
          {onClear ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label.toLowerCase()}`}
              onPress={(event) => {
                event.stopPropagation();
                onClear();
              }}
              hitSlop={8}>
              <MaterialCommunityIcons name="close-circle" size={16} color="#82908E" />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
      {error ? <ThemedText type="small" style={styles.inlineErrorText}>{error}</ThemedText> : null}
    </View>
  );
}

function FormSelect({
  icon,
  label,
  placeholder,
  value,
  expanded,
  disabled = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  expanded: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.formSelect, disabled && styles.disabledFormSelect]}>
      <View style={styles.formSelectTop}>
        <MaterialCommunityIcons name={icon} size={13} color="#168458" />
        <ThemedText type="smallBold" style={styles.formLabel}>{label}</ThemedText>
      </View>
      <View style={styles.formSelectValue}>
        <ThemedText type="small" style={[styles.formPlaceholder, value && styles.formValue]}>{value || placeholder}</ThemedText>
        <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color="#7A8A85" />
      </View>
    </Pressable>
  );
}

function DetailRow({
  icon,
  label,
  value,
  trailing,
}: {
  icon: IconName;
  label: string;
  value: string;
  trailing?: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailRowHeading}>
        <MaterialCommunityIcons name={icon} size={13} color="#168458" />
        <ThemedText type="small" style={styles.detailRowLabel}>{label}</ThemedText>
      </View>
      <View style={styles.detailRowValues}>
        <ThemedText type="smallBold" style={styles.detailRowValue}>{value}</ThemedText>
        {trailing ? <ThemedText type="small" style={styles.detailRowTrailing}>{trailing}</ThemedText> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  backgroundWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.46)',
  },
  container: {
    flex: 1,
  },
  header: {
    height: 56,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E8EDF0',
    backgroundColor: 'rgba(255,255,255,0.88)',
    gap: 5,
  },
  backButton: {
    width: 25,
    height: 36,
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    color: '#1F352B',
    fontSize: 14,
    lineHeight: 19,
  },
  headerSubtitle: {
    color: '#688273',
    fontSize: 8,
    lineHeight: 11,
  },
  headerLogo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  headerLogoText: {
    color: '#168458',
    fontSize: 8,
  },
  saveHeaderButton: {
    minHeight: 24,
    borderRadius: 7,
    backgroundColor: '#087B56',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 3,
  },
  saveHeaderText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 16,
  },
  homeContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
  },
  actionButton: {
    minHeight: 38,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 7,
    marginBottom: 7,
  },
  actionButtonPrimary: {
    backgroundColor: '#07804D',
  },
  actionButtonSecondary: {
    backgroundColor: '#E9F7EF',
    borderWidth: 1,
    borderColor: '#D3EDDE',
  },
  actionIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#D4F0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconPrimary: {
    backgroundColor: 'rgba(255,255,255,0.17)',
  },
  actionLabel: {
    flex: 1,
    color: '#1A6244',
    fontSize: 9,
  },
  actionLabelPrimary: {
    color: '#FFFFFF',
  },
  sectionHeading: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
    marginBottom: 4,
  },
  sectionTitleRow: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sectionTitle: {
    color: '#2D3D4E',
    fontSize: 10,
    lineHeight: 14,
  },
  viewAllText: {
    color: '#087B56',
    fontSize: 8,
  },
  cardsList: {
    gap: 6,
  },
  visitCard: {
    minHeight: 69,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E5EDE8',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 7,
    gap: 6,
  },
  visitCardCompact: {
    minHeight: 46,
    paddingVertical: 6,
  },
  visitAvatar: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#DFF4E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visitCardCopy: {
    flex: 1,
    gap: 2,
  },
  visitCardHeading: {
    minHeight: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },
  visitFarmerName: {
    color: '#283949',
    fontSize: 9,
    lineHeight: 12,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
    backgroundColor: '#E0F5E9',
  },
  statusCompleted: {
    backgroundColor: '#DFF5E8',
  },
  statusFollowUp: {
    backgroundColor: '#FFF1D8',
  },
  statusUpcoming: {
    backgroundColor: '#EAF1FB',
  },
  statusActive: {
    backgroundColor: '#E1F5E8',
  },
  statusText: {
    color: '#168454',
    fontSize: 7,
    lineHeight: 9,
  },
  statusTextFollowUp: {
    color: '#C77A15',
  },
  visitLandText: {
    color: '#73828E',
    fontSize: 7,
    lineHeight: 10,
  },
  visitMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  visitAreaText: {
    color: '#63796D',
    fontSize: 7,
    lineHeight: 10,
  },
  visitCardFooter: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  visitCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  visitCategoryText: {
    color: '#73828E',
    fontSize: 7,
    lineHeight: 10,
  },
  viewVisitButton: {
    minHeight: 18,
    borderRadius: 5,
    backgroundColor: '#087B56',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 3,
  },
  viewVisitText: {
    color: '#FFFFFF',
    fontSize: 7,
    lineHeight: 10,
  },
  statusFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  statusFilter: {
    minHeight: 19,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2EAE5',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusFilterSelected: {
    backgroundColor: '#087B56',
    borderColor: '#087B56',
  },
  statusFilterText: {
    color: '#60756A',
    fontSize: 7,
    lineHeight: 10,
  },
  statusFilterTextSelected: {
    color: '#FFFFFF',
  },
  formContent: {
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 7,
  },
  formSelect: {
    minHeight: 46,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E4ECE7',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  disabledFormSelect: {
    opacity: 0.55,
  },
  formSelectTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  formLabel: {
    color: '#687A72',
    fontSize: 7,
    lineHeight: 10,
    letterSpacing: 0.4,
  },
  formSelectValue: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  formPlaceholder: {
    color: '#9AA6A2',
    fontSize: 8,
    lineHeight: 11,
  },
  formValue: {
    color: '#3A5146',
  },
  optionList: {
    marginTop: -5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2EAE5',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  farmerPickerSearch: {
    minHeight: 34,
    marginHorizontal: 7,
    marginTop: 7,
    marginBottom: 3,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E4ECE7',
    paddingHorizontal: 8,
    color: '#344A3F',
    fontSize: 9,
  },
  selectOption: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1EE',
  },
  selectOptionTitle: {
    color: '#34473D',
    fontSize: 8,
    lineHeight: 11,
  },
  selectOptionMeta: {
    color: '#7A8982',
    fontSize: 7,
    lineHeight: 10,
  },
  dateField: {
    minHeight: 46,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E4ECE7',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dateFieldValue: {
    minHeight: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  formFieldLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateInput: {
    height: 23,
    paddingVertical: 0,
    color: '#344A3F',
    fontSize: 8,
  },
  categorySection: {
    gap: 4,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  categoryCard: {
    width: '31.8%',
    minHeight: 39,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E4EBE8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    gap: 2,
  },
  categoryCardSelected: {
    borderColor: '#0A9870',
    backgroundColor: '#E6F8EF',
  },
  categoryText: {
    color: '#5F747D',
    textAlign: 'center',
    fontSize: 6,
    lineHeight: 8,
  },
  categoryTextSelected: {
    color: '#087B56',
  },
  adviceSection: {
    gap: 4,
  },
  adviceInput: {
    minHeight: 55,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DFE8E3',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 7,
    color: '#3A5146',
    fontSize: 8,
    lineHeight: 12,
  },
  followUpSection: {
    gap: 4,
  },
  followUpButtons: {
    flexDirection: 'row',
    gap: 7,
  },
  followUpButton: {
    flex: 1,
    minHeight: 27,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E1E9E4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followUpButtonSelected: {
    borderColor: '#087B56',
    backgroundColor: '#087B56',
  },
  followUpButtonText: {
    color: '#64766D',
    fontSize: 8,
  },
  followUpButtonTextSelected: {
    color: '#FFFFFF',
  },
  formActions: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 1,
  },
  cancelButton: {
    flex: 1,
    minHeight: 30,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DDE6E0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: '#5B7165',
    fontSize: 8,
  },
  saveVisitButton: {
    flex: 1,
    minHeight: 30,
    borderRadius: 7,
    backgroundColor: '#087B56',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  disabledButton: {
    opacity: 0.45,
  },
  saveVisitText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  historyContent: {
    paddingHorizontal: 11,
    paddingTop: 9,
    paddingBottom: 10,
  },
  historySearchRow: {
    flexDirection: 'row',
    gap: 6,
  },
  historySearch: {
    height: 32,
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E4ECE7',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 5,
  },
  historySearchInput: {
    flex: 1,
    paddingVertical: 0,
    color: '#344A3F',
    fontSize: 8,
  },
  filterButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D9E8DE',
    backgroundColor: '#EFF8F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyFilterPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E4ECE7',
    backgroundColor: '#FAFCFA',
    marginTop: 6,
    padding: 7,
  },
  dateRangeButtons: {
    gap: 2,
  },
  dateRange: {
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E4ECE7',
    backgroundColor: '#FFFFFF',
    marginTop: 6,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 5,
  },
  clearDateButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  dateRangeText: {
    flex: 1,
    color: '#52685D',
    fontSize: 8,
  },
  inlineError: {
    paddingHorizontal: 7,
    paddingVertical: 6,
    gap: 4,
  },
  inlineErrorText: {
    color: '#B5473F',
    fontSize: 8,
  },
  paginationRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  paginationText: {
    flex: 1,
    color: '#73867C',
    fontSize: 8,
  },
  paginationButtons: {
    flexDirection: 'row',
    gap: 5,
  },
  pageButton: {
    minHeight: 25,
    borderRadius: 6,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  pageButtonText: {
    color: '#FFFFFF',
    fontSize: 7,
  },
  emptyState: {
    minHeight: 110,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyStateText: {
    color: '#73867C',
    fontSize: 9,
  },
  detailsContent: {
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 12,
  },
  visitIdRow: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  visitIdText: {
    color: '#4C6256',
    fontSize: 8,
  },
  detailFarmerCard: {
    minHeight: 54,
    borderRadius: 8,
    backgroundColor: '#F0FAF4',
    borderWidth: 1,
    borderColor: '#E1F1E7',
    padding: 7,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 4,
  },
  detailAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#DDF4E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailFarmerCopy: {
    flex: 1,
    gap: 1,
  },
  detailFarmerName: {
    color: '#293A4B',
    fontSize: 9,
    lineHeight: 12,
  },
  detailMeta: {
    color: '#70808C',
    fontSize: 7,
    lineHeight: 10,
  },
  detailRow: {
    minHeight: 32,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1EF',
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
  },
  detailRowHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  detailRowLabel: {
    color: '#687A72',
    fontSize: 7,
  },
  detailRowValues: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  detailRowValue: {
    color: '#3A4C44',
    fontSize: 7,
    textAlign: 'right',
  },
  detailRowTrailing: {
    color: '#819088',
    fontSize: 6,
  },
  recordStatusRow: {
    minHeight: 29,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recordStatusLabel: {
    flex: 1,
    color: '#63766B',
    fontSize: 7,
  },
  submittedBadge: {
    borderRadius: 7,
    backgroundColor: '#E1F5E8',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  submittedText: {
    color: '#148154',
    fontSize: 6,
  },
  reminderCard: {
    minHeight: 39,
    borderRadius: 8,
    backgroundColor: '#EFF9F1',
    borderWidth: 1,
    borderColor: '#DDEEE2',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    gap: 6,
    marginTop: 5,
    marginBottom: 7,
  },
  reminderIcon: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: '#DDF3E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderCopy: {
    flex: 1,
    gap: 1,
  },
  reminderTitle: {
    color: '#305242',
    fontSize: 8,
  },
  reminderDate: {
    color: '#6B8374',
    fontSize: 7,
    lineHeight: 10,
  },
  proofReviewCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDEEE2',
    backgroundColor: '#FFFFFF',
    padding: 7,
    marginBottom: 7,
  },
  proofReviewTitle: {
    color: '#305242',
    fontSize: 8,
    marginBottom: 4,
  },
  proofItem: {
    borderTopWidth: 1,
    borderTopColor: '#EDF3EF',
    paddingTop: 5,
    marginTop: 3,
  },
  proofMeta: {
    color: '#61766A',
    fontSize: 7,
    marginBottom: 3,
  },
  proofReviewInput: {
    minHeight: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#DCEBE3',
    color: '#456C54',
    fontSize: 7,
    paddingHorizontal: 7,
  },
  proofReviewActions: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 5,
  },
  proofAcceptButton: {
    flex: 1,
    minHeight: 27,
    borderRadius: 6,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proofAcceptText: {
    color: '#FFFFFF',
    fontSize: 7,
  },
  proofRejectButton: {
    flex: 1,
    minHeight: 27,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5A9A9',
    backgroundColor: '#FFF7F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proofRejectText: {
    color: '#C14D4D',
    fontSize: 7,
  },
  completeFollowUpButton: {
    minHeight: 29,
    borderRadius: 7,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 7,
  },
  completeFollowUpText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  viewFarmerButton: {
    minHeight: 29,
    borderRadius: 7,
    backgroundColor: '#087B56',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: 5,
  },
  viewFarmerText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  editVisitButton: {
    minHeight: 27,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E0E8E3',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  editVisitText: {
    color: '#50685B',
    fontSize: 8,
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
