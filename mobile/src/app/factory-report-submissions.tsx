import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import {
  getFactoryReportSubmission,
  getFactoryReportSubmissions,
  submitFactoryReportDraft,
  type FactoryReportSubmission,
} from '@/services/factory-report-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const reportTitles: Record<FactoryReportSubmission['reportType'], string> = {
  green_leaf: 'Green Leaf Collection',
  chemical_usage: 'Chemical Usage',
  production: 'Production',
  tea_dispatch: 'Tea Dispatch',
  phi_traceability: 'PHI & Traceability',
  field_diary: 'Field Diary',
};

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(displayValue).join(', ') || '-';
  if (typeof value === 'object') return JSON.stringify(value) ?? '-';
  return String(value);
}

function statusColor(status: FactoryReportSubmission['status']) {
  if (status === 'Approved' || status === 'Verified') return styles.statusGreen;
  if (status === 'Returned') return styles.statusRed;
  if (status === 'Submitted') return styles.statusBlue;
  return styles.statusGray;
}

export default function FactoryReportSubmissionsScreen() {
  const [submissions, setSubmissions] = useState<FactoryReportSubmission[]>([]);
  const [selected, setSelected] = useState<FactoryReportSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submittingId, setSubmittingId] = useState('');
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const loadSubmissions = useCallback(async () => {
    try {
      setError('');
      setSubmissions(await getFactoryReportSubmissions());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load report submissions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadSubmissions();
  }, [loadSubmissions]));

  const openSubmission = async (submission: FactoryReportSubmission) => {
    setSelected(submission);
    setActionMessage('');
    try {
      setSelected(await getFactoryReportSubmission(submission.id));
    } catch (loadError) {
      setActionMessage(loadError instanceof Error ? loadError.message : 'Could not load the saved snapshot.');
    }
  };

  const submitDraft = async () => {
    if (!selected?.canSubmit) return;
    setSubmittingId(selected.id);
    setActionMessage('');
    try {
      const nextSubmission = await submitFactoryReportDraft(selected.id);
      setSelected(nextSubmission);
      await loadSubmissions();
    } catch (submitError) {
      setActionMessage(submitError instanceof Error ? submitError.message : 'Could not submit the saved draft.');
    } finally {
      setSubmittingId('');
    }
  };

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#274434" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>Report Submissions</ThemedText>
          <BrandHeaderLogo />
        </View>
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            void loadSubmissions();
          }} />}
          showsVerticalScrollIndicator={false}>
          {submissions.map((submission) => (
            <Pressable
              accessibilityRole="button"
              key={submission.id}
              onPress={() => void openSubmission(submission)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={styles.cardTop}>
                <View style={styles.reportIcon}>
                  <MaterialCommunityIcons name={reportIcon(submission.reportType)} size={18} color="#167A4D" />
                </View>
                <View style={styles.cardCopy}>
                  <ThemedText type="smallBold" style={styles.reportTitle}>{reportTitles[submission.reportType]}</ThemedText>
                  <ThemedText type="small" style={styles.submittedBy}>{submission.createdByName || 'Factory Officer'}</ThemedText>
                </View>
                <View style={[styles.statusBadge, statusColor(submission.status)]}>
                  <ThemedText type="smallBold" style={styles.statusText}>{submission.status}</ThemedText>
                </View>
              </View>
              <ThemedText type="small" style={styles.dateText}>
                {formatDateTime(submission.submittedAt ?? submission.createdAt)}
              </ThemedText>
            </Pressable>
          ))}
          {loading ? <ActivityIndicator color="#167A4D" /> : null}
          {!loading && error ? <ThemedText accessibilityRole="alert" type="small" style={styles.message}>{error}</ThemedText> : null}
          {!loading && !error && submissions.length === 0 ? (
            <ThemedText type="small" style={styles.message}>No report drafts or submissions yet.</ThemedText>
          ) : null}
        </ScrollView>
        <FactoryOfficerBottomNav activeTab="Reports" />
        <Modal
          transparent
          visible={selected !== null}
          animationType="slide"
          onRequestClose={() => setSelected(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <ThemedText type="smallBold" style={styles.modalTitle}>
                  {selected ? reportTitles[selected.reportType] : 'Report snapshot'}
                </ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel="Close snapshot" onPress={() => setSelected(null)}>
                  <MaterialCommunityIcons name="close" size={20} color="#526258" />
                </Pressable>
              </View>
              {selected ? (
                <>
                  <View style={styles.snapshotMeta}>
                    <ThemedText type="small" style={styles.snapshotMetaText}>Status: {selected.status}</ThemedText>
                    <ThemedText type="small" style={styles.snapshotMetaText}>Saved: {formatDateTime(selected.createdAt)}</ThemedText>
                  </View>
                  <ScrollView contentContainerStyle={styles.snapshotSections}>
                    {selected.snapshot.sections.map((section) => (
                      <View key={section.title} style={styles.snapshotSection}>
                        <ThemedText type="smallBold" style={styles.sectionTitle}>{section.title}</ThemedText>
                        {section.rows.map((row, index) => (
                          <View key={String(row.id ?? index)} style={styles.snapshotRow}>
                            {section.columns.map((column) => (
                              <View key={column.key} style={styles.snapshotValue}>
                                <ThemedText type="small" style={styles.snapshotLabel}>{column.label}</ThemedText>
                                <ThemedText type="smallBold" style={styles.snapshotText}>{displayValue(row[column.key])}</ThemedText>
                              </View>
                            ))}
                          </View>
                        ))}
                        {section.rows.length === 0 ? <ThemedText type="small" style={styles.message}>No records in this snapshot.</ThemedText> : null}
                      </View>
                    ))}
                  </ScrollView>
                  {actionMessage ? <ThemedText accessibilityRole="alert" type="small" style={styles.actionMessage}>{actionMessage}</ThemedText> : null}
                  {selected.canSubmit ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={submittingId === selected.id}
                      onPress={() => void submitDraft()}
                      style={({ pressed }) => [styles.submitButton, (pressed || submittingId === selected.id) && styles.pressed]}>
                      <ThemedText type="smallBold" style={styles.submitText}>
                        {submittingId === selected.id ? 'Submitting…' : 'Submit Draft'}
                      </ThemedText>
                    </Pressable>
                  ) : null}
                  {selected.status === 'Approved' ? (
                    <ThemedText type="small" style={styles.lockedMessage}>Approved reports are locked.</ThemedText>
                  ) : null}
                </>
              ) : null}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
}

function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { timeZone: 'Asia/Colombo' });
}

function reportIcon(type: FactoryReportSubmission['reportType']): IconName {
  if (type === 'green_leaf') return 'leaf';
  if (type === 'chemical_usage') return 'flask-outline';
  if (type === 'production') return 'factory';
  if (type === 'tea_dispatch') return 'truck-delivery-outline';
  if (type === 'phi_traceability') return 'shield-check-outline';
  return 'clipboard-text-outline';
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.82)' },
  safeArea: { flex: 1 },
  header: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: 'rgba(43, 76, 53, 0.08)' },
  backButton: { width: 28, height: 36, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 14 },
  list: { flexGrow: 1, gap: 8, paddingHorizontal: 11, paddingVertical: 10 },
  card: { padding: 10, borderRadius: 11, borderWidth: 1, borderColor: '#E0E9DF', backgroundColor: 'rgba(255,255,255,0.96)' },
  pressed: { opacity: 0.82 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reportIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E7F4E9' },
  cardCopy: { flex: 1 },
  reportTitle: { color: '#314438', fontSize: 10 },
  submittedBy: { color: '#819087', fontSize: 8, marginTop: 2 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  statusGreen: { backgroundColor: '#DFF3E5' },
  statusBlue: { backgroundColor: '#E2EDF9' },
  statusGray: { backgroundColor: '#EEF0EE' },
  statusRed: { backgroundColor: '#FBE5E2' },
  statusText: { color: '#405447', fontSize: 8 },
  dateText: { color: '#718177', fontSize: 8, marginTop: 7 },
  message: { color: '#6B7B70', fontSize: 10, textAlign: 'center', paddingVertical: 12 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,25,0.34)' },
  modalCard: { maxHeight: '88%', paddingHorizontal: 14, paddingTop: 13, paddingBottom: 18, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFFFFF' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { flex: 1, color: '#254331', fontSize: 13 },
  snapshotMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 8 },
  snapshotMetaText: { color: '#718177', fontSize: 8 },
  snapshotSections: { gap: 8, paddingBottom: 8 },
  snapshotSection: { padding: 8, borderRadius: 9, borderWidth: 1, borderColor: '#E0E9DF' },
  sectionTitle: { color: '#254331', fontSize: 10, marginBottom: 4 },
  snapshotRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingVertical: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E8EEE8' },
  snapshotValue: { minWidth: '45%', flexGrow: 1 },
  snapshotLabel: { color: '#748277', fontSize: 7 },
  snapshotText: { color: '#35473A', fontSize: 8, marginTop: 1 },
  submitButton: { minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#167A4D' },
  submitText: { color: '#FFFFFF', fontSize: 9 },
  actionMessage: { color: '#9F3A32', fontSize: 9, paddingVertical: 5 },
  lockedMessage: { color: '#718177', fontSize: 9, textAlign: 'center', paddingVertical: 8 },
});
