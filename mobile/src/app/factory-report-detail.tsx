import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  Platform,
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
  createFactoryReportDraft,
  getFactoryReport,
  submitFactoryReportDraft,
  type FactoryReport,
  type FactoryReportFilters,
  type FactoryReportSubmission,
  type FactoryReportType,
} from '@/services/factory-report-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type StatusFilter = 'status' | 'phiStatus' | null;

const reportMeta: Record<FactoryReportType, { title: string; icon: IconName }> = {
  green_leaf: { title: 'Green Leaf Collection Report', icon: 'leaf' },
  chemical_usage: { title: 'Chemical Usage Report', icon: 'flask-outline' },
  production: { title: 'Production Report', icon: 'factory' },
  tea_dispatch: { title: 'Tea Dispatch Report', icon: 'truck-delivery-outline' },
  phi_traceability: { title: 'PHI & Traceability Report', icon: 'shield-check-outline' },
  field_diary: { title: 'Field Diary Report', icon: 'clipboard-text-outline' },
};

const reportTypes = Object.keys(reportMeta) as FactoryReportType[];

function isReportType(value: string | string[] | undefined): value is FactoryReportType {
  return typeof value === 'string' && reportTypes.includes(value as FactoryReportType);
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map((item) => displayValue(item)).join(', ') || '-';
  if (typeof value === 'object') return JSON.stringify(value) ?? '-';
  return String(value);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

function ReportFilterInput({
  label,
  value,
  placeholder,
  onChangeText,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.filterField}>
      <ThemedText type="small" style={styles.filterLabel}>{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#819187"
        style={styles.filterInput}
        value={value}
      />
    </View>
  );
}

export default function FactoryReportDetailScreen() {
  const { reportType: rawReportType } = useLocalSearchParams<{ reportType?: string }>();
  const reportType = isReportType(rawReportType) ? rawReportType : null;
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [farmer, setFarmer] = useState('');
  const [fieldOfficer, setFieldOfficer] = useState('');
  const [batch, setBatch] = useState('');
  const [grade, setGrade] = useState('');
  const [search, setSearch] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('');
  const [phiStatus, setPhiStatus] = useState('');
  const [report, setReport] = useState<FactoryReport | null>(null);
  const [savedDraft, setSavedDraft] = useState<FactoryReportSubmission | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [exportError, setExportError] = useState('');
  const requestVersion = useRef(0);

  const filters = useMemo<FactoryReportFilters>(() => ({
    ...(isIsoDate(dateFrom) ? { dateFrom } : {}),
    ...(isIsoDate(dateTo) ? { dateTo } : {}),
    ...(farmer.trim() ? { farmer: farmer.trim() } : {}),
    ...(fieldOfficer.trim() ? { fieldOfficer: fieldOfficer.trim() } : {}),
    ...(batch.trim() ? { batch: batch.trim() } : {}),
    ...(grade.trim() ? { grade: grade.trim() } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(code.trim() ? { code: code.trim() } : {}),
    ...(status ? { status } : {}),
    ...(phiStatus ? { phiStatus } : {}),
  }), [dateFrom, dateTo, farmer, fieldOfficer, batch, grade, search, code, status, phiStatus]);

  const loadReport = useCallback(async () => {
    const requestId = ++requestVersion.current;
    if (!reportType) {
      setError('This report type is not supported.');
      setReport(null);
      setLoading(false);
      return;
    }
    if ((dateFrom.length >= 10 && !isIsoDate(dateFrom))
      || (dateTo.length >= 10 && !isIsoDate(dateTo))) {
      setReport(null);
      setError('Enter dates in YYYY-MM-DD format.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (isIsoDate(dateFrom) && isIsoDate(dateTo) && dateFrom > dateTo) {
      setReport(null);
      setError('The start date cannot be after the end date.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (reportType === 'phi_traceability' && !code.trim()) {
      setReport(null);
      setError('');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      setError('');
      const result = await getFactoryReport(reportType, filters);
      if (requestId === requestVersion.current) setReport(result);
    } catch (loadError) {
      if (requestId === requestVersion.current) {
        setReport(null);
        setError(loadError instanceof Error ? loadError.message : 'Could not load the factory report.');
      }
    } finally {
      if (requestId === requestVersion.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [
    reportType, dateFrom, dateTo, code, filters,
  ]);

  useFocusEffect(useCallback(() => {
    void loadReport();
  }, [loadReport]));

  const rowCount = report?.sections.reduce((count, item) => count + item.rows.length, 0) ?? 0;
  const statusOptions = reportType === 'green_leaf'
    ? ['pending', 'confirmed', 'held', 'rejected']
    : reportType === 'production'
      ? ['Processing', 'Completed']
      : reportType === 'tea_dispatch'
        ? ['Pending', 'Dispatched']
        : [];
  const filterOptions = statusFilter === 'phiStatus'
    ? ['VALID', 'FLAGGED', 'UNVERIFIED']
    : statusOptions;
  const filterTitle = statusFilter === 'phiStatus' ? 'PHI status' : 'Report status';
  const hasDateFilters = reportType !== 'phi_traceability';
  const hasValidDateFilters = (!dateFrom || isIsoDate(dateFrom))
    && (!dateTo || isIsoDate(dateTo))
    && !(isIsoDate(dateFrom) && isIsoDate(dateTo) && dateFrom > dateTo);

  const saveDraft = async () => {
    if (!reportType) return;
    setSaving(true);
    setActionMessage('');
    try {
      const nextDraft = await createFactoryReportDraft(reportType, filters);
      setSavedDraft(nextDraft);
      setActionMessage('Filtered data saved as a Draft snapshot.');
    } catch (saveError) {
      setActionMessage(saveError instanceof Error ? saveError.message : 'Could not save the report draft.');
    } finally {
      setSaving(false);
    }
  };

  const submitDraft = async () => {
    if (!savedDraft) {
      setActionMessage('Save a Draft snapshot before submitting.');
      return;
    }
    setSubmitting(true);
    setActionMessage('');
    try {
      const submitted = await submitFactoryReportDraft(savedDraft.id);
      setSavedDraft(submitted);
      setActionMessage('Report submitted. The snapshot is now locked.');
    } catch (submitError) {
      setActionMessage(submitError instanceof Error ? submitError.message : 'Could not submit the report.');
    } finally {
      setSubmitting(false);
    }
  };

  const exportPdf = async () => {
    if (!report) return;
    setExporting(true);
    setExportError('');
    try {
      const htmlSections = report.sections.map((item) => {
        const headers = item.columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join('');
        const rows = item.rows.map((row) => `<tr>${item.columns
          .map((column) => `<td>${escapeHtml(displayValue(row[column.key]))}</td>`)
          .join('')}</tr>`).join('');
        return `<h2>${escapeHtml(item.title)}</h2><table><thead><tr>${headers}</tr></thead>
          <tbody>${rows || `<tr><td colspan="${item.columns.length || 1}">No records</td></tr>`}</tbody></table>`;
      }).join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        body { font-family: Arial, sans-serif; color: #263b2d; padding: 20px; }
        h1 { color: #17643e; font-size: 20px; } h2 { font-size: 14px; margin-top: 22px; }
        table { border-collapse: collapse; width: 100%; font-size: 9px; margin-bottom: 14px; }
        th, td { border: 1px solid #cbd8cd; padding: 6px; text-align: left; vertical-align: top; }
        th { background: #e9f4eb; } tr { page-break-inside: avoid; }
      </style></head><body><h1>${escapeHtml(report.title)}</h1>
        <p>Records: ${rowCount}. Units are reported per row and are not combined.</p>
        ${htmlSections}</body></html>`;
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const file = await Print.printToFileAsync({ html });
        if (!await Sharing.isAvailableAsync()) throw new Error('PDF sharing is not available on this device.');
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Export ${report.title}`,
          UTI: 'com.adobe.pdf',
        });
      }
    } catch (exportFailure) {
      setExportError(exportFailure instanceof Error ? exportFailure.message : 'Could not export the PDF report.');
    } finally {
      setExporting(false);
    }
  };

  const updateFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setSavedDraft(null);
    setActionMessage('');
  };

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#274434" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>{reportType ? reportMeta[reportType].title : 'Factory Report'}</ThemedText>
          <BrandHeaderLogo />
        </View>
        <View style={styles.content}>
          {hasDateFilters ? (
            <View style={styles.dateRow}>
              <ReportFilterInput label="From date" placeholder="YYYY-MM-DD" value={dateFrom} onChangeText={updateFilter(setDateFrom)} />
              <ReportFilterInput label="To date" placeholder="YYYY-MM-DD" value={dateTo} onChangeText={updateFilter(setDateTo)} />
            </View>
          ) : null}
          {reportType === 'phi_traceability' ? (
            <ReportFilterInput label="Collection, batch or dispatch code" placeholder="Enter a traceability code" value={code} onChangeText={updateFilter(setCode)} />
          ) : null}
          {reportType === 'green_leaf' || reportType === 'chemical_usage' || reportType === 'production' ? (
            <View style={styles.filterRow}>
              <ReportFilterInput label="Farmer" placeholder="Search farmer" value={farmer} onChangeText={updateFilter(setFarmer)} />
              {reportType !== 'green_leaf' ? (
                <ReportFilterInput label="Field Officer" placeholder="Search officer" value={fieldOfficer} onChangeText={updateFilter(setFieldOfficer)} />
              ) : null}
            </View>
          ) : null}
          {reportType === 'production' || reportType === 'tea_dispatch' ? (
            <View style={styles.filterRow}>
              <ReportFilterInput label="Batch" placeholder="Search batch code" value={batch} onChangeText={updateFilter(setBatch)} />
              {reportType === 'tea_dispatch' ? (
                <ReportFilterInput label="Grade" placeholder="Search grade" value={grade} onChangeText={updateFilter(setGrade)} />
              ) : null}
            </View>
          ) : null}
          {reportType !== 'phi_traceability' ? (
            <View style={styles.filterRow}>
              <ReportFilterInput
                label="Search"
                placeholder={reportType === 'green_leaf'
                  ? 'Collection ID, farmer or code'
                  : reportType === 'chemical_usage'
                    ? 'Chemical, activity or land'
                    : reportType === 'production'
                      ? 'Batch or source collection'
                      : 'Dispatch, batch or destination'}
                value={search}
                onChangeText={updateFilter(setSearch)}
              />
              <View style={styles.statusFilters}>
                {statusOptions.length > 0 ? (
                  <FilterButton label={status || 'All statuses'} onPress={() => setStatusFilter('status')} />
                ) : null}
                {reportType === 'green_leaf' ? (
                  <FilterButton label={phiStatus || 'All PHI statuses'} onPress={() => setStatusFilter('phiStatus')} />
                ) : null}
              </View>
            </View>
          ) : null}
          <View style={styles.actionsRow}>
            <ThemedText type="smallBold" style={styles.countText}>Records: {rowCount}</ThemedText>
            <Pressable
              accessibilityRole="button"
              disabled={!report || exporting}
              onPress={() => void exportPdf()}
              style={({ pressed }) => [styles.smallAction, (pressed || !report || exporting) && styles.disabled]}>
              {exporting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialCommunityIcons name="file-pdf-box" size={16} color="#FFFFFF" />}
              <ThemedText type="smallBold" style={styles.actionText}>{exporting ? 'PDF…' : 'PDF'}</ThemedText>
            </Pressable>
          </View>
          {savedDraft ? (
            <ThemedText type="small" style={styles.draftInfo}>
              Saved snapshot: {savedDraft.status} · {new Date(savedDraft.createdAt).toLocaleString()}
            </ThemedText>
          ) : null}
          {actionMessage ? <ThemedText accessibilityRole="alert" type="small" style={styles.actionMessage}>{actionMessage}</ThemedText> : null}
          {exportError ? <ThemedText accessibilityRole="alert" type="small" style={styles.errorText}>{exportError}</ThemedText> : null}
          <ScrollView
            contentContainerStyle={styles.reportSections}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
              setRefreshing(true);
              void loadReport();
            }} />}
            showsVerticalScrollIndicator={false}>
            {report?.sections.map((item) => (
              <View key={item.title} style={styles.sectionCard}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>{item.title}</ThemedText>
                {item.rows.map((row, rowIndex) => (
                  <View key={String(row.id ?? rowIndex)} style={styles.dataRow}>
                    {item.columns.map((column) => (
                      <View key={column.key} style={styles.dataCell}>
                        <ThemedText type="small" style={styles.dataLabel}>{column.label}</ThemedText>
                        <ThemedText type="smallBold" style={styles.dataValue}>{displayValue(row[column.key])}</ThemedText>
                      </View>
                    ))}
                  </View>
                ))}
                {item.rows.length === 0 ? <ThemedText type="small" style={styles.emptyText}>No records match these filters.</ThemedText> : null}
              </View>
            ))}
            {loading ? <ActivityIndicator color="#167A4D" /> : null}
            {!loading && error ? <ThemedText accessibilityRole="alert" type="small" style={styles.errorText}>{error}</ThemedText> : null}
            {!loading && report && rowCount === 0 ? <ThemedText type="small" style={styles.emptyText}>No report records found.</ThemedText> : null}
          </ScrollView>
          <View style={styles.submitActions}>
            <Pressable
              accessibilityRole="button"
              disabled={!reportType || !report || !hasValidDateFilters || saving || submitting || loading}
              onPress={() => void saveDraft()}
              style={({ pressed }) => [styles.secondaryAction, (pressed || saving || loading || !hasValidDateFilters) && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.secondaryActionText}>{saving ? 'Saving…' : 'Save Draft'}</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!savedDraft?.canSubmit || submitting || saving}
              onPress={() => void submitDraft()}
              style={({ pressed }) => [styles.primaryAction, (pressed || !savedDraft?.canSubmit || submitting) && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.actionText}>{submitting ? 'Submitting…' : 'Submit Draft'}</ThemedText>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('./factory-report-submissions')} style={styles.submissionsLink}>
            <ThemedText type="smallBold" style={styles.submissionsLinkText}>View report submissions and statuses</ThemedText>
          </Pressable>
        </View>
        <FactoryOfficerBottomNav activeTab="Reports" />
        <Modal
          transparent
          visible={statusFilter !== null}
          animationType="fade"
          onRequestClose={() => setStatusFilter(null)}>
          <Pressable style={styles.modalBackdrop} onPress={() => setStatusFilter(null)}>
            <View style={styles.modalCard}>
              <ThemedText type="smallBold" style={styles.modalTitle}>Filter by {filterTitle}</ThemedText>
              <ScrollView style={styles.modalOptions}>
                {['All', ...filterOptions].map((option) => (
                  <Pressable
                    accessibilityRole="button"
                    key={option}
                    onPress={() => {
                      if (statusFilter === 'status') setStatus(option === 'All' ? '' : option);
                      if (statusFilter === 'phiStatus') setPhiStatus(option === 'All' ? '' : option);
                      setStatusFilter(null);
                      setSavedDraft(null);
                    }}
                    style={styles.modalOption}>
                    <ThemedText type="small" style={styles.modalOptionText}>{option}</ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
}

function FilterButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.filterButton}>
      <ThemedText type="small" numberOfLines={1} style={styles.filterButtonText}>{label}</ThemedText>
      <MaterialCommunityIcons name="chevron-down" size={14} color="#66796D" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.82)' },
  safeArea: { flex: 1 },
  header: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: 'rgba(43, 76, 53, 0.08)' },
  backButton: { width: 28, height: 36, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 13 },
  content: { flex: 1, paddingHorizontal: 11, paddingTop: 8, paddingBottom: 6 },
  dateRow: { flexDirection: 'row', gap: 7 },
  filterRow: { flexDirection: 'row', gap: 7, marginTop: 6 },
  filterField: { flex: 1, marginBottom: 4 },
  filterLabel: { color: '#718177', fontSize: 8, marginBottom: 2 },
  filterInput: { minHeight: 34, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: '#DFE8DF', backgroundColor: 'rgba(255,255,255,0.94)', color: '#35473A', fontSize: 9 },
  statusFilters: { flex: 1, justifyContent: 'center', gap: 5 },
  filterButton: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: '#DFE8DF', backgroundColor: 'rgba(255,255,255,0.94)' },
  filterButtonText: { flex: 1, color: '#35473A', fontSize: 8 },
  actionsRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  countText: { color: '#526258', fontSize: 9 },
  smallAction: { minHeight: 29, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, borderRadius: 7, backgroundColor: '#167A4D' },
  actionText: { color: '#FFFFFF', fontSize: 8 },
  draftInfo: { color: '#4C745A', fontSize: 8, marginBottom: 3 },
  actionMessage: { color: '#256344', fontSize: 9, paddingVertical: 4 },
  errorText: { color: '#9F3A32', fontSize: 10, paddingVertical: 6 },
  reportSections: { gap: 7, paddingBottom: 8 },
  sectionCard: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: '#E0E9DF', backgroundColor: 'rgba(255,255,255,0.96)' },
  sectionTitle: { color: '#254331', fontSize: 10, marginBottom: 4 },
  dataRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E8EEE8' },
  dataCell: { minWidth: '45%', flexGrow: 1 },
  dataLabel: { color: '#748277', fontSize: 7 },
  dataValue: { color: '#35473A', fontSize: 8, marginTop: 1 },
  emptyText: { color: '#6B7B70', fontSize: 10, textAlign: 'center', paddingVertical: 14 },
  submitActions: { flexDirection: 'row', gap: 7, paddingTop: 5 },
  secondaryAction: { flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: '#167A4D', backgroundColor: '#FFFFFF' },
  secondaryActionText: { color: '#167A4D', fontSize: 9 },
  primaryAction: { flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#167A4D' },
  disabled: { opacity: 0.58 },
  submissionsLink: { minHeight: 27, alignItems: 'center', justifyContent: 'center' },
  submissionsLinkText: { color: '#1B754A', fontSize: 8 },
  modalBackdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 26, backgroundColor: 'rgba(20,35,25,0.34)' },
  modalCard: { maxHeight: '80%', padding: 15, borderRadius: 14, backgroundColor: '#FFFFFF' },
  modalTitle: { color: '#254331', fontSize: 13, marginBottom: 7 },
  modalOptions: { flexGrow: 0 },
  modalOption: { minHeight: 39, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E7ECE7' },
  modalOptionText: { color: '#405447', fontSize: 11 },
});
