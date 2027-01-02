import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import { ThemedText } from '@/components/themed-text';
import {
  createProcessingBatch,
  getEligibleProcessingCollections,
  getProcessingBatch,
  getProcessingBatchOptions,
  getProcessingBatches,
  updateProcessingBatchStage,
  type EligibleProcessingCollection,
  type ProcessingBatch,
  type ProcessingStage,
} from '@/services/factory-processing-batch-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Screen = 'list' | 'create' | 'update' | 'detail';
type PickerOption = { label: string; value: string };

const green = '#087B4A';
const stages: ProcessingStage[] = [
  'Withering',
  'Rolling',
  'Fermentation',
  'Drying',
  'Sorting',
  'Completed',
];
const stageIcons: IconName[] = [
  'weather-windy',
  'cog-outline',
  'fruit-cherries',
  'weather-sunny',
  'view-grid-outline',
  'check-circle-outline',
];

function colomboDateTime() {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}`,
  };
}

function formatKg(value: number) {
  return value.toFixed(3).replace(/\.?0+$/, '');
}

function formatColomboDateTime(value: string) {
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(new Date(value));
}

function nextStage(current: ProcessingStage): ProcessingStage | null {
  const index = stages.indexOf(current);
  return index >= 0 && index < stages.length - 1 ? stages[index + 1] : null;
}

function BottomNavigation() {
  return <FactoryOfficerBottomNav activeTab="Books" />;
}

function AppFrame({
  title,
  children,
  onBack,
}: {
  title: string;
  children: ReactNode;
  onBack: () => void;
}) {
  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={20} color="#274434" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>{title}</ThemedText>
          <BrandHeaderLogo />
        </View>
        {children}
        <BottomNavigation />
      </SafeAreaView>
    </ImageBackground>
  );
}

export default function TeaProductionScreen() {
  const [screen, setScreen] = useState<Screen>('list');
  const [batches, setBatches] = useState<ProcessingBatch[]>([]);
  const [collections, setCollections] = useState<EligibleProcessingCollection[]>([]);
  const [factoryName, setFactoryName] = useState<string | null>(null);
  const [officerName, setOfficerName] = useState('');
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<ProcessingBatch | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [collectionPickerVisible, setCollectionPickerVisible] = useState(false);
  const [manufacturedDate, setManufacturedDate] = useState(colomboDateTime().date);
  const [inputQuantity, setInputQuantity] = useState('');
  const [stageDate, setStageDate] = useState(colomboDateTime().date);
  const [stageTime, setStageTime] = useState(colomboDateTime().time);
  const [stageQuantity, setStageQuantity] = useState('');
  const [stageRemarks, setStageRemarks] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      getProcessingBatches(),
      getEligibleProcessingCollections(),
      getProcessingBatchOptions(),
    ])
      .then(([batchRows, eligibleCollections, options]) => {
        if (!active) return;
        setBatches(batchRows);
        setCollections(eligibleCollections);
        setFactoryName(options.factoryName);
        setOfficerName(options.responsibleOfficerName);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load Tea Production.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  const activeBatches = batches.filter((batch) => batch.status !== 'Completed');
  const selectedCollection = collections.find((collection) => collection.id === selectedCollectionId) ?? null;
  const computedNextStage = selectedBatch ? nextStage(selectedBatch.currentStage) : null;
  const screenTitle = screen === 'list'
    ? 'Tea Production'
    : screen === 'create'
      ? 'Create Processing Batch'
      : screen === 'update'
        ? 'Update Processing Stage'
        : 'Batch Details';

  const retryLoad = () => {
    setLoading(true);
    setError('');
    setRefreshToken((value) => value + 1);
  };

  const openCreate = () => {
    const today = colomboDateTime().date;
    setSelectedBatch(null);
    setSelectedCollectionId('');
    setManufacturedDate(today);
    setInputQuantity('');
    setError('');
    setNotice('');
    setScreen('create');
  };

  const chooseCollection = (collectionId: string) => {
    const collection = collections.find((item) => item.id === collectionId);
    setSelectedCollectionId(collectionId);
    setInputQuantity(collection ? formatKg(collection.remainingWeightKg) : '');
    setCollectionPickerVisible(false);
  };

  const saveBatch = async () => {
    if (!selectedCollection) {
      setError('Select an eligible confirmed collection.');
      return;
    }
    const quantityKg = Number(inputQuantity);
    if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
      setError('Enter a quantity greater than zero.');
      return;
    }
    if (quantityKg > selectedCollection.remainingWeightKg) {
      setError(`Quantity exceeds the ${formatKg(selectedCollection.remainingWeightKg)} kg remaining from this collection.`);
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const batch = await createProcessingBatch({
        collectionId: selectedCollection.id,
        quantityKg,
        manufacturedDate,
      });
      setBatches((current) => [batch, ...current.filter((item) => item.id !== batch.id)]);
      setNotice(`Created ${batch.batchCode}.`);
      setScreen('list');
      try {
        const [batchRows, eligibleCollections] = await Promise.all([
          getProcessingBatches(),
          getEligibleProcessingCollections(),
        ]);
        setBatches(batchRows);
        setCollections(eligibleCollections);
      } catch (refreshError) {
        setError(refreshError instanceof Error
          ? `Created ${batch.batchCode}, but refresh failed: ${refreshError.message}`
          : `Created ${batch.batchCode}, but the list could not be refreshed.`);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not create the processing batch.');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (batch: ProcessingBatch) => {
    setSelectedBatch(batch);
    setScreen('detail');
    setDetailLoading(true);
    setError('');
    try {
      const detailedBatch = await getProcessingBatch(batch.id);
      setSelectedBatch(detailedBatch);
      setBatches((current) => current.map((item) => item.id === detailedBatch.id ? detailedBatch : item));
    } catch (detailError) {
      setError(detailError instanceof Error ? detailError.message : 'Could not load batch details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const openUpdate = (batch: ProcessingBatch) => {
    if (batch.status === 'Completed' || !nextStage(batch.currentStage)) return;
    const localNow = colomboDateTime();
    setSelectedBatch(batch);
    setStageDate(localNow.date);
    setStageTime(localNow.time);
    setStageQuantity(formatKg(batch.currentQuantityKg));
    setStageRemarks('');
    setError('');
    setNotice('');
    setScreen('update');
  };

  const saveStage = async () => {
    if (!selectedBatch || !computedNextStage) {
      setError('This batch has no further processing stage.');
      return;
    }
    const quantityKg = Number(stageQuantity);
    if (!Number.isFinite(quantityKg) || quantityKg <= 0 || quantityKg > selectedBatch.currentQuantityKg) {
      setError(`Enter a positive quantity no greater than ${formatKg(selectedBatch.currentQuantityKg)} kg.`);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(stageDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(stageTime)) {
      setError('Enter a valid date and 24-hour time.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateProcessingBatchStage(selectedBatch.id, {
        recordedAt: `${stageDate}T${stageTime}:00+05:30`,
        quantityKg,
        remarks: stageRemarks,
      });
      setSelectedBatch(updated);
      setBatches((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(`${updated.batchCode} advanced to ${updated.currentStage}.`);
      setScreen('detail');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update the processing stage.');
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    if (screen === 'list') {
      router.back();
      return;
    }
    setError('');
    setNotice('');
    setScreen(screen === 'update' ? 'detail' : 'list');
  };

  return (
    <AppFrame title={screenTitle} onBack={goBack}>
      {error ? <MessageBox message={error} error /> : null}
      {notice ? <MessageBox message={notice} /> : null}
      {loading ? (
        <View style={styles.centerMessage}>
          <ThemedText type="small" style={styles.emptyText}>Loading processing batches…</ThemedText>
        </View>
      ) : null}

      {!loading && screen === 'list' ? (
        <View style={styles.listScreen}>
          <View style={styles.actionRow}>
            <ActionButton
              icon="plus-circle-outline"
              label="Create Processing Batch"
              onPress={openCreate}
            />
            <ActionButton
              icon="refresh"
              label="Update Batch"
              secondary
              disabled={activeBatches.length === 0}
              onPress={() => activeBatches[0] && openUpdate(activeBatches[0])}
            />
          </View>
          <View style={styles.listHeading}>
            <View>
              <ThemedText type="smallBold" style={styles.listTitle}>Processing Batches</ThemedText>
              <ThemedText type="small" style={styles.listSubtitle}>
                {batches.length} total · {activeBatches.length} active · {batches.length - activeBatches.length} completed
              </ThemedText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh batches" onPress={retryLoad} style={styles.refreshButton}>
              <MaterialCommunityIcons name="refresh" size={15} color={green} />
            </Pressable>
          </View>
          {!factoryName ? (
            <MessageBox message="Your account is not assigned to a configured factory. No batches can be loaded or created." error />
          ) : null}
          <ScrollView contentContainerStyle={styles.batchList} showsVerticalScrollIndicator={false}>
            {batches.map((batch) => (
              <BatchCard
                key={batch.id}
                batch={batch}
                onPress={() => void openDetails(batch)}
                onUpdate={() => openUpdate(batch)}
              />
            ))}
            {batches.length === 0 ? (
              <ThemedText type="small" style={styles.emptyText}>No processing batches for this factory yet.</ThemedText>
            ) : null}
          </ScrollView>
        </View>
      ) : null}

      {!loading && screen === 'create' ? (
        <ScrollView
          contentContainerStyle={styles.formScreen}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.batchIdCard}>
            <View style={styles.batchIdIcon}>
              <MaterialCommunityIcons name="barcode" size={17} color="#12804D" />
            </View>
            <View style={styles.batchIdText}>
              <ThemedText type="smallBold" style={styles.formLabel}>Batch Code</ThemedText>
              <ThemedText type="small" style={styles.formHint}>Generated when saved</ThemedText>
            </View>
            <View style={styles.batchIdPill}>
              <ThemedText type="smallBold" style={styles.batchIdPillText}>BATCH-xxxxx</ThemedText>
            </View>
          </View>
          <FormSelect
            icon="leaf"
            label="Eligible Green Leaf Collection"
            placeholder="Select confirmed collection"
            value={selectedCollection
              ? `${selectedCollection.collectionCode ?? selectedCollection.id} · ${formatKg(selectedCollection.remainingWeightKg)} kg left`
              : ''}
            onPress={() => setCollectionPickerVisible(true)}
          />
          {selectedCollection ? (
            <View style={styles.sourceCard}>
              <MetaLine icon="account-outline" label="Farmer" value={selectedCollection.farmerName} />
              <MetaLine icon="map-marker-outline" label="Source / Tea Land" value={`${selectedCollection.sourceName ?? 'Farmer delivery'} · ${selectedCollection.landName}`} />
              <MetaLine icon="scale-balance" label="Remaining Collection Weight" value={`${formatKg(selectedCollection.remainingWeightKg)} kg`} />
            </View>
          ) : null}
          <FormInput
            icon="scale-balance"
            label="Batch Input Quantity"
            placeholder="Enter quantity"
            value={inputQuantity}
            onChangeText={setInputQuantity}
            trailing="kg"
            keyboardType="decimal-pad"
          />
          <FormInput
            icon="calendar-outline"
            label="Manufactured Date (Asia/Colombo)"
            placeholder="YYYY-MM-DD"
            value={manufacturedDate}
            onChangeText={setManufacturedDate}
          />
          <View style={styles.readOnlyCard}>
            <MetaLine icon="factory" label="Factory" value={factoryName ?? 'Not assigned'} />
            <MetaLine icon="account-check-outline" label="Responsible Officer" value={officerName || 'Logged-in Factory Officer'} />
          </View>
          <PrimaryButton
            icon="plus-circle-outline"
            label={saving ? 'Creating…' : 'Create Batch'}
            onPress={() => void saveBatch()}
            disabled={saving || !factoryName}
          />
          {selectedCollection ? (
            <ThemedText type="small" style={styles.formHint}>
              Collection weight: {formatKg(selectedCollection.weightKg)} kg · already used: {formatKg(selectedCollection.usedWeightKg)} kg
            </ThemedText>
          ) : null}
        </ScrollView>
      ) : null}

      {!loading && screen === 'update' && selectedBatch && computedNextStage ? (
        <View style={styles.updateScreen}>
          <ScrollView
            contentContainerStyle={styles.updateForm}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.batchIdRow}>
              <View style={styles.fieldIcon}>
                <MaterialCommunityIcons name="barcode" size={15} color="#12804D" />
              </View>
              <View style={styles.batchNumberContent}>
                <ThemedText type="smallBold" style={styles.formLabel}>Batch Code</ThemedText>
                <View style={styles.readOnlyValue}>
                  <ThemedText type="smallBold" style={styles.fieldValue}>{selectedBatch.batchCode}</ThemedText>
                </View>
              </View>
            </View>
            <FormInput
              icon="chart-timeline-variant"
              label="Current Stage"
              placeholder=""
              value={selectedBatch.currentStage}
              onChangeText={() => {}}
              editable={false}
            />
            <FormInput
              icon="send-outline"
              label="Next Stage (fixed order)"
              placeholder=""
              value={computedNextStage}
              onChangeText={() => {}}
              editable={false}
            />
            <View style={styles.splitRow}>
              <FormInput
                icon="calendar-outline"
                label="Date (Asia/Colombo)"
                placeholder="YYYY-MM-DD"
                value={stageDate}
                onChangeText={setStageDate}
              />
              <FormInput
                icon="clock-outline"
                label="Time"
                placeholder="HH:MM"
                value={stageTime}
                onChangeText={setStageTime}
              />
            </View>
            <FormInput
              icon="scale-balance"
              label={`Stage Quantity (max ${formatKg(selectedBatch.currentQuantityKg)} kg)`}
              placeholder="Enter quantity"
              value={stageQuantity}
              onChangeText={setStageQuantity}
              trailing="kg"
              keyboardType="decimal-pad"
            />
            <FormInput
              icon="file-document-outline"
              label="Remarks"
              placeholder="Enter stage remarks (optional)"
              value={stageRemarks}
              onChangeText={setStageRemarks}
              multiline
            />
            <PrimaryButton
              icon="refresh"
              label={saving ? 'Updating…' : `Record ${computedNextStage}`}
              onPress={() => void saveStage()}
              disabled={saving}
            />
          </ScrollView>
          <StageProgress currentStage={selectedBatch.currentStage} />
        </View>
      ) : null}

      {!loading && screen === 'detail' && selectedBatch ? (
        <ScrollView contentContainerStyle={styles.detailScreen} showsVerticalScrollIndicator={false}>
          {detailLoading ? <ThemedText type="small" style={styles.emptyText}>Loading batch details…</ThemedText> : null}
          <View style={styles.batchIdCard}>
            <View style={styles.batchIdIcon}>
              <MaterialCommunityIcons name="barcode" size={17} color="#12804D" />
            </View>
            <View style={styles.batchIdText}>
              <ThemedText type="smallBold" style={styles.formLabel}>{selectedBatch.batchCode}</ThemedText>
              <ThemedText type="small" style={styles.formHint}>{selectedBatch.status}</ThemedText>
            </View>
            {selectedBatch.phiIssue ? (
              <View style={styles.phiBadge}>
                <ThemedText type="smallBold" style={styles.phiBadgeText}>PHI ISSUE</ThemedText>
              </View>
            ) : null}
          </View>
          <StageProgress currentStage={selectedBatch.currentStage} />
          <View style={styles.readOnlyCard}>
            <MetaLine icon="calendar-outline" label="Manufactured Date" value={selectedBatch.manufacturedDate} />
            <MetaLine icon="account-check-outline" label="Responsible Officer" value={selectedBatch.responsibleOfficerName} />
            <MetaLine icon="scale-balance" label="Input Weight" value={`${formatKg(selectedBatch.inputWeightKg)} kg`} />
            <MetaLine icon="scale" label="Current Stage Weight" value={`${formatKg(selectedBatch.currentQuantityKg)} kg`} />
            <MetaLine icon="package-variant" label="Output Weight" value={selectedBatch.outputWeightKg === null ? 'Not completed' : `${formatKg(selectedBatch.outputWeightKg)} kg`} />
          </View>
          {selectedBatch.dispatchBlocked ? (
            <MessageBox message="A source collection is no longer PHI-valid. This batch is retained, but dispatch use is blocked." error />
          ) : null}
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" style={styles.sectionTitle}>Source Collections</ThemedText>
            {selectedBatch.sourceCollections.map((source) => (
              <View key={source.collectionId} style={styles.historyItem}>
                <ThemedText type="smallBold" style={styles.historyTitle}>
                  {source.collectionCode ?? source.collectionId}
                </ThemedText>
                <ThemedText type="small" style={styles.historyText}>
                  {source.farmerName} · {source.landName} · {formatKg(source.quantityKg)} kg
                </ThemedText>
                {source.phiStatus !== 'VALID' ? (
                  <ThemedText type="small" style={styles.phiBadgeText}>PHI: {source.phiStatus}</ThemedText>
                ) : null}
              </View>
            ))}
          </View>
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" style={styles.sectionTitle}>Stage History</ThemedText>
            {selectedBatch.stageHistory.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <ThemedText type="smallBold" style={styles.historyTitle}>{item.stage} · {formatKg(item.quantityKg)} kg</ThemedText>
                <ThemedText type="small" style={styles.historyText}>{formatColomboDateTime(item.recordedAt)} · {item.recordedByName}</ThemedText>
                {item.remarks ? <ThemedText type="small" style={styles.historyText}>{item.remarks}</ThemedText> : null}
              </View>
            ))}
          </View>
          {selectedBatch.status !== 'Completed' ? (
            <PrimaryButton
              icon="refresh"
              label={`Update to ${nextStage(selectedBatch.currentStage) ?? 'next stage'}`}
              onPress={() => openUpdate(selectedBatch)}
              disabled={detailLoading}
            />
          ) : null}
        </ScrollView>
      ) : null}

      {!loading && error && screen === 'list' && batches.length === 0 ? (
        <View style={styles.centerMessage}>
          <Pressable accessibilityRole="button" onPress={retryLoad} style={styles.retryButton}>
            <ThemedText type="smallBold" style={styles.retryText}>Retry</ThemedText>
          </Pressable>
        </View>
      ) : null}

      <OptionModal
        visible={collectionPickerVisible}
        title="Select Eligible Green Leaf Collection"
        options={collections.map((collection) => ({
          value: collection.id,
          label: `${collection.collectionCode ?? collection.id} · ${collection.farmerName} · ${formatKg(collection.remainingWeightKg)} kg remaining`,
        }))}
        selected={selectedCollectionId}
        onClose={() => setCollectionPickerVisible(false)}
        onSelect={chooseCollection}
      />
    </AppFrame>
  );
}

function BatchCard({
  batch,
  onPress,
  onUpdate,
}: {
  batch: ProcessingBatch;
  onPress: () => void;
  onUpdate: () => void;
}) {
  const currentIndex = stages.indexOf(batch.currentStage);
  const completed = batch.status === 'Completed';
  const statusColor = completed ? '#75859A' : batch.currentStage === 'Drying' ? '#1689D5' : green;
  const firstSource = batch.sourceCollections[0];
  return (
    <View style={styles.batchCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View batch ${batch.batchCode}, ${batch.currentStage}`}
        onPress={onPress}>
        <View style={styles.batchHeader}>
          <ThemedText type="smallBold" style={styles.batchId}>{batch.batchCode}</ThemedText>
          <View style={[styles.statusPill, { backgroundColor: `${statusColor}1C` }]}>
            <ThemedText type="smallBold" style={[styles.statusPillText, { color: statusColor }]}>{batch.status}</ThemedText>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={15} color="#98A49B" />
        </View>
        <BatchMeta
          icon="leaf"
          text={firstSource
            ? `${firstSource.collectionCode ?? 'Collection'} · ${firstSource.farmerName} / ${firstSource.landName}`
            : 'Source collection details unavailable'}
        />
        <BatchMeta icon="scale-balance" text={`Input ${formatKg(batch.inputWeightKg)} kg · Current ${formatKg(batch.currentQuantityKg)} kg`} />
        <BatchMeta icon="calendar-outline" text={`Manufactured: ${batch.manufacturedDate}`} />
        {batch.dispatchBlocked ? (
          <BatchMeta icon="alert-circle-outline" text="PHI issue · dispatch blocked" />
        ) : null}
        <View style={styles.stageTrack}>
          {stages.map((stage, index) => {
            const isComplete = completed || index < currentIndex;
            const isCurrent = !completed && index === currentIndex;
            const color = isComplete || isCurrent ? '#07935A' : '#D5DEE4';
            return (
              <View key={stage} style={styles.stageNodeWrap}>
                {index > 0 ? (
                  <View style={[styles.stageConnector, (isComplete || isCurrent) && styles.stageConnectorActive]} />
                ) : null}
                <View style={[
                  styles.stageNode,
                  { borderColor: color, backgroundColor: isComplete ? '#07935A' : '#FFFFFF' },
                  isCurrent && styles.stageNodeCurrent,
                ]}>
                  {isComplete ? <MaterialCommunityIcons name="check" size={9} color="#FFFFFF" /> : null}
                  {isCurrent ? <View style={styles.stageDot} /> : null}
                </View>
                <ThemedText
                  type="small"
                  style={[styles.stageLabel, isCurrent && styles.stageLabelCurrent]}>
                  {stage}
                </ThemedText>
              </View>
            );
          })}
        </View>
      </Pressable>
      {!completed ? (
        <ActionButton
          icon="refresh"
          label={`Update to ${nextStage(batch.currentStage) ?? 'next stage'}`}
          secondary
          onPress={onUpdate}
        />
      ) : null}
    </View>
  );
}

function BatchMeta({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.batchMeta}>
      <MaterialCommunityIcons name={icon} size={11} color="#71837A" />
      <ThemedText type="small" style={styles.batchMetaText}>{text}</ThemedText>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        secondary && styles.actionButtonSecondary,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <MaterialCommunityIcons name={icon} size={13} color={secondary ? green : '#FFFFFF'} />
      <ThemedText
        type="smallBold"
        style={[styles.actionButtonText, secondary && styles.actionButtonTextSecondary]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function FormLabel({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.formLabelRow}>
      <View style={styles.fieldIcon}>
        <MaterialCommunityIcons name={icon} size={13} color="#16804E" />
      </View>
      <ThemedText type="smallBold" style={styles.formLabel}>{label}</ThemedText>
    </View>
  );
}

function FormInput({
  icon,
  label,
  placeholder,
  value,
  onChangeText,
  trailing,
  multiline = false,
  keyboardType,
  editable = true,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  trailing?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'decimal-pad';
  editable?: boolean;
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <View style={[styles.inputWrap, multiline && styles.multilineWrap, !editable && styles.readOnlyInput]}>
        <TextInput
          accessibilityLabel={label}
          editable={editable}
          keyboardType={keyboardType}
          multiline={multiline}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#8C9A91"
          style={[styles.input, multiline && styles.multilineInput, !editable && styles.readOnlyText]}
          textAlignVertical={multiline ? 'top' : 'center'}
          value={value}
        />
        {trailing ? <ThemedText type="small" style={styles.inputTrailing}>{trailing}</ThemedText> : null}
      </View>
    </View>
  );
}

function FormSelect({
  icon,
  label,
  placeholder,
  value,
  onPress,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.inputWrap}>
        <ThemedText type="small" style={[styles.input, !value && styles.placeholder]}>{value || placeholder}</ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={15} color="#829188" />
      </Pressable>
    </View>
  );
}

function PrimaryButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, disabled && styles.disabled, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={14} color="#FFFFFF" />
      <ThemedText type="smallBold" style={styles.primaryButtonText}>{label}</ThemedText>
    </Pressable>
  );
}

function StageProgress({ currentStage }: { currentStage: ProcessingStage }) {
  const currentIndex = stages.indexOf(currentStage);
  const completed = currentStage === 'Completed';
  return (
    <View style={styles.stageProgressCard}>
      {stages.map((stage, index) => {
        const selected = index === currentIndex;
        const done = completed || index < currentIndex;
        return (
          <View key={stage} style={styles.progressItem}>
            <View style={[
              styles.progressCircle,
              selected && styles.progressCircleSelected,
              done && styles.progressCircleDone,
            ]}>
              {done && !selected
                ? <MaterialCommunityIcons name="check" size={11} color="#FFFFFF" />
                : <MaterialCommunityIcons name={stageIcons[index]} size={11} color={selected ? '#FFFFFF' : '#8292A0'} />}
            </View>
            <ThemedText type="small" style={[styles.progressLabel, selected && styles.progressLabelSelected]}>
              {stage}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

function MetaLine({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.metaLine}>
      <MaterialCommunityIcons name={icon} size={12} color="#71837A" />
      <ThemedText type="small" style={styles.metaLabel}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.metaValue}>{value}</ThemedText>
    </View>
  );
}

function MessageBox({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <View style={[styles.messageBox, error && styles.errorBox]}>
      <ThemedText type="small" style={[styles.messageText, error && styles.errorText]}>{message}</ThemedText>
    </View>
  );
}

function OptionModal({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selected?: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <View style={styles.modalCard}>
          <ThemedText type="smallBold" style={styles.modalTitle}>{title}</ThemedText>
          <ScrollView style={styles.modalOptions} keyboardShouldPersistTaps="handled">
            {options.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                onPress={() => onSelect(option.value)}
                style={styles.modalOption}>
                <ThemedText type="small" style={[styles.modalOptionText, option.value === selected && styles.modalOptionSelected]}>
                  {option.label}
                </ThemedText>
                {option.value === selected ? <MaterialCommunityIcons name="check" size={15} color={green} /> : null}
              </Pressable>
            ))}
            {options.length === 0 ? (
              <ThemedText type="small" style={styles.emptyText}>No eligible collections are available.</ThemedText>
            ) : null}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.modalCancel}>
            <ThemedText type="smallBold" style={styles.modalCancelText}>Cancel</ThemedText>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.76)' },
  safeArea: { flex: 1 },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43, 76, 53, 0.08)',
  },
  backButton: { width: 25, height: 34, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1C462F', fontSize: 13 },
  listScreen: { flex: 1, paddingHorizontal: 9, paddingTop: 6 },
  actionRow: { flexDirection: 'row', gap: 6 },
  actionButton: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    borderRadius: 15,
    backgroundColor: '#07834C',
  },
  actionButtonSecondary: {
    borderWidth: 1,
    borderColor: '#72B48A',
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  actionButtonText: { flexShrink: 1, color: '#FFFFFF', fontSize: 8, textAlign: 'center' },
  actionButtonTextSecondary: { color: green },
  disabled: { opacity: 0.5 },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 5,
  },
  listTitle: { color: '#263A2E', fontSize: 10, lineHeight: 14 },
  listSubtitle: { color: '#7A887E', fontSize: 7, lineHeight: 10 },
  refreshButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  batchList: { flexGrow: 1, gap: 6, paddingBottom: 8 },
  batchCard: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E8DF',
    backgroundColor: 'rgba(255,255,255,0.97)',
  },
  pressed: { opacity: 0.84 },
  batchHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  batchId: { flex: 1, color: '#31463A', fontSize: 8 },
  statusPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  statusPillText: { fontSize: 6, lineHeight: 8 },
  batchMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 14 },
  batchMetaText: { flex: 1, color: '#64736A', fontSize: 7, lineHeight: 9 },
  stageTrack: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingHorizontal: 2 },
  stageNodeWrap: { flex: 1, alignItems: 'center', position: 'relative' },
  stageConnector: { position: 'absolute', height: 1.5, width: '100%', left: '-50%', top: 6, backgroundColor: '#D8E0E2' },
  stageConnectorActive: { backgroundColor: '#078F58' },
  stageNode: { zIndex: 1, width: 12, height: 12, borderWidth: 1.2, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  stageNodeCurrent: { backgroundColor: '#FFFFFF', borderWidth: 2 },
  stageDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#07935A' },
  stageLabel: { color: '#839087', fontSize: 5.5, lineHeight: 8, marginTop: 2, textAlign: 'center' },
  stageLabelCurrent: { color: green, fontWeight: '700' },
  formScreen: { flexGrow: 1, gap: 6, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 11 },
  batchIdCard: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDEBE1',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  batchIdIcon: { width: 25, height: 25, borderRadius: 7, backgroundColor: '#E8F6EC', alignItems: 'center', justifyContent: 'center' },
  batchIdText: { flex: 1 },
  batchIdPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: '#E0F7E8' },
  batchIdPillText: { color: '#14804B', fontSize: 7 },
  formGroup: { flex: 1, marginBottom: 2 },
  formLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
  fieldIcon: { width: 23, height: 23, borderRadius: 12, backgroundColor: '#E5F4E9', alignItems: 'center', justifyContent: 'center' },
  formLabel: { color: '#405347', fontSize: 7.5, lineHeight: 11 },
  formHint: { color: '#849087', fontSize: 6, lineHeight: 8 },
  inputWrap: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 29,
    paddingHorizontal: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DFE9E0',
    backgroundColor: 'rgba(255,255,255,0.97)',
  },
  input: { flex: 1, minHeight: 30, color: '#3E5145', fontSize: 8, paddingVertical: 0 },
  inputTrailing: { color: '#7A887F', fontSize: 7 },
  placeholder: { color: '#8C9A91' },
  readOnlyInput: { backgroundColor: '#F4F7F4' },
  readOnlyText: { color: '#64736A' },
  multilineWrap: { minHeight: 54, alignItems: 'flex-start', paddingTop: 6 },
  multilineInput: { minHeight: 43, textAlignVertical: 'top' },
  splitRow: { flexDirection: 'row', gap: 6 },
  primaryButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 4,
    borderRadius: 8,
    backgroundColor: '#07804B',
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 8 },
  sourceCard: { padding: 7, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: '#E0E8DF' },
  readOnlyCard: { padding: 7, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: '#E0E8DF' },
  metaLine: { minHeight: 21, flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaLabel: { color: '#758178', fontSize: 7 },
  metaValue: { flex: 1, color: '#435348', fontSize: 7, textAlign: 'right' },
  updateScreen: { flex: 1, paddingHorizontal: 9, paddingTop: 6, paddingBottom: 5 },
  updateForm: { flexGrow: 1, gap: 7, paddingBottom: 8 },
  batchIdRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  batchNumberContent: { flex: 1 },
  readOnlyValue: { minHeight: 30, justifyContent: 'center', paddingHorizontal: 8, marginTop: 2, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: '#DFE9E0' },
  fieldValue: { color: '#405247', fontSize: 8 },
  stageProgressCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', minHeight: 55, paddingHorizontal: 3, marginTop: 5, marginBottom: 7, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.95)', borderWidth: 1, borderColor: '#E1EAE0' },
  progressItem: { flex: 1, alignItems: 'center', gap: 3 },
  progressCircle: { width: 19, height: 19, borderRadius: 10, borderWidth: 1, borderColor: '#D5DEE4', backgroundColor: '#F7F9FA', alignItems: 'center', justifyContent: 'center' },
  progressCircleSelected: { borderColor: '#0A6040', backgroundColor: '#0A6040' },
  progressCircleDone: { borderColor: '#118857', backgroundColor: '#118857' },
  progressLabel: { color: '#829097', fontSize: 5, textAlign: 'center' },
  progressLabelSelected: { color: '#0B5B3C', fontWeight: '700' },
  detailScreen: { flexGrow: 1, gap: 6, paddingHorizontal: 9, paddingTop: 7, paddingBottom: 12 },
  sectionCard: { padding: 8, borderRadius: 10, borderWidth: 1, borderColor: '#E0E8DF', backgroundColor: 'rgba(255,255,255,0.97)' },
  sectionTitle: { color: '#31463A', fontSize: 9, marginBottom: 4 },
  historyItem: { paddingVertical: 5, borderTopWidth: 1, borderTopColor: '#EFF3EF' },
  historyTitle: { color: '#405347', fontSize: 8 },
  historyText: { color: '#758178', fontSize: 7, marginTop: 2 },
  phiBadge: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, backgroundColor: '#FCE7E4' },
  phiBadgeText: { color: '#A03C32', fontSize: 7 },
  messageBox: { padding: 7, marginHorizontal: 9, marginTop: 6, borderRadius: 8, backgroundColor: '#E8F5EC' },
  messageText: { color: '#126B3E', fontSize: 8 },
  errorBox: { backgroundColor: '#FCEAE7' },
  errorText: { color: '#9C352D' },
  centerMessage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#849087', fontSize: 8, textAlign: 'center', padding: 14 },
  retryButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#E4F3E8' },
  retryText: { color: green, fontSize: 8 },
  modalBackdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 26, backgroundColor: 'rgba(23, 38, 28, 0.35)' },
  modalCard: { maxHeight: '75%', padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF' },
  modalTitle: { color: '#294533', fontSize: 12, marginBottom: 6 },
  modalOptions: { maxHeight: 340 },
  modalOption: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E8EEE8' },
  modalOptionText: { flex: 1, color: '#48594D', fontSize: 9, paddingVertical: 6 },
  modalOptionSelected: { color: green, fontWeight: '700' },
  modalCancel: { alignSelf: 'flex-end', paddingHorizontal: 8, paddingTop: 9 },
  modalCancelText: { color: green, fontSize: 9 },
});
