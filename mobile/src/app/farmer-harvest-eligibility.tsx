import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ImageBackground, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getMyAgrochemicalApplications, type AgrochemicalApplication } from '@/services/agrochemical-api';
import { getMyHarvestEligibility } from '@/services/harvest-eligibility-api';
import { getMyTeaLands, type TeaLand, type TeaLandSector } from '@/services/tea-land-api';

type Eligibility = 'Ready' | 'Waiting' | 'Fallow' | 'Unknown';

export default function FarmerHarvestEligibilityScreen() {
  const [lands, setLands] = useState<TeaLand[]>([]);
  const [applications, setApplications] = useState<AgrochemicalApplication[]>([]);
  const [loadingLands, setLoadingLands] = useState(true);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [loadingEligibility, setLoadingEligibility] = useState(true);
  const [landsError, setLandsError] = useState('');
  const [applicationsError, setApplicationsError] = useState('');
  const [eligibilityError, setEligibilityError] = useState('');
  const [eligibilityBySector, setEligibilityBySector] = useState<Record<string, {
    status: Eligibility;
    pluckDate: string | null;
    sprayAgainDate: string | null;
    waitingPeriodDays: number | null;
    daysRemaining: number | null;
    reason: string | null;
    limitingApplication: { productName: string; applicationDate: string } | null;
  }>>({});
  const [selectedLandId, setSelectedLandId] = useState('');
  const [selectedSectorId, setSelectedSectorId] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoadingLands(true);
    setLoadingApplications(true);
    setLoadingEligibility(true);
    setEligibilityBySector({});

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

    getMyHarvestEligibility().then((items) => {
      if (active) {
        setEligibilityBySector(Object.fromEntries(items.map((item) => [item.sectorId, item])));
        setEligibilityError('');
      }
    }).catch((error: unknown) => {
      if (active) setEligibilityError(error instanceof Error ? error.message : 'Could not load harvest eligibility.');
    }).finally(() => {
      if (active) setLoadingEligibility(false);
    });

    return () => { active = false; };
  }, []));

  const landsWithEligibility = lands.map((land) => ({
    ...land,
    sectors: land.sectors.map((sector) => ({
      ...sector,
      status: eligibilityBySector[sector.id]?.status ?? 'Unknown',
    })),
  }));
  const selectedLand = landsWithEligibility.find((land) => land.id === selectedLandId);
  const selectedSector = selectedLand?.sectors.find((sector) => sector.id === selectedSectorId);
  const selectedApplications = selectedLand && selectedSector
    ? applications.filter((application) =>
      application.landId === selectedLand.id
      && application.sectors.some((sector) => sector.id === selectedSector.id))
    : [];
  const latestApplication = selectedApplications.slice().sort((first, second) =>
    second.applicationDate.localeCompare(first.applicationDate))[0];
  const selectedEligibility = selectedSector ? eligibilityBySector[selectedSector.id] : undefined;
  const pluckDate = selectedEligibility?.pluckDate ?? null;
  const sprayAgainDate = selectedEligibility?.sprayAgainDate ?? null;
  const pluckDateValue = loadingApplications || loadingEligibility
    ? 'Loading...'
    : pluckDate
      ? formatDate(pluckDate)
      : selectedApplications.length === 0
        ? 'No record'
        : selectedApplications.some((application) => application.phiDays === null)
          ? 'PHI not configured'
          : 'Unavailable';
  const sprayAgainDateValue = loadingApplications || loadingEligibility
    ? 'Loading...'
    : sprayAgainDate
      ? formatDate(sprayAgainDate)
      : selectedApplications.length === 0
        ? 'No record'
        : selectedApplications.some((application) => application.minimumGapDays === null)
          ? 'Gap not configured'
          : 'Unavailable';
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
                      : `All your lands · ${landsWithEligibility.length} lands, ${landsWithEligibility.reduce((total, land) => total + land.sectors.length, 0)} sectors`}
                </ThemedText>
              </View>
              <View style={styles.leafBadge}><MaterialCommunityIcons name="leaf" size={17} color="#168B3E" /></View>
            </View>

            {!!landsError && <ThemedText type="small" style={styles.error}>{landsError}</ThemedText>}
            {!!applicationsError && selectedSector && <ThemedText type="small" style={styles.error}>{applicationsError}</ThemedText>}
            {!!eligibilityError && <ThemedText type="small" style={styles.error}>{eligibilityError}</ThemedText>}

            {!selectedLand && (
              <>
                <OverviewCounts lands={landsWithEligibility} />
                {loadingLands && <ThemedText type="small" style={styles.message}>Loading your tea lands...</ThemedText>}
                {!loadingLands && !landsError && lands.length === 0 && (
                  <ThemedText type="small" style={styles.message}>No tea lands are registered to your account yet.</ThemedText>
                )}
                {landsWithEligibility.map((land) => (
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
                  sprayAgainDate={sprayAgainDate}
                  waitingPeriodDays={selectedEligibility?.waitingPeriodDays ?? null}
                  daysRemaining={selectedEligibility?.daysRemaining ?? null}
                  limitingApplication={selectedEligibility?.limitingApplication ?? null}
                  eligibilityReason={selectedEligibility?.reason ?? null}
                  pluckDateValue={pluckDateValue}
                  sprayAgainDateValue={sprayAgainDateValue}
                  loadingApplications={loadingApplications}
                  loadingEligibility={loadingEligibility}
                />
                <EligibilityCalendar
                  pluckDate={pluckDate}
                  sectorStatus={getEligibility(selectedSector)}
                />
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
          label={`Sector ${index + 1}`}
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
  sector, latestApplication, pluckDate, sprayAgainDate, waitingPeriodDays, daysRemaining,
  limitingApplication, eligibilityReason, pluckDateValue, sprayAgainDateValue,
  loadingApplications, loadingEligibility,
}: {
  sector: TeaLandSector;
  latestApplication?: AgrochemicalApplication;
  pluckDate: string | null;
  sprayAgainDate: string | null;
  waitingPeriodDays: number | null;
  daysRemaining: number | null;
  limitingApplication: { productName: string; applicationDate: string } | null;
  eligibilityReason: string | null;
  pluckDateValue: string;
  sprayAgainDateValue: string;
  loadingApplications: boolean;
  loadingEligibility: boolean;
}) {
  const status = getEligibility(sector);

  return (
    <>
      <View style={[styles.eligibilityCard, status === 'Waiting' && styles.waitingEligibilityCard]}>
        <ThemedText type="smallBold" style={[styles.eligibilityTitle, status === 'Waiting' && styles.waitingTitle]}>
          {status === 'Ready' ? 'ELIGIBLE' : status === 'Waiting' ? getWaitingTitle(daysRemaining) : statusLabel(status).toUpperCase()}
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
          value={pluckDateValue}
        />
        <DateCard
          title="Spray again from"
          value={sprayAgainDateValue}
        />
      </View>
      {latestApplication && (
        <ThemedText type="small" style={styles.lastApplication}>
          Last application: {latestApplication.productName} · {formatDate(latestApplication.applicationDate)}
        </ThemedText>
      )}
      {limitingApplication && waitingPeriodDays !== null && (
        <ThemedText type="small" style={styles.lastApplication}>
          PHI limit: {limitingApplication.productName} · {waitingPeriodDays} days
        </ThemedText>
      )}
      {eligibilityReason === 'PHI_NOT_CONFIGURED' && (
        <ThemedText type="small" style={styles.error}>PHI is not configured for a recorded chemical. Contact an administrator.</ThemedText>
      )}
      {eligibilityReason === 'MINIMUM_GAP_NOT_CONFIGURED' && (
        <ThemedText type="small" style={styles.error}>Minimum gap is not configured for a recorded chemical. Contact an administrator.</ThemedText>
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
  sectorStatus,
}: {
  pluckDate: string | null;
  sectorStatus: Eligibility;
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
            const canPluck = date !== null && pluckDate !== null && sectorStatus !== 'Unknown'
              ? sectorStatus !== 'Fallow' && date >= pluckDate
              : null;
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
  return status;
}

function statusText(status: Eligibility, sourceStatus?: string) {
  if (status === 'Waiting') return sourceStatus || 'Harvest is temporarily unavailable';
  if (status === 'Fallow') return sourceStatus || 'No harvest right now';
  if (status === 'Unknown') return 'Harvest status is not available';
  return sourceStatus || 'Ready for plucking';
}

function getWaitingTitle(daysRemaining: number | null) {
  return daysRemaining === null ? 'WAITING' : `WAIT ${daysRemaining} DAYS`;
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
  content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  backButton: { width: 40, height: 44, justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'center' },
  title: { color: '#173F35', fontSize: 18 },
  subtitle: { color: '#688276', fontSize: 12, marginTop: 3 },
  leafBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#DDF5E6', alignItems: 'center', justifyContent: 'center' },
  countRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  countCard: { flex: 1, minHeight: 68, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  readyCountCard: { backgroundColor: '#E1F7E5' },
  waitingCountCard: { backgroundColor: '#FCE4E3' },
  fallowCountCard: { backgroundColor: '#E8ECEE' },
  countValue: { fontSize: 19, lineHeight: 24 },
  countLabel: { fontSize: 12 },
  readyText: { color: '#087A38' },
  waitingText: { color: '#B42318' },
  fallowText: { color: '#607078' },
  unknownText: { color: '#607078' },
  landCard: { borderRadius: 14, backgroundColor: '#FFF', padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E5EEE7' },
  landHeading: { flexDirection: 'row', alignItems: 'center' },
  landCopy: { flex: 1 },
  landName: { color: '#234A37', fontSize: 15 },
  landArea: { color: '#738A7E', fontSize: 12, marginTop: 3 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 },
  statusPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  readypill: { backgroundColor: '#E1F7E5' },
  waitingpill: { backgroundColor: '#FCE4E3' },
  fallowpill: { backgroundColor: '#E8ECEE' },
  unknownpill: { backgroundColor: '#E8ECEE' },
  statusPillText: { fontSize: 11 },
  landSummary: { color: '#6A8275', fontSize: 12, marginTop: 9 },
  hint: { color: '#668075', fontSize: 12, marginTop: 8 },
  message: { color: '#527565', fontSize: 14, textAlign: 'center', marginVertical: 24 },
  error: { color: '#B42318', fontSize: 13, marginBottom: 12 },
  tabs: { gap: 8, paddingBottom: 12 },
  tab: { minWidth: 60, height: 38, borderRadius: 19, borderWidth: 1, borderColor: '#A8CBB7', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  activeTab: { borderColor: '#12552F', backgroundColor: '#12552F' },
  tabText: { color: '#47705C', fontSize: 13 },
  activeTabText: { color: '#FFF' },
  summaryCard: { minHeight: 78, borderRadius: 14, borderWidth: 1, borderColor: '#CEE8D4', backgroundColor: '#EFF9EF', alignItems: 'center', justifyContent: 'center', marginBottom: 12, paddingHorizontal: 12, paddingVertical: 10 },
  summaryTitle: { color: '#126032', fontSize: 20 },
  summarySubtitle: { color: '#688276', fontSize: 12, marginTop: 5, textAlign: 'center' },
  sectorCard: { minHeight: 72, borderRadius: 13, borderWidth: 1, borderColor: '#E4ECE6', backgroundColor: '#FFF', paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  sectorCopy: { flex: 1 },
  sectorName: { color: '#274A38', fontSize: 15 },
  sectorSubtitle: { color: '#71877C', fontSize: 12, marginTop: 5 },
  sectorBadge: { borderRadius: 13, paddingHorizontal: 11, paddingVertical: 7 },
  sectorBadgeText: { fontSize: 11 },
  eligibilityCard: { minHeight: 76, borderRadius: 14, borderWidth: 1, borderColor: '#CDEBD1', backgroundColor: '#EFF9EF', alignItems: 'center', justifyContent: 'center', marginBottom: 12, paddingHorizontal: 12, paddingVertical: 10 },
  waitingEligibilityCard: { borderColor: '#F5C7C4', backgroundColor: '#FCE4E3' },
  eligibilityTitle: { color: '#126032', fontSize: 20, lineHeight: 26 },
  waitingTitle: { color: '#B42318' },
  eligibilitySubtitle: { color: '#688276', fontSize: 12, marginTop: 5, textAlign: 'center' },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateCard: { flex: 1, minHeight: 58, borderRadius: 12, borderWidth: 1, borderColor: '#E2ECE4', backgroundColor: '#FFF', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  dateLabel: { color: '#72887D', fontSize: 11 },
  dateValue: { color: '#294D39', fontSize: 13, marginTop: 4 },
  lastApplication: { color: '#71877D', fontSize: 11, marginTop: 9 },
  calendarCard: { borderRadius: 14, borderWidth: 1, borderColor: '#D7E8DC', backgroundColor: '#FFF', padding: 14, marginTop: 12 },
  monthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  month: { color: '#2A5C4F', fontSize: 15 },
  weekHeader: { flexDirection: 'row', marginTop: 11 },
  weekDay: { flex: 1, textAlign: 'center', color: '#8AA09C', fontSize: 11 },
  weekRow: { flexDirection: 'row', minHeight: 36, alignItems: 'center' },
  dayCell: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 36 },
  dayNumber: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  day: { color: '#47736D', fontSize: 12 },
  selectedDay: { backgroundColor: '#119448' },
  selectedDayText: { color: '#FFF' },
  calendarDot: { position: 'absolute', width: 5, height: 5, borderRadius: 3, bottom: 0 },
  canPluckDot: { backgroundColor: '#159447' },
  cannotPluckDot: { backgroundColor: '#E43C2F' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18, borderTopWidth: 1, borderTopColor: '#E4F1E7', paddingTop: 11, marginTop: 7 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { color: '#70908A', fontSize: 11 },
  footer: { paddingHorizontal: 16, paddingTop: 9, paddingBottom: 12, gap: 9 },
  primaryButton: { minHeight: 52, borderRadius: 12, backgroundColor: '#12552F', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  disabledButton: { backgroundColor: '#9BAAA3' },
  reviewEligibilityButton: { backgroundColor: '#8D6A00' },
  primaryButtonText: { color: '#FFF', fontSize: 13, textAlign: 'center' },
  secondaryButton: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#8BB79B', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: '#12552F', fontSize: 13 },
  pressed: { opacity: 0.78 },
});
