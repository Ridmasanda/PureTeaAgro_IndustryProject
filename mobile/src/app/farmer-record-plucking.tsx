import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ImageBackground, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getCollectorsForTeaLand, type Collector } from '@/services/collector-api';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type FlowScreen = 'record' | 'collector' | 'selfDelivery' | 'review' | 'saved' | 'status' | 'history';
type PluckingRecord = {
  reference: string;
  quantity: number;
  date: string;
  collector: string;
  delivery: string;
};

const deliveryCentres = [
  { name: 'Hawalawela Collection Centre', detail: '3.2 km · Open 7:00 AM–5:00 PM' },
  { name: 'Hatton Tea Factory', detail: '6.0 km · Open 7:00 AM–5:00 PM' },
  { name: 'Mawikay Collection Centre', detail: '11.0 km · Open 7:00 AM–5:00 PM' },
];

const dateChoices = ['Today', 'Yesterday', '2 days ago'];

export default function FarmerRecordPluckingScreen() {
  const { landId, landName, sectorName, area, eligibility } = useLocalSearchParams<{
    landId?: string;
    landName?: string;
    sectorName?: string;
    area?: string;
    eligibility?: string;
  }>();
  const [screen, setScreen] = useState<FlowScreen>('record');
  const [date, setDate] = useState(dateChoices[0]);
  const [quantity, setQuantity] = useState(120);
  const [collectors, setCollectors] = useState<Collector[]>([]);
  const [selectedCollectorId, setSelectedCollectorId] = useState<string | null>(null);
  const [collectorsLoading, setCollectorsLoading] = useState(true);
  const [collectorsError, setCollectorsError] = useState('');
  const [collectorsReloadKey, setCollectorsReloadKey] = useState(0);
  const [deliveryCentre, setDeliveryCentre] = useState(deliveryCentres[0].name);
  const [deliverPersonally, setDeliverPersonally] = useState(false);
  const [records, setRecords] = useState<PluckingRecord[]>([]);
  const [historyType, setHistoryType] = useState<'Plucking' | 'Spray'>('Plucking');
  const [historyPeriod, setHistoryPeriod] = useState('12 months');

  const title = screen === 'record'
    ? 'Record Plucking'
    : screen === 'collector'
      ? 'Choose collector'
      : screen === 'selfDelivery'
        ? 'Deliver myself'
        : screen === 'review'
          ? 'Check your record'
          : screen === 'saved'
            ? 'Plucking Saved!'
            : screen === 'status'
              ? 'Plucking Status'
              : 'History';
  const latestRecord = records[0];
  const isEligible = eligibility === 'Ready';
  const selectedCollector = collectors.find((collector) => collector.id === selectedCollectorId) ?? null;
  const collectorErrorMessage = landId
    ? collectorsError
    : 'The selected tea land could not be identified.';

  useEffect(() => {
    let active = true;
    if (!landId) return undefined;
    getCollectorsForTeaLand(landId)
      .then((availableCollectors) => {
        if (!active) return;
        setCollectorsError('');
        setCollectors(availableCollectors);
        setSelectedCollectorId((currentId) => (
          availableCollectors.some((collector) => collector.id === currentId)
            ? currentId
            : availableCollectors[0]?.id ?? null
        ));
      })
      .catch((error: unknown) => {
        if (!active) return;
        setCollectors([]);
        setSelectedCollectorId(null);
        setCollectorsError(error instanceof Error ? error.message : 'Could not load collectors.');
      })
      .finally(() => {
        if (active) setCollectorsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [landId, collectorsReloadKey]);

  function goBack() {
    if (screen === 'record') {
      router.back();
    } else if (screen === 'collector') {
      setScreen('record');
    } else if (screen === 'selfDelivery') {
      setScreen('collector');
    } else if (screen === 'review') {
      setScreen(deliverPersonally ? 'selfDelivery' : 'collector');
    } else if (screen === 'saved') {
      setScreen('review');
    } else if (screen === 'status') {
      setScreen('saved');
    } else {
      setScreen('status');
    }
  }

  function saveRecord() {
    const collectorName = deliverPersonally ? deliveryCentre : selectedCollector?.fullName;
    if (!isEligible || !collectorName) return;
    const record: PluckingRecord = {
      reference: `PLK-${Date.now().toString().slice(-6)}`,
      quantity,
      date,
      collector: collectorName,
      delivery: deliverPersonally ? 'Self delivery' : 'Collector pickup',
    };
    setRecords((current) => [record, ...current]);
    setScreen('saved');
  }

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.backButton}>
              <MaterialCommunityIcons name="chevron-left" size={24} color={green} />
            </Pressable>
            <View style={styles.headerCopy}>
              <ThemedText type="smallBold" style={styles.title}>{title}</ThemedText>
              <ThemedText type="small" style={styles.subtitle}>
                {landName && sectorName ? `${landName} · ${sectorName}` : 'Tea plucking record'}
              </ThemedText>
            </View>
            <View style={styles.leafBadge}><MaterialCommunityIcons name="leaf" size={17} color={green} /></View>
          </View>

          {screen !== 'history' && <ProgressBar screen={screen} />}

          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {screen === 'record' && (
              <>
                <View style={styles.eligibilityCard}>
                  <View style={[styles.checkIcon, !isEligible && styles.warningIcon]}>
                    <MaterialCommunityIcons name={isEligible ? 'check' : 'alert'} size={15} color="#FFF" />
                  </View>
                  <View style={styles.flex}>
                    <ThemedText type="smallBold" style={styles.cardHeading}>
                      {isEligible ? 'Safe to pluck' : 'Eligibility needs confirmation'}
                    </ThemedText>
                    <ThemedText type="small" style={styles.mutedText}>
                      {isEligible ? `Waiting period ended · ${date}` : 'This sector is not confirmed as ready.'}
                    </ThemedText>
                  </View>
                  <MaterialCommunityIcons
                    name={isEligible ? 'check-circle' : 'alert-circle-outline'}
                    size={19}
                    color={isEligible ? green : '#A37400'}
                  />
                </View>

                <ThemedText type="smallBold" style={styles.fieldHeading}>When did you pluck?</ThemedText>
                <View style={styles.chipRow}>
                  {dateChoices.map((choice) => (
                    <ChoiceChip key={choice} label={choice} selected={date === choice} onPress={() => setDate(choice)} />
                  ))}
                </View>

                <ThemedText type="smallBold" style={styles.fieldHeading}>How much did you pluck?</ThemedText>
                <View style={styles.quantityCard}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease quantity"
                    onPress={() => setQuantity((value) => Math.max(1, value - 5))}
                    style={styles.quantityButton}>
                    <MaterialCommunityIcons name="minus" size={20} color={green} />
                  </Pressable>
                  <ThemedText type="subtitle" style={styles.quantityValue}>{quantity} kg</ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase quantity"
                    onPress={() => setQuantity((value) => value + 5)}
                    style={styles.quantityButton}>
                    <MaterialCommunityIcons name="plus" size={20} color={green} />
                  </Pressable>
                </View>

                <ThemedText type="smallBold" style={styles.fieldHeading}>Where did you pluck?</ThemedText>
                <View style={styles.sectorCard}>
                  <View style={styles.sectorIcon}><MaterialCommunityIcons name="sprout" size={20} color={green} /></View>
                  <View style={styles.flex}>
                    <ThemedText type="smallBold" style={styles.cardHeading}>{sectorName || 'Selected tea sector'}</ThemedText>
                    <ThemedText type="small" style={styles.mutedText}>
                      {landName || 'Your tea land'}{area ? ` · ${area} ha` : ''}
                    </ThemedText>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#6D8B78" />
                </View>
                <View style={styles.safeNote}>
                  <MaterialCommunityIcons
                    name={isEligible ? 'shield-check' : 'alert-outline'}
                    size={17}
                    color={isEligible ? green : '#A37400'}
                  />
                  <ThemedText type="small" style={[styles.safeNoteText, !isEligible && styles.warningText]}>
                    {isEligible ? 'This sector is currently safe to pluck.' : 'Confirm eligibility before saving this record.'}
                  </ThemedText>
                  {isEligible && <ThemedText type="smallBold" style={styles.safeYes}>Yes</ThemedText>}
                </View>
              </>
            )}

            {screen === 'collector' && (
              <>
                <ThemedText type="smallBold" style={styles.fieldHeading}>Choose how to deliver your plucking</ThemedText>
                {collectorsLoading ? (
                  <View style={styles.emptyCard}>
                    <ThemedText type="small" style={styles.mutedText}>Loading collectors for this district...</ThemedText>
                  </View>
                ) : collectorErrorMessage ? (
                  <View style={styles.emptyCard}>
                    <ThemedText type="small" style={styles.warningText}>{collectorErrorMessage}</ThemedText>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setCollectorsLoading(true);
                        setCollectorsError('');
                        setCollectorsReloadKey((current) => current + 1);
                      }}
                      style={styles.editButton}>
                      <ThemedText type="smallBold" style={styles.editText}>Try again</ThemedText>
                    </Pressable>
                  </View>
                ) : collectors.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <ThemedText type="small" style={styles.mutedText}>No collectors are assigned to this district yet.</ThemedText>
                  </View>
                ) : collectors.map((collector) => (
                  <SelectCard
                    key={collector.id}
                    title={collector.fullName}
                    detail={collector.mobile || collector.district}
                    selected={selectedCollectorId === collector.id && !deliverPersonally}
                    onPress={() => {
                      setSelectedCollectorId(collector.id);
                      setDeliverPersonally(false);
                    }}
                  />
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setDeliverPersonally(true);
                    setScreen('selfDelivery');
                  }}
                  style={({ pressed }) => [styles.selfDeliveryCard, pressed && styles.pressed]}>
                  <View style={styles.selfDeliveryIcon}><MaterialCommunityIcons name="store-marker-outline" size={21} color={green} /></View>
                  <View style={styles.flex}>
                    <ThemedText type="smallBold" style={styles.cardHeading}>Deliver myself</ThemedText>
                    <ThemedText type="small" style={styles.mutedText}>Choose a nearby collection centre</ThemedText>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#6D8B78" />
                </Pressable>
                <View style={styles.hintCard}>
                  <MaterialCommunityIcons name="information-outline" size={17} color={green} />
                  <ThemedText type="small" style={styles.hintText}>Keep your plucking reference ready when handing over the leaves.</ThemedText>
                </View>
              </>
            )}

            {screen === 'selfDelivery' && (
              <>
                <ThemedText type="smallBold" style={styles.fieldHeading}>Select a collection centre</ThemedText>
                {deliveryCentres.map((centre) => (
                  <SelectCard
                    key={centre.name}
                    title={centre.name}
                    detail={centre.detail}
                    selected={deliveryCentre === centre.name}
                    onPress={() => setDeliveryCentre(centre.name)}
                  />
                ))}
                <View style={styles.hintCard}>
                  <MaterialCommunityIcons name="map-marker-outline" size={17} color={green} />
                  <ThemedText type="small" style={styles.hintText}>Keep your plucking reference ready at the selected centre.</ThemedText>
                </View>
              </>
            )}

            {screen === 'review' && (
              <>
                <View style={styles.reviewCard}>
                  <ReviewRow label="Tea land" value={landName || 'Your tea land'} />
                  <ReviewRow label="Sector" value={sectorName || 'Selected tea sector'} />
                  <ReviewRow label="Date" value={date} />
                  <ReviewRow label="Quantity" value={`${quantity} kg`} />
                  <ReviewRow
                    label={deliverPersonally ? 'Collection centre' : 'Collector'}
                    value={deliverPersonally ? deliveryCentre : selectedCollector?.fullName ?? 'No collector selected'}
                  />
                </View>
                <View style={styles.safeNote}>
                  <MaterialCommunityIcons
                    name={isEligible ? 'shield-check' : 'alert-outline'}
                    size={17}
                    color={isEligible ? green : '#A37400'}
                  />
                  <ThemedText type="small" style={[styles.safeNoteText, !isEligible && styles.warningText]}>
                    {isEligible ? 'Safe to pluck' : 'Eligibility must be confirmed before saving.'}
                  </ThemedText>
                  {isEligible && <ThemedText type="smallBold" style={styles.safeYes}>Yes</ThemedText>}
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setScreen('record')}
                  style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="pencil-outline" size={16} color={green} />
                  <ThemedText type="smallBold" style={styles.editText}>Edit record details</ThemedText>
                </Pressable>
              </>
            )}

            {screen === 'saved' && latestRecord && (
              <>
                <View style={styles.successCard}>
                  <View style={styles.successCheck}><MaterialCommunityIcons name="check" size={26} color={green} /></View>
                  <ThemedText type="smallBold" style={styles.successTitle}>Plucking Saved!</ThemedText>
                  <ThemedText type="small" style={styles.mutedText}>Your record has been added.</ThemedText>
                </View>
                <View style={styles.waitingCard}>
                  <MaterialCommunityIcons name="clock-outline" size={19} color="#927000" />
                  <View style={styles.flex}>
                    <ThemedText type="smallBold" style={styles.waitingTitle}>Waiting for pickup</ThemedText>
                    <ThemedText type="small" style={styles.waitingText}>
                      {deliverPersonally ? 'Take your leaves to the selected centre.' : `${latestRecord.collector} has been notified.`}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.reviewCard}>
                  <ReviewRow label="Reference" value={latestRecord.reference} />
                  <ReviewRow label="Quantity (your estimate)" value={`${latestRecord.quantity} kg`} />
                </View>
              </>
            )}

            {screen === 'status' && latestRecord && (
              <>
                <StatusItem icon="check-circle" title="Recorded" detail={`${latestRecord.date} · ${latestRecord.quantity} kg`} complete />
                <StatusItem
                  icon="account-check"
                  title={latestRecord.delivery === 'Self delivery' ? 'Self delivery selected' : 'Collector notified'}
                  detail={latestRecord.collector}
                  complete
                />
                <StatusItem icon="leaf" title="Collected" detail="Waiting for collection" />
                <View style={styles.waitingCard}>
                  <MaterialCommunityIcons name="scale" size={19} color="#927000" />
                  <View style={styles.flex}>
                    <ThemedText type="smallBold" style={styles.waitingTitle}>Final weight is confirmed at collection</ThemedText>
                    <ThemedText type="small" style={styles.waitingText}>The collector will update the official weight.</ThemedText>
                  </View>
                </View>
                <StatusItem icon="factory" title="Delivered to factory" detail="Waiting" />
              </>
            )}

            {screen === 'history' && (
              <>
                <View style={styles.chipRow}>
                  {(['Spray', 'Plucking'] as const).map((type) => (
                    <ChoiceChip key={type} label={type} selected={historyType === type} onPress={() => setHistoryType(type)} />
                  ))}
                </View>
                <View style={[styles.chipRow, styles.periodRow]}>
                  {['30 days', '6 months', '12 months'].map((period) => (
                    <ChoiceChip key={period} label={period} selected={historyPeriod === period} onPress={() => setHistoryPeriod(period)} />
                  ))}
                </View>
                <ThemedText type="smallBold" style={styles.historySummary}>
                  Last {historyPeriod}: {historyType === 'Plucking' ? `${records.length} plucking record${records.length === 1 ? '' : 's'}` : 'Spray history'}
                </ThemedText>
                {historyType === 'Plucking' && records.map((record) => (
                  <View key={record.reference} style={styles.historyCard}>
                    <View style={styles.historyCardHeader}>
                      <ThemedText type="smallBold" style={styles.cardHeading}>{sectorName || 'Selected sector'}</ThemedText>
                      <View style={styles.savedBadge}><ThemedText type="smallBold" style={styles.savedBadgeText}>Saved</ThemedText></View>
                    </View>
                    <ThemedText type="small" style={styles.mutedText}>{landName || 'Your tea land'}</ThemedText>
                    <ThemedText type="small" style={styles.historyMeta}>{record.quantity} kg · {record.delivery} · {record.date}</ThemedText>
                    <ThemedText type="small" style={styles.referenceSmall}>{record.reference}</ThemedText>
                  </View>
                ))}
                {historyType === 'Plucking' && records.length === 0 && (
                  <View style={styles.emptyCard}>
                    <MaterialCommunityIcons name="leaf" size={26} color="#5A8D69" />
                    <ThemedText type="smallBold" style={styles.cardHeading}>No plucking records yet</ThemedText>
                    <ThemedText type="small" style={styles.mutedText}>Saved records will appear here.</ThemedText>
                  </View>
                )}
                {historyType === 'Spray' && (
                  <View style={styles.emptyCard}>
                    <MaterialCommunityIcons name="spray" size={26} color="#5A8D69" />
                    <ThemedText type="smallBold" style={styles.cardHeading}>Spray history</ThemedText>
                    <ThemedText type="small" style={styles.mutedText}>View agrochemical records from Agrochemicals.</ThemedText>
                  </View>
                )}
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {screen === 'record' && <PrimaryButton label="Continue" onPress={() => setScreen('collector')} />}
            {screen === 'collector' && (
              <PrimaryButton label="Continue" onPress={() => {
                setDeliverPersonally(false);
                setScreen('review');
              }} disabled={collectorsLoading || Boolean(collectorErrorMessage) || !selectedCollector} />
            )}
            {screen === 'selfDelivery' && <PrimaryButton label="Continue" onPress={() => setScreen('review')} />}
            {screen === 'review' && (
              <View style={styles.reviewFooter}>
                <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                  <ThemedText type="smallBold" style={styles.secondaryButtonText}>Back</ThemedText>
                </Pressable>
                <PrimaryButton label="Save Record" onPress={saveRecord} disabled={!isEligible} />
              </View>
            )}
            {screen === 'saved' && <PrimaryButton label="View status" onPress={() => setScreen('status')} />}
            {screen === 'status' && (
              <View style={styles.reviewFooter}>
                <Pressable accessibilityRole="button" onPress={() => setScreen('history')} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                  <ThemedText type="smallBold" style={styles.secondaryButtonText}>View history</ThemedText>
                </Pressable>
                <PrimaryButton label="Back to Sector" onPress={() => router.back()} />
              </View>
            )}
            {screen === 'history' && (
              <View style={styles.historyFooter}>
                <Pressable accessibilityRole="button" onPress={() => router.replace('/farmer-dashboard')} style={styles.navItem}>
                  <MaterialCommunityIcons name="home-outline" size={20} color="#58776A" />
                  <ThemedText type="small" style={styles.navLabel}>Home</ThemedText>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => router.push('/farmer-my-tea-lands')} style={styles.navItem}>
                  <MaterialCommunityIcons name="map-outline" size={20} color="#58776A" />
                  <ThemedText type="small" style={styles.navLabel}>My Lands</ThemedText>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => router.push('/farmer-agrochemicals')} style={styles.navItem}>
                  <MaterialCommunityIcons name="flask-outline" size={20} color="#58776A" />
                  <ThemedText type="small" style={styles.navLabel}>Agrochemicals</ThemedText>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => router.push('/farmer-notification')} style={styles.navItem}>
                  <MaterialCommunityIcons name="bell-outline" size={20} color="#58776A" />
                  <ThemedText type="small" style={styles.navLabel}>Alerts</ThemedText>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => router.push('/farmer-profile')} style={styles.navItem}>
                  <MaterialCommunityIcons name="account-outline" size={20} color="#58776A" />
                  <ThemedText type="small" style={styles.navLabel}>Profile</ThemedText>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function ProgressBar({ screen }: { screen: FlowScreen }) {
  const progressIndex = screen === 'record' ? 0
    : screen === 'collector' || screen === 'selfDelivery' ? 1
      : screen === 'review' ? 2 : 3;
  return (
    <View style={styles.progressRow}>
      {[0, 1, 2, 3].map((index) => (
        <View key={index} style={[styles.progressTrack, index <= progressIndex && styles.progressActive]} />
      ))}
    </View>
  );
}

function ChoiceChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.choiceChip, selected && styles.choiceChipSelected, pressed && styles.pressed]}>
      <ThemedText type="smallBold" style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</ThemedText>
    </Pressable>
  );
}

function SelectCard({ title, detail, selected, onPress }: { title: string; detail: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.selectCard, selected && styles.selectCardSelected, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <ThemedText type="smallBold" style={styles.cardHeading}>{title}</ThemedText>
        <ThemedText type="small" style={styles.mutedText}>{detail}</ThemedText>
      </View>
      {selected && <MaterialCommunityIcons name="check-circle" size={18} color={green} />}
    </Pressable>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reviewRow}>
      <ThemedText type="small" style={styles.mutedText}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.reviewValue}>{value}</ThemedText>
    </View>
  );
}

function StatusItem({ icon, title, detail, complete = false }: { icon: IconName; title: string; detail: string; complete?: boolean }) {
  return (
    <View style={[styles.statusItem, complete && styles.statusItemComplete]}>
      <View style={[styles.statusIcon, complete && styles.statusIconComplete]}>
        <MaterialCommunityIcons name={icon} size={17} color={complete ? green : '#8B9A8F'} />
      </View>
      <View style={styles.flex}>
        <ThemedText type="smallBold" style={styles.cardHeading}>{title}</ThemedText>
        <ThemedText type="small" style={styles.mutedText}>{detail}</ThemedText>
      </View>
    </View>
  );
}

function PrimaryButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, disabled && styles.disabledButton, pressed && styles.pressed]}>
      <ThemedText type="smallBold" style={styles.primaryButtonText}>{label}</ThemedText>
    </Pressable>
  );
}

const green = '#12552F';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.66 },
  safeArea: { flex: 1 },
  page: { flex: 1 },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  backButton: { width: 42, height: 44, alignItems: 'flex-start', justifyContent: 'center' },
  headerCopy: { flex: 1 },
  title: { color: '#173F25', fontSize: 18, lineHeight: 24 },
  subtitle: { color: '#71867A', fontSize: 13, lineHeight: 18, marginTop: 3 },
  leafBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#DFF5E6', alignItems: 'center', justifyContent: 'center' },
  progressRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 18, marginTop: 3, marginBottom: 12 },
  progressTrack: { height: 4, flex: 1, borderRadius: 2, backgroundColor: '#DDE8DF' },
  progressActive: { backgroundColor: green },
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 20 },
  eligibilityCard: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 14, borderWidth: 1, borderColor: '#D7EBDD', backgroundColor: 'rgba(237,249,239,0.96)', paddingHorizontal: 14, marginBottom: 20 },
  checkIcon: { width: 30, height: 30, borderRadius: 16, backgroundColor: '#198344', alignItems: 'center', justifyContent: 'center' },
  warningIcon: { backgroundColor: '#A37400' },
  flex: { flex: 1 },
  cardHeading: { color: '#214C32', fontSize: 15, lineHeight: 21 },
  mutedText: { color: '#728579', fontSize: 13, lineHeight: 18, marginTop: 3 },
  fieldHeading: { color: '#244C34', fontSize: 15, lineHeight: 21, marginBottom: 9 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  choiceChip: { minHeight: 40, borderWidth: 1, borderColor: '#BFD6C5', borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.92)' },
  choiceChipSelected: { backgroundColor: green, borderColor: green },
  choiceText: { color: '#40634C', fontSize: 13, lineHeight: 18 },
  choiceTextSelected: { color: '#FFF' },
  quantityCard: { minHeight: 82, borderRadius: 14, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E1ECE3', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 18 },
  quantityButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E6F5E9', alignItems: 'center', justifyContent: 'center' },
  quantityValue: { color: '#163F2A', fontSize: 26, fontWeight: '800' },
  sectorCard: { minHeight: 72, borderRadius: 13, borderWidth: 1, borderColor: '#D3E5D7', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  sectorIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E6F5E9', alignItems: 'center', justifyContent: 'center' },
  safeNote: { minHeight: 50, borderRadius: 12, backgroundColor: '#EAF7EC', flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, marginTop: 14 },
  safeNoteText: { color: '#376647', fontSize: 12, lineHeight: 17, flex: 1 },
  warningText: { color: '#806300' },
  safeYes: { color: green, fontSize: 13 },
  selectCard: { minHeight: 70, borderRadius: 13, borderWidth: 1, borderColor: '#E3ECE4', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  selectCardSelected: { borderColor: '#5D9A6D', backgroundColor: '#F3FAF4' },
  selfDeliveryCard: { minHeight: 70, borderRadius: 13, borderWidth: 1, borderColor: '#E3ECE4', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 3 },
  selfDeliveryIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E7F5E9', alignItems: 'center', justifyContent: 'center' },
  hintCard: { minHeight: 58, borderRadius: 12, backgroundColor: '#EDF7EF', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, marginTop: 14 },
  hintText: { color: '#52715B', fontSize: 12, lineHeight: 17, flex: 1 },
  reviewCard: { borderWidth: 1, borderColor: '#E0EAE2', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.97)', paddingHorizontal: 14, paddingVertical: 8, marginTop: 9 },
  reviewRow: { minHeight: 44, borderBottomWidth: 1, borderBottomColor: '#EEF2EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  reviewValue: { color: '#254632', fontSize: 13, lineHeight: 18, textAlign: 'right', flexShrink: 1 },
  editButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 14 },
  editText: { color: green, fontSize: 13 },
  successCard: { minHeight: 148, borderWidth: 1, borderColor: '#E0EAE2', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.97)', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  successCheck: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#E5F5E8', alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  successTitle: { color: '#214C32', fontSize: 19, lineHeight: 25 },
  waitingCard: { minHeight: 68, borderRadius: 13, backgroundColor: '#FFF8E3', flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 14, marginTop: 11 },
  waitingTitle: { color: '#725F14', fontSize: 14, lineHeight: 20 },
  waitingText: { color: '#85763A', fontSize: 12, lineHeight: 17, marginTop: 3 },
  statusItem: { minHeight: 72, borderWidth: 1, borderColor: '#E2EAE3', borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.97)', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, marginTop: 9 },
  statusItemComplete: { borderColor: '#D7EBDD' },
  statusIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F0F3F0', alignItems: 'center', justifyContent: 'center' },
  statusIconComplete: { backgroundColor: '#E5F5E8' },
  historySummary: { color: '#365641', fontSize: 14, lineHeight: 20, marginTop: 2, marginBottom: 9 },
  periodRow: { marginTop: -7, marginBottom: 14 },
  historyCard: { borderWidth: 1, borderColor: '#E1EAE2', borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.97)', padding: 14, marginBottom: 10 },
  historyCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  savedBadge: { borderRadius: 10, backgroundColor: '#E4F4E7', paddingHorizontal: 9, paddingVertical: 5 },
  savedBadgeText: { color: green, fontSize: 11 },
  historyMeta: { color: '#5C7463', fontSize: 12, lineHeight: 17, marginTop: 8 },
  referenceSmall: { color: '#71907A', fontSize: 11, marginTop: 5 },
  emptyCard: { minHeight: 132, borderWidth: 1, borderColor: '#E1EAE2', borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.97)', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 14 },
  footer: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12 },
  primaryButton: { minHeight: 54, flex: 1, borderRadius: 12, backgroundColor: green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  primaryButtonText: { color: '#FFF', fontSize: 14 },
  disabledButton: { backgroundColor: '#9BAAA3' },
  reviewFooter: { flexDirection: 'row', gap: 8 },
  secondaryButton: { minHeight: 52, minWidth: 82, borderRadius: 12, borderWidth: 1, borderColor: '#BBD3C0', backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  secondaryButtonText: { color: green, fontSize: 13 },
  historyFooter: { height: 55, borderTopWidth: 1, borderTopColor: '#D9E9DC', backgroundColor: 'rgba(255,255,255,0.98)', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginHorizontal: -15, marginBottom: -8 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  navLabel: { color: '#648074', fontSize: 11, lineHeight: 15, marginTop: 3 },
  pressed: { opacity: 0.78 },
});
