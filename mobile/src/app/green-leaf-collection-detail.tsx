import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import {
  getFactoryGreenLeafCollection,
  reviewFactoryGreenLeafCollection,
  type FactoryGreenLeafCollection,
} from '@/services/factory-green-leaf-api';

const green = '#075D38';

export default function GreenLeafCollectionDetailScreen() {
  const { collectionId } = useLocalSearchParams<{ collectionId?: string }>();
  const [collection, setCollection] = useState<FactoryGreenLeafCollection | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadCollection = useCallback(async () => {
    if (!collectionId) {
      setError('A collection ID is required.');
      setLoading(false);
      return;
    }
    try {
      setError('');
      setCollection(await getFactoryGreenLeafCollection(collectionId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load this delivery.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [collectionId]);

  useFocusEffect(useCallback(() => {
    void loadCollection();
  }, [loadCollection]));

  async function saveReview(decision: 'confirmed' | 'held' | 'rejected') {
    if (!collection) return;
    if (!reason.trim()) {
      Alert.alert('Reason required', 'Enter a reason before saving this review.');
      return;
    }
    if (decision === 'confirmed' && collection.phiStatus !== 'VALID') {
      Alert.alert('Confirmation blocked', 'Only a delivery with VALID PHI status can be confirmed.');
      return;
    }
    setSaving(true);
    try {
      const saved = await reviewFactoryGreenLeafCollection(collection.id, decision, reason.trim());
      setCollection(saved);
      setReason('');
      Alert.alert('Review saved', `Delivery marked ${decision}.`);
    } catch (saveError) {
      Alert.alert(
        'Unable to save review',
        saveError instanceof Error ? saveError.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#274434" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>Delivery Details</ThemedText>
          <BrandHeaderLogo />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            void loadCollection();
          }} />}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {loading ? <ActivityIndicator color={green} /> : null}
          {!loading && error ? (
            <ThemedText accessibilityRole="alert" type="small" style={styles.message}>{error}</ThemedText>
          ) : null}
          {!loading && !error && collection ? (
            <>
              <View style={styles.card}>
                <ThemedText type="smallBold" style={styles.collectionCode}>
                  {collection.collectionCode || collection.id}
                </ThemedText>
                <View style={styles.statusLine}>
                  <ThemedText type="small" style={styles.statusLabel}>Review</ThemedText>
                  <ThemedText type="smallBold" style={styles.value}>
                    {collection.factoryReviewStatus.toUpperCase()}
                  </ThemedText>
                </View>
                <View style={styles.statusLine}>
                  <ThemedText type="small" style={styles.statusLabel}>PHI</ThemedText>
                  <ThemedText type="smallBold" style={styles.value}>{collection.phiStatus}</ThemedText>
                </View>
                {collection.phiSafeDate ? (
                  <DetailRow label="PHI safe date" value={collection.phiSafeDate} />
                ) : null}
                <DetailRow label="Farmer" value={collection.farmerName || 'Farmer'} />
                <DetailRow label="Farmer code" value={collection.farmerCode || '—'} />
                <DetailRow label="Tea land" value={collection.landName || '—'} />
                <DetailRow label="Plucked date" value={collection.pluckedDate || 'Unverified'} />
                <DetailRow label="Collection date" value={`${collection.collectionDate} ${collection.collectionTime}`} />
                <DetailRow label="Weight" value={`${collection.weightKg} kg`} />
                <DetailRow label="Quality" value={collection.qualityDetails.leafQuality} />
                <DetailRow label="Measured moisture" value={`${collection.qualityDetails.moisture}%`} />
                <DetailRow label="Collector" value={collection.collectorName || 'Farmer self-delivery'} />
                <DetailRow label="Vehicle" value={collection.vehicleNumber || 'Not applicable'} />
                <DetailRow label="Factory" value={collection.factoryDestination} />
                {collection.factoryReviewReason ? (
                  <DetailRow label="Review reason" value={collection.factoryReviewReason} />
                ) : null}
                {collection.qualityDetails.remarks ? (
                  <DetailRow label="Remarks" value={collection.qualityDetails.remarks} />
                ) : null}
              </View>
              <View style={styles.reviewCard}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>Review this delivery</ThemedText>
                <TextInput
                  accessibilityLabel="Review reason"
                  multiline
                  onChangeText={setReason}
                  placeholder="Enter a reason (required)"
                  placeholderTextColor="#91A096"
                  style={styles.reasonInput}
                  value={reason}
                />
                {collection.phiStatus !== 'VALID' ? (
                  <ThemedText type="small" style={styles.blockedMessage}>
                    Confirmation is disabled because this PHI status is not VALID.
                  </ThemedText>
                ) : null}
                <View style={styles.actions}>
                  <ReviewButton
                    label="Confirm"
                    icon="check"
                    disabled={saving || collection.phiStatus !== 'VALID'}
                    onPress={() => void saveReview('confirmed')}
                    tone="confirm"
                  />
                  <ReviewButton
                    label="Hold"
                    icon="pause"
                    disabled={saving}
                    onPress={() => void saveReview('held')}
                    tone="hold"
                  />
                  <ReviewButton
                    label="Reject"
                    icon="close"
                    disabled={saving}
                    onPress={() => void saveReview('rejected')}
                    tone="reject"
                  />
                </View>
                {saving ? <ActivityIndicator color={green} style={styles.saving} /> : null}
              </View>
            </>
          ) : null}
        </ScrollView>
        <FactoryOfficerBottomNav activeTab="Books" />
      </SafeAreaView>
    </ImageBackground>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText type="small" style={styles.statusLabel}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.detailValue}>{value}</ThemedText>
    </View>
  );
}

function ReviewButton({
  label,
  icon,
  disabled,
  onPress,
  tone,
}: {
  label: string;
  icon: 'check' | 'pause' | 'close';
  disabled: boolean;
  onPress: () => void;
  tone: 'confirm' | 'hold' | 'reject';
}) {
  const toneStyle = tone === 'confirm' ? styles.confirmButton
    : tone === 'hold' ? styles.holdButton : styles.rejectButton;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.reviewButton,
        toneStyle,
        (pressed || disabled) && styles.buttonDimmed,
      ]}>
      <MaterialCommunityIcons name={icon} size={15} color="#FFFFFF" />
      <ThemedText type="smallBold" style={styles.buttonText}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.82)' },
  safeArea: { flex: 1 },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43, 76, 53, 0.08)',
  },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 14 },
  content: { paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  card: {
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E9DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
    gap: 9,
  },
  collectionCode: { color: green, fontSize: 14, marginBottom: 2 },
  statusLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  statusLabel: { color: '#748277', fontSize: 10 },
  value: { color: '#31523C', fontSize: 10 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 14,
    paddingTop: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E8EEE8',
  },
  detailValue: { flex: 1, color: '#35473A', fontSize: 10, textAlign: 'right' },
  reviewCard: {
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E9DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
    gap: 9,
  },
  sectionTitle: { color: '#254331', fontSize: 12 },
  reasonInput: {
    minHeight: 70,
    padding: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DFE7DF',
    color: '#36483B',
    fontSize: 11,
    textAlignVertical: 'top',
  },
  blockedMessage: { color: '#A35A22', fontSize: 9 },
  actions: { flexDirection: 'row', gap: 7 },
  reviewButton: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 8,
  },
  confirmButton: { backgroundColor: '#168344' },
  holdButton: { backgroundColor: '#C28111' },
  rejectButton: { backgroundColor: '#C64049' },
  buttonText: { color: '#FFFFFF', fontSize: 9 },
  buttonDimmed: { opacity: 0.48 },
  saving: { marginTop: 2 },
  message: { color: '#6B7B70', fontSize: 11, textAlign: 'center', paddingVertical: 28 },
});
