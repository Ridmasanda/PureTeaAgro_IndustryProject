import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ImageBackground, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getMyAgrochemicalApplications, type AgrochemicalApplication } from '@/services/agrochemical-api';
import { getMyTeaLands, type TeaLand, type TeaLandSector } from '@/services/tea-land-api';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type Eligibility = 'Ready' | 'Waiting' | 'Fallow' | 'Unknown';

const DEFAULT_WAITING_PERIOD_DAYS = 15;

export default function FarmerHarvestEligibilityScreen() {
  const [lands, setLands] = useState<TeaLand[]>([]);
  const [applications, setApplications] = useState<AgrochemicalApplication[]>([]);
  const [loadingLands, setLoadingLands] = useState(true);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [landsError, setLandsError] = useState('');
  const [applicationsError, setApplicationsError] = useState('');
  const [selectedLandId, setSelectedLandId] = useState('');
  const [selectedSectorId, setSelectedSectorId] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoadingLands(true);
    setLoadingApplications(true);

    getMyTeaLands().then((items) => {
      if (active) {
        setLands(items);
        setLandsError('');
      }
    }).catch((error: unknown) => {
      if (active) setLandsError(error instanceof Error ? error.message : 'Could not load your tea lands.');
    }).finally(() => {
      if (active) setLoadingLands(false);
    });

    getMyAgrochemicalApplications().then((items) => {
      if (active) {
        setApplications(items);
        setApplicationsError('');
      }
    }).catch((error: unknown) => {
      if (active) setApplicationsError(error instanceof Error ? error.message : 'Could not load agrochemical records.');
    }).finally(() => {
      if (active) setLoadingApplications(false);
    });

    return () => { active = false; };
  }, []));

  const selectedLand = lands.find((land) => land.id === selectedLandId);
  const selectedSector = selectedLand?.sectors.find((sector) => sector.id === selectedSectorId);
  const selectedApplications = selectedLand && selectedSector
    ? applications.filter((application) =>
      application.landId === selectedLand.id
      && application.sectors.some((sector) => sector.id === selectedSector.id))
    : [];
  const latestApplication = selectedApplications.slice().sort((first, second) =>
    second.applicationDate.localeCompare(first.applicationDate))[0];
  const currentDate = new Date();
  const pluckDate = selectedSector
    ? getPluckDate(selectedSector, latestApplication, currentDate)
    : null;
  const goBack = () => {
    if (selectedSectorId) setSelectedSectorId('');
    else if (selectedLandId) setSelectedLandId('');
    else router.back();
  };

  return (
   
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.backButton}>
                <MaterialCommunityIcons name="chevron-left" size={23} color="#12552F" />
              </Pressable>
              <View style={styles.headerCopy}>
                <ThemedText type="smallBold" style={styles.title}>Harvest Eligibility</ThemedText>
                <ThemedText type="small" style={styles.subtitle}>
                  {selectedSector && selectedLand
                    ? `${selectedSector.name} · ${selectedLand.landName}`
                    : selectedLand
                      ? `${selectedLand.landName} · ${selectedLand.sectors.length} sectors`
                      : `All your lands · ${lands.length} lands, ${lands.reduce((total, land) => total + land.sectors.length, 0)} sectors`}
                </ThemedText>
              </View>
              <View style={styles.leafBadge}><MaterialCommunityIcons name="leaf" size={17} color="#168B3E" /></View>
            </View>

            {!!landsError && <ThemedText type="small" style={styles.error}>{landsError}</ThemedText>}
            {!!applicationsError && selectedSector && <ThemedText type="small" style={styles.error}>{applicationsError}</ThemedText>}

            {!selectedLand && (
              <>
                <OverviewCounts lands={lands} />
                {loadingLands && <ThemedText type="small" style={styles.message}>Loading your tea lands...</ThemedText>}
                {!loadingLands && !landsError && lands.length === 0 && (
                  <ThemedText type="small" style={styles.message}>No tea lands are registered to your account yet.</ThemedText>
                )}
                {lands.map((land) => (
                  <LandCard key={land.id} land={land} onPress={() => setSelectedLandId(land.id)} />
                ))}
                <ThemedText type="small" style={styles.hint}>Tap a land to see its sectors and harvest dates.</ThemedText>
              </>
            )}

            {selectedLand && !selectedSector && (
              <>
                <SectorTabs
                  sectors={selectedLand.sectors}
                  selectedSectorId={selectedSectorId}
                  onSelect={setSelectedSectorId}
                />
                <LandSummary land={selectedLand} />
                {selectedLand.sectors.map((sector) => (
                  <SectorCard
                    key={sector.id}
                    sector={sector}
                    onPress={() => setSelectedSectorId(sector.id)}
                  />
                ))}
                {selectedLand.sectors.length === 0 && (
                  <ThemedText type="small" style={styles.message}>No sectors have been added to this land yet.</ThemedText>
                )}
                <ThemedText type="small" style={styles.hint}>Tap a sector to see its calendar and dates.</ThemedText>
              </>
            )}

            {selectedLand && selectedSector && (
              <>
                <SectorTabs
                  sectors={selectedLand.sectors}
                  selectedSectorId={selectedSector.id}
                  onSelect={setSelectedSectorId}
                />
                <SectorEligibility
                  sector={selectedSector}
                  latestApplication={latestApplication}
                  pluckDate={pluckDate}
                  loadingApplications={loadingApplications}
                />
                <EligibilityCalendar pluckDate={pluckDate} />
              </>
            )}
          </ScrollView>

          {selectedSector && selectedLand ? (
            <View style={styles.footer}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({
                  pathname: '/farmer-record-plucking',
                  params: {
                    landId: selectedLand.id,
                    landName: selectedLand.landName,
                    sectorId: selectedSector.id,
                    sectorName: selectedSector.name,
                    area: String(selectedSector.area),
                    eligibility: getEligibility(selectedSector),
                  },
                })}
                style={({ pressed }) => [
                  styles.primaryButton,
                  getEligibility(selectedSector) !== 'Ready' && styles.reviewEligibilityButton,
                  pressed && styles.pressed,
                ]}>
                <ThemedText type="smallBold" style={styles.primaryButtonText}>
                  {getEligibility(selectedSector) === 'Waiting'
                    ? pluckDate ? `Plucking locked until ${formatShortDate(pluckDate)}` : 'Plucking is not available yet'
                    : getEligibility(selectedSector) === 'Fallow'
                      ? 'Not available for plucking'
                      : getEligibility(selectedSector) === 'Unknown'
                        ? 'Eligibility status unavailable'
                        : 'Record Plucking'}
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({
                  pathname: '/farmer-agrochemicals',
                  params: { landId: selectedLand.id, sectorId: selectedSector.id },
                })}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={styles.secondaryButtonText}>Record Agrochemical</ThemedText>
              </Pressable>
            </View>
          ) : !selectedLand ? (
            <FarmerNavigation />
          ) : null}
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function OverviewCounts({ lands }: { lands: TeaLand[] }) {
  const counts = lands.flatMap((land) => land.sectors).reduce(
    (result, sector) => {
      result[getEligibility(sector)] += 1;
      return result;
    },
    { Ready: 0, Waiting: 0, Fallow: 0, Unknown: 0 },
  );

  return (
    <View style={styles.countRow}>
      <CountCard label="Ready" count={counts.Ready} tone="Ready" />
      <CountCard label="Waiting" count={counts.Waiting} tone="Waiting" />
      <CountCard label="Fallow" count={counts.Fallow + counts.Unknown} tone="Fallow" />
    </View>
  );
}

function CountCard({ label, count, tone }: { label: string; count: number; tone: Eligibility }) {
  return (
    <View style={[styles.countCard, getCountCardStyle(tone)]}>
      <ThemedText type="smallBold" style={[styles.countValue, getStatusTextStyle(tone)]}>{count}</ThemedText>
      <ThemedText type="small" style={[styles.countLabel, getStatusTextStyle(tone)]}>{label}</ThemedText>
    </View>
  );
}

function LandCard({ land, onPress }: { land: TeaLand; onPress: () => void }) {
  const counts = countSectors(land.sectors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View sectors for ${land.landName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.landCard, pressed && styles.pressed]}>
      <View style={styles.landHeading}>
        <View style={styles.landCopy}>
          <ThemedText type="smallBold" style={styles.landName}>{land.landName}</ThemedText>
          <ThemedText type="small" style={styles.landArea}>{land.area} ha</ThemedText>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={19} color="#69877A" />
      </View>
      <View style={styles.badgeRow}>
        {land.sectors.map((sector, index) => {
          const status = getEligibility(sector);
          return (
            <View key={sector.id} style={[styles.statusPill, getStatusPillStyle(status)]}>
              <ThemedText type="smallBold" style={[styles.statusPillText, getStatusTextStyle(status)]}>
                {index + 1} {statusLabel(status)}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" style={styles.landSummary}>
        {counts.Ready} ready · {counts.Waiting} waiting · {counts.Fallow + counts.Unknown} follow
      </ThemedText>
    </Pressable>
  );
}

function LandSummary({ land }: { land: TeaLand }) {
  const counts = countSectors(land.sectors);
  const readyCount = counts.Ready;
  return (
    <View style={styles.summaryCard}>
      <ThemedText type="smallBold" style={styles.summaryTitle}>
        {readyCount} of {land.sectors.length} ready
      </ThemedText>
      <ThemedText type="small" style={styles.summarySubtitle}>
        {readyCount > 0 ? 'Select a ready sector to see its dates.' : 'No sectors are currently marked ready.'}
      </ThemedText>
    </View>
  );
}

function SectorTabs({
  sectors, selectedSectorId, onSelect,
}: {
  sectors: TeaLandSector[];
  selectedSectorId: string;
  onSelect: (sectorId: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
      <Tab label="All" active={!selectedSectorId} onPress={() => onSelect('')} />
      {sectors.map((sector, index) => (
        <Tab
          key={sector.id}
          label={`${index + 1}`}
          active={selectedSectorId === sector.id}
          onPress={() => onSelect(sector.id)}
        />
      ))}
    </ScrollView>
  );
}

function Tab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && styles.activeTab]}>
      <ThemedText type="smallBold" style={[styles.tabText, active && styles.activeTabText]}>{label}</ThemedText>
    </Pressable>
  );
}

function SectorCard({ sector, onPress }: { sector: TeaLandSector; onPress: () => void }) {
  const status = getEligibility(sector);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View harvest dates for ${sector.name}`}
      onPress={onPress}
      style={({ pressed }) => [styles.sectorCard, pressed && styles.pressed]}>
      <View style={styles.sectorCopy}>
        <ThemedText type="smallBold" style={styles.sectorName}>{sector.name}</ThemedText>
        <ThemedText type="small" style={styles.sectorSubtitle}>
          {status === 'Ready' ? 'Pluck now · Spray again allowed' : statusText(status, sector.status)}
        </ThemedText>
      </View>
      <View style={[styles.sectorBadge, getStatusPillStyle(status)]}>
        <ThemedText type="smallBold" style={[styles.sectorBadgeText, getStatusTextStyle(status)]}>
          {statusLabel(status)}
        </ThemedText>
      </View>
    </Pressable>
  );
}

function SectorEligibility({
  sector, latestApplication, pluckDate, loadingApplications,
}: {
  sector: TeaLandSector;
  latestApplication?: AgrochemicalApplication;
  pluckDate: string | null;
  loadingApplications: boolean;
}) {
  const status = getEligibility(sector);
  const sprayAgainDate = pluckDate ? addDaysToDate(pluckDate, -1) : null;
  const waitingPeriodDays = latestApplication
    ? getWaitingPeriodDays(sector.status, latestApplication.applicationDate)
    : null;

  return (
    <>
      <View style={[styles.eligibilityCard, status === 'Waiting' && styles.waitingEligibilityCard]}>
        <ThemedText type="smallBold" style={[styles.eligibilityTitle, status === 'Waiting' && styles.waitingTitle]}>
          {status === 'Ready' ? 'ELIGIBLE' : status === 'Waiting' ? getWaitingTitle(sector.status) : statusLabel(status).toUpperCase()}
        </ThemedText>
        <ThemedText type="small" style={styles.eligibilitySubtitle}>
          {status === 'Ready'
            ? `You can pluck ${sector.name} now`
            : status === 'Waiting'
              ? `Do not pluck ${sector.name} yet`
              : statusText(status, sector.status)}
        </ThemedText>
      </View>

      <View style={styles.dateRow}>
        <DateCard
          title="Pluck from"
          value={loadingApplications ? 'Loading...' : pluckDate ? formatDate(pluckDate) : 'No record'}
        />
        <DateCard
          title="Spray again from"
          value={loadingApplications ? 'Loading...' : sprayAgainDate ? formatDate(sprayAgainDate) : 'No record'}
        />
      </View>
      {latestApplication && (
        <ThemedText type="small" style={styles.lastApplication}>
          Last application: {latestApplication.productName} · {formatDate(latestApplication.applicationDate)}
          {waitingPeriodDays ? ` · waiting period ${waitingPeriodDays} days` : ''}
        </ThemedText>
      )}
    </>
  );
}

function DateCard({ title, value }: { title: string; value: string }) {
  return (
    <View style={styles.dateCard}>
      <ThemedText type="small" style={styles.dateLabel}>{title}</ThemedText>
      <ThemedText type="smallBold" style={styles.dateValue}>{value}</ThemedText>
    </View>
  );
}

function EligibilityCalendar({
  pluckDate,
}: {
  pluckDate: string | null;
}) {
  const today = new Date();
  const year = today.getFullYear();
  const monthIndex = today.getMonth();
  const monthName = today.toLocaleString('en', { month: 'long' });
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={styles.calendarCard}>
      <View style={styles.monthHeader}>
        <ThemedText type="smallBold" style={styles.month}>{monthName} {year}</ThemedText>
        <MaterialCommunityIcons name="chevron-right" size={19} color="#327761" />
      </View>
      <View style={styles.weekHeader}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
          <ThemedText key={day} type="small" style={styles.weekDay}>{day}</ThemedText>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, weekIndex) => (
        <View key={weekIndex} style={styles.weekRow}>
          {cells.slice(weekIndex * 7, weekIndex * 7 + 7).map((day, dayIndex) => {
            const isToday = day === today.getDate();
            const date = day === null
              ? null
              : `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const canPluck = date !== null && pluckDate !== null ? date >= pluckDate : null;
            return (
              <View key={`${weekIndex}-${dayIndex}`} style={styles.dayCell}>
                {day !== null && (
                  <View style={[styles.dayNumber, isToday && styles.selectedDay]}>
                    <ThemedText type={isToday ? 'smallBold' : 'small'} style={[
                      styles.day,
                      isToday && styles.selectedDayText,
                    ]}>{day}</ThemedText>
                  </View>
                )}
                {canPluck !== null && (
                  <View style={[styles.calendarDot, canPluck ? styles.canPluckDot : styles.cannotPluckDot]} />
                )}
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        <LegendDot color="#159447" label="Can pluck" />
        <LegendDot color="#E43C2F" label="Cannot pluck" />
      </View>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <ThemedText type="small" style={styles.legendText}>{label}</ThemedText>
    </View>
  );
}

function FarmerNavigation() {
  const items: { icon: IconName; label: string; onPress: () => void }[] = [
    { icon: 'home-outline', label: 'Home', onPress: () => router.replace('/farmer-dashboard') },
    { icon: 'leaf', label: 'Farm', onPress: () => router.push('/farmer-my-tea-lands') },
    { icon: 'flask-outline', label: 'Agrochemicals', onPress: () => router.push('/farmer-agrochemicals') },
    { icon: 'view-grid-outline', label: 'QR', onPress: () => router.push('/farmer-dashboard') },
    { icon: 'account-outline', label: 'Profile', onPress: () => router.push('/farmer-profile') },
  ];

  return (
    <View style={styles.bottomNav}>
      {items.map((item, index) => (
        <Pressable key={item.label} accessibilityRole="button" onPress={item.onPress} style={styles.navItem}>
          <MaterialCommunityIcons name={item.icon} size={19} color={index === 1 ? '#168B3E' : '#58776A'} />
          <ThemedText type="small" style={[styles.navLabel, index === 1 && styles.activeNavLabel]}>{item.label}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

function countSectors(sectors: TeaLandSector[]) {
  return sectors.reduce(
    (result, sector) => {
      result[getEligibility(sector)] += 1;
      return result;
    },
    { Ready: 0, Waiting: 0, Fallow: 0, Unknown: 0 },
  );
}

function getCountCardStyle(status: Eligibility) {
  if (status === 'Ready') return styles.readyCountCard;
  if (status === 'Waiting') return styles.waitingCountCard;
  return styles.fallowCountCard;
}

function getStatusPillStyle(status: Eligibility) {
  if (status === 'Ready') return styles.readypill;
  if (status === 'Waiting') return styles.waitingpill;
  if (status === 'Fallow') return styles.fallowpill;
  return styles.unknownpill;
}

function getStatusTextStyle(status: Eligibility) {
  if (status === 'Ready') return styles.readyText;
  if (status === 'Waiting') return styles.waitingText;
  if (status === 'Fallow') return styles.fallowText;
  return styles.unknownText;
}

function getEligibility(sector: TeaLandSector): Eligibility {
  const status = (sector.status ?? '').toLowerCase();
  if (status.includes('fallow') || status.includes('prun')) return 'Fallow';
  if (status.includes('wait') || status.includes('lock') || status.includes('restrict')) return 'Waiting';
  if (status.includes('ready') || status.includes('eligib') || status.includes('pluck')) return 'Ready';
  return 'Unknown';
}

function statusLabel(status: Eligibility) {
  return status === 'Unknown' ? 'Follow' : status;
}

function statusText(status: Eligibility, sourceStatus?: string) {
  if (status === 'Waiting') return sourceStatus || 'Harvest is temporarily unavailable';
  if (status === 'Fallow') return sourceStatus || 'No harvest right now';
  if (status === 'Unknown') return 'Harvest status is not available';
  return sourceStatus || 'Ready for plucking';
}

function getWaitingTitle(sourceStatus?: string) {
  const days = sourceStatus?.match(/(\d+)\s*days?/i)?.[1];
  return days ? `WAIT ${days} DAYS` : 'WAITING';
}

function getPluckDate(
  sector: TeaLandSector,
  latestApplication: AgrochemicalApplication | undefined,
  today: Date,
) {
  const eligibility = getEligibility(sector);
  if (eligibility !== 'Ready' && eligibility !== 'Waiting') return null;

  const remainingDays = getWaitingDaysRemaining(sector.status);
  if (eligibility === 'Waiting' && remainingDays !== null) {
    return addDaysToDate(toLocalDateString(today), remainingDays);
  }
  if (!latestApplication) return null;

  return addDaysToDate(
    latestApplication.applicationDate,
    getWaitingPeriodDays(sector.status, latestApplication.applicationDate),
  );
}

function getWaitingDaysRemaining(status?: string) {
  if (!status || /waiting\s+period/i.test(status) || !/wait|lock|restrict/i.test(status)) return null;
  const days = status.match(/(\d+)\s*days?/i)?.[1];
  return days ? Number(days) : null;
}

function getWaitingPeriodDays(status?: string, applicationDate?: string) {
  const configuredPeriod = status?.match(/waiting\s+period(?:\s+of)?\s*:?\s*(\d+)\s*days?/i)?.[1];
  if (configuredPeriod) return Number(configuredPeriod);

  const remainingDays = getWaitingDaysRemaining(status);
  if (remainingDays !== null && applicationDate) {
    return Math.max(0, daysBetween(applicationDate, toLocalDateString(new Date())) + remainingDays);
  }
  return DEFAULT_WAITING_PERIOD_DAYS;
}

function addDaysToDate(value: string, days: number) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function daysBetween(start: string, end: string) {
  const startDate = addDaysToDate(start, 0);
  const endDate = addDaysToDate(end, 0);
  if (!startDate || !endDate) return 0;
  return (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000;
}

function toLocalDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return value;
  return `${String(day).padStart(2, '0')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]} ${year}`;
}

function formatShortDate(value: string) {
  return formatDate(value).replace(/ \d{4}$/, '');
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F8F1' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.4 },
  safeArea: { flex: 1 },
  page: { flex: 1 },
  content: { paddingHorizontal: 13, paddingTop: 4, paddingBottom: 15 },
  header: { minHeight: 42, flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  backButton: { width: 30, height: 34, justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'center' },
  title: { color: '#173F35', fontSize: 14 },
  subtitle: { color: '#688276', fontSize: 8, marginTop: 1 },
  leafBadge: { width: 27, height: 27, borderRadius: 15, backgroundColor: '#DDF5E6', alignItems: 'center', justifyContent: 'center' },
  countRow: { flexDirection: 'row', gap: 5, marginBottom: 7 },
  countCard: { flex: 1, minHeight: 43, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  readyCountCard: { backgroundColor: '#E1F7E5' },
  waitingCountCard: { backgroundColor: '#FCE4E3' },
  fallowCountCard: { backgroundColor: '#E8ECEE' },
  countValue: { fontSize: 14, lineHeight: 17 },
  countLabel: { fontSize: 8 },
  readyText: { color: '#087A38' },
  waitingText: { color: '#B42318' },
  fallowText: { color: '#607078' },
  unknownText: { color: '#607078' },
  landCard: { borderRadius: 10, backgroundColor: '#FFF', padding: 9, marginBottom: 7, borderWidth: 1, borderColor: '#E5EEE7' },
  landHeading: { flexDirection: 'row', alignItems: 'center' },
  landCopy: { flex: 1 },
  landName: { color: '#234A37', fontSize: 10 },
  landArea: { color: '#738A7E', fontSize: 8, marginTop: 1 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 5 },
  statusPill: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  readypill: { backgroundColor: '#E1F7E5' },
  waitingpill: { backgroundColor: '#FCE4E3' },
  fallowpill: { backgroundColor: '#E8ECEE' },
  unknownpill: { backgroundColor: '#E8ECEE' },
  statusPillText: { fontSize: 7 },
  landSummary: { color: '#6A8275', fontSize: 7, marginTop: 5 },
  hint: { color: '#668075', fontSize: 8, marginTop: 3 },
  message: { color: '#527565', fontSize: 10, textAlign: 'center', marginVertical: 17 },
  error: { color: '#B42318', fontSize: 9, marginBottom: 7 },
  tabs: { gap: 5, paddingBottom: 7 },
  tab: { minWidth: 47, height: 25, borderRadius: 14, borderWidth: 1, borderColor: '#A8CBB7', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  activeTab: { borderColor: '#12552F', backgroundColor: '#12552F' },
  tabText: { color: '#47705C', fontSize: 8 },
  activeTabText: { color: '#FFF' },
  summaryCard: { minHeight: 50, borderRadius: 10, borderWidth: 1, borderColor: '#CEE8D4', backgroundColor: '#EFF9EF', alignItems: 'center', justifyContent: 'center', marginBottom: 7 },
  summaryTitle: { color: '#126032', fontSize: 15 },
  summarySubtitle: { color: '#688276', fontSize: 7, marginTop: 2 },
  sectorCard: { minHeight: 45, borderRadius: 9, borderWidth: 1, borderColor: '#E4ECE6', backgroundColor: '#FFF', paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  sectorCopy: { flex: 1 },
  sectorName: { color: '#274A38', fontSize: 9 },
  sectorSubtitle: { color: '#71877C', fontSize: 7, marginTop: 2 },
  sectorBadge: { borderRadius: 9, paddingHorizontal: 7, paddingVertical: 3 },
  sectorBadgeText: { fontSize: 7 },
  eligibilityCard: { minHeight: 49, borderRadius: 10, borderWidth: 1, borderColor: '#CDEBD1', backgroundColor: '#EFF9EF', alignItems: 'center', justifyContent: 'center', marginBottom: 7 },
  waitingEligibilityCard: { borderColor: '#F5C7C4', backgroundColor: '#FCE4E3' },
  eligibilityTitle: { color: '#126032', fontSize: 15, lineHeight: 18 },
  waitingTitle: { color: '#B42318' },
  eligibilitySubtitle: { color: '#688276', fontSize: 7, marginTop: 2 },
  dateRow: { flexDirection: 'row', gap: 6 },
  dateCard: { flex: 1, minHeight: 38, borderRadius: 8, borderWidth: 1, borderColor: '#E2ECE4', backgroundColor: '#FFF', justifyContent: 'center', paddingHorizontal: 8 },
  dateLabel: { color: '#72887D', fontSize: 7 },
  dateValue: { color: '#294D39', fontSize: 9, marginTop: 2 },
  lastApplication: { color: '#71877D', fontSize: 7, marginTop: 5 },
  calendarCard: { borderRadius: 10, borderWidth: 1, borderColor: '#D7E8DC', backgroundColor: '#FFF', padding: 9, marginTop: 7 },
  monthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  month: { color: '#2A5C4F', fontSize: 10 },
  weekHeader: { flexDirection: 'row', marginTop: 7 },
  weekDay: { flex: 1, textAlign: 'center', color: '#8AA09C', fontSize: 7 },
  weekRow: { flexDirection: 'row', minHeight: 25, alignItems: 'center' },
  dayCell: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 25 },
  dayNumber: { width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  day: { color: '#47736D', fontSize: 8 },
  selectedDay: { backgroundColor: '#119448' },
  selectedDayText: { color: '#FFF' },
  calendarDot: { position: 'absolute', width: 4, height: 4, borderRadius: 2, bottom: 0 },
  canPluckDot: { backgroundColor: '#159447' },
  cannotPluckDot: { backgroundColor: '#E43C2F' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 15, borderTopWidth: 1, borderTopColor: '#E4F1E7', paddingTop: 7, marginTop: 3 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 6, height: 6, borderRadius: 4 },
  legendText: { color: '#70908A', fontSize: 7 },
  footer: { paddingHorizontal: 11, paddingTop: 5, paddingBottom: 7, gap: 5 },
  primaryButton: { minHeight: 37, borderRadius: 8, backgroundColor: '#12552F', alignItems: 'center', justifyContent: 'center' },
  disabledButton: { backgroundColor: '#9BAAA3' },
  reviewEligibilityButton: { backgroundColor: '#8D6A00' },
  primaryButtonText: { color: '#FFF', fontSize: 9 },
  secondaryButton: { minHeight: 32, borderRadius: 8, borderWidth: 1, borderColor: '#8BB79B', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: '#12552F', fontSize: 8 },
  bottomNav: { height: 57, borderTopWidth: 1, borderTopColor: '#D9E9DC', backgroundColor: '#FFF', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  navItem: { minWidth: 50, alignItems: 'center', justifyContent: 'center', height: 52 },
  navLabel: { color: '#648074', fontSize: 7, marginTop: 2 },
  activeNavLabel: { color: '#168B3E', fontWeight: '700' },
  pressed: { opacity: 0.78 },
});
