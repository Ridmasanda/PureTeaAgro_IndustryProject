import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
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
  getFactoryTraceability,
  type FactoryTraceability,
  type TraceCollection,
  type TraceInspection,
  type TraceSprayRecord,
} from '@/services/factory-traceability-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function formatDate(value: string | null | undefined) {
  if (!value) return 'Not recorded';
  const [year, month, day] = value.slice(0, 10).split('-');
  const monthName = new Intl.DateTimeFormat('en', {
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
  return `${day} ${monthName} ${year}`;
}

export default function FactoryTraceabilityScreen() {
  const [code, setCode] = useState('');
  const [trace, setTrace] = useState<FactoryTraceability | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function search() {
    const lookup = code.trim();
    if (!lookup || loading) return;
    setLoading(true);
    setError('');
    setTrace(null);
    try {
      setTrace(await getFactoryTraceability(lookup));
    } catch (searchError) {
      setError(errorMessage(searchError));
    } finally {
      setLoading(false);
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to factory books"
            onPress={() => router.back()}
            style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#274434" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>Traceability</ThemedText>
          <BrandHeaderLogo />
        </View>
        <View style={styles.intro}>
          <ThemedText type="smallBold" style={styles.title}>Tea Traceability</ThemedText>
          <ThemedText type="small" style={styles.subtitle}>
            Search a collection, batch, or dispatch code in your factory.
          </ThemedText>
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <MaterialCommunityIcons name="magnify" size={17} color="#819187" />
              <TextInput
                accessibilityLabel="Collection, batch, or dispatch code"
                autoCapitalize="characters"
                onChangeText={setCode}
                onSubmitEditing={() => { void search(); }}
                placeholder="Collection / batch / dispatch code"
                placeholderTextColor="#8B9990"
                returnKeyType="search"
                style={styles.searchInput}
                value={code}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search traceability"
              disabled={!code.trim() || loading}
              onPress={() => { void search(); }}
              style={({ pressed }) => [
                styles.searchButton,
                (!code.trim() || loading) && styles.disabledButton,
                pressed && styles.pressed,
              ]}>
              {loading
                ? <ActivityIndicator color="#FFFFFF" size="small" />
                : <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />}
            </Pressable>
          </View>
          {error ? <ThemedText type="small" style={styles.errorText}>{error}</ThemedText> : null}
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {!trace && !loading && !error ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="timeline-text-outline" size={32} color="#5D9271" />
              <ThemedText type="small" style={styles.emptyText}>
                Enter a code to view its farm-to-dispatch records.
              </ThemedText>
            </View>
          ) : null}

          {trace ? (
            <>
              <View style={styles.matchCard}>
                <MaterialCommunityIcons name="check-decagram-outline" size={19} color="#188653" />
                <View style={styles.matchInfo}>
                  <ThemedText type="smallBold" style={styles.matchCode}>{trace.matchedCode}</ThemedText>
                  <ThemedText type="small" style={styles.matchType}>
                    Matched {trace.matchedType}
                  </ThemedText>
                </View>
              </View>

              <TraceSection title="Processing batches" icon="cog-transfer-outline" count={trace.batches.length}>
                {trace.batches.map((batch) => (
                  <View key={batch.id} style={styles.dataCard}>
                    <ThemedText type="smallBold" style={styles.cardTitle}>{batch.batch_code}</ThemedText>
                    <InfoRow label="Manufactured" value={formatDate(batch.manufactured_date)} />
                    <InfoRow label="Stage / status" value={`${batch.current_stage} · ${batch.status}`} />
                    <InfoRow label="Input" value={`${batch.input_weight_kg} kg`} />
                    <InfoRow
                      label="Output"
                      value={batch.output_weight_kg === null ? 'Not recorded' : `${batch.output_weight_kg} kg`}
                    />
                  </View>
                ))}
              </TraceSection>

              <TraceSection title="Dispatch records" icon="truck-outline" count={trace.dispatches.length}>
                {trace.dispatches.map((dispatch) => (
                  <View key={dispatch.id} style={styles.dataCard}>
                    <View style={styles.cardHeader}>
                      <ThemedText type="smallBold" style={styles.cardTitle}>{dispatch.dispatch_code}</ThemedText>
                      <StatusBadge label={dispatch.status} warning={dispatch.status !== 'Dispatched'} />
                    </View>
                    <InfoRow label="Batch / grade" value={`${dispatch.batch_code} · ${dispatch.grade}`} />
                    <InfoRow label="Quantity" value={`${dispatch.quantity} ${dispatch.unit}`} />
                    <InfoRow label="Destination" value={dispatch.destination} />
                    <InfoRow label="Vehicle" value={dispatch.vehicle_number} />
                    <InfoRow label="Packed" value={formatDate(dispatch.packed_date)} />
                  </View>
                ))}
              </TraceSection>

              <TraceSection title="Green leaf collections" icon="leaf" count={trace.collections.length}>
                {trace.collections.map((collection) => (
                  <CollectionCard key={collection.id} collection={collection} />
                ))}
              </TraceSection>

              <TraceSection title="Spray and PHI records" icon="spray" count={trace.sprayRecords.length}>
                {trace.sprayRecords.map((application) => (
                  <SprayCard key={application.id} application={application} />
                ))}
              </TraceSection>

              <TraceSection title="Inspection findings" icon="clipboard-check-outline" count={trace.inspections.length}>
                {trace.inspections.map((inspection) => (
                  <InspectionCard key={inspection.id} inspection={inspection} />
                ))}
                {trace.collections.length > 0 && trace.inspections.length === 0 ? (
                  <ThemedText type="small" style={styles.noRecords}>
                    No inspection visits are recorded for these lands.
                  </ThemedText>
                ) : null}
              </TraceSection>
            </>
          ) : null}
        </ScrollView>
        <FactoryOfficerBottomNav activeTab="Books" />
      </SafeAreaView>
    </ImageBackground>
  );
}

function CollectionCard({ collection }: { collection: TraceCollection }) {
  const phiStatus = collection.phi_status ?? 'UNVERIFIED';
  const warning = phiStatus !== 'VALID';
  return (
    <View style={[styles.dataCard, warning && styles.warningCard]}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold" style={styles.cardTitle}>
          {collection.collection_code ?? 'Collection code unavailable'}
        </ThemedText>
        <StatusBadge label={phiStatus} warning={warning} />
      </View>
      <InfoRow
        label="Farmer"
        value={`${collection.farmer_name}${collection.farmer_code ? ` · ${collection.farmer_code}` : ''}`}
      />
      <InfoRow label="Land" value={collection.land_name} />
      <InfoRow label="Location" value={collection.land_location || collection.land_address || 'Not recorded'} />
      <InfoRow label="Sector" value={collection.sector_name ?? 'Land-wide'} />
      <InfoRow
        label="Collected / plucked"
        value={`${formatDate(collection.collection_date)} / ${formatDate(collection.plucked_date)}`}
      />
      <InfoRow label="Weight" value={`${collection.weight_kg} kg`} />
      <InfoRow label="PHI safe date" value={formatDate(collection.phi_safe_date)} />
      {collection.factory_review_reason ? (
        <ThemedText type="small" style={styles.warningText}>{collection.factory_review_reason}</ThemedText>
      ) : null}
    </View>
  );
}

function SprayCard({ application }: { application: TraceSprayRecord }) {
  const status = application.status.toLowerCase();
  const warning = status !== 'verified' || application.effective_phi_days === null;
  const label = status === 'rejected' ? 'Rejected'
    : status === 'verified' ? 'Verified' : 'Unverified';
  return (
    <View style={[styles.dataCard, warning && styles.warningCard]}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold" style={styles.cardTitle}>{application.product_name}</ThemedText>
        <StatusBadge label={label} warning={warning} />
      </View>
      <InfoRow label="Land" value={application.land_name} />
      <InfoRow label="Type / applied" value={`${application.chemical_type} · ${formatDate(application.application_date)}`} />
      <InfoRow label="Quantity" value={`${application.quantity} ${application.unit}`} />
      <InfoRow label="PHI" value={application.effective_phi_days === null ? 'Not configured' : `${application.effective_phi_days} days`} />
      <InfoRow label="Safe date" value={formatDate(application.phi_safe_date)} />
      <InfoRow
        label="Sector scope"
        value={application.sectors.length === 0 ? 'Land-wide' : application.sectors.map((sector) => sector.name).join(', ')}
      />
    </View>
  );
}

function InspectionCard({ inspection }: { inspection: TraceInspection }) {
  const warning = inspection.status === 'follow_up_required'
    || inspection.record_status !== 'submitted';
  const status = inspection.status === 'follow_up_required'
    ? 'Follow-up required'
    : inspection.record_status === 'submitted' ? 'Submitted' : inspection.record_status;
  return (
    <View style={[styles.dataCard, warning && styles.warningCard]}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold" style={styles.cardTitle}>{inspection.visit_code}</ThemedText>
        <StatusBadge label={status} warning={warning} />
      </View>
      <InfoRow label="Farmer / land" value={`${inspection.farmer_name} · ${inspection.land_name}`} />
      <InfoRow label="Inspector" value={inspection.inspector_name} />
      <InfoRow label="Visit date" value={formatDate(inspection.visit_date)} />
      <InfoRow label="Finding" value={`${inspection.advice_category}: ${inspection.advice_text}`} />
      <InfoRow label="Next visit" value={inspection.next_visit_date ? formatDate(inspection.next_visit_date) : 'Not scheduled'} />
    </View>
  );
}

function TraceSection({
  title,
  icon,
  count,
  children,
}: {
  title: string;
  icon: IconName;
  count: number;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <MaterialCommunityIcons name={icon} size={17} color="#19804E" />
        <ThemedText type="smallBold" style={styles.sectionTitle}>{title}</ThemedText>
        <ThemedText type="small" style={styles.sectionCount}>{count}</ThemedText>
      </View>
      {count > 0 ? children : (
        <ThemedText type="small" style={styles.noRecords}>No linked records.</ThemedText>
      )}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <ThemedText type="small" style={styles.infoLabel}>{label}</ThemedText>
      <ThemedText type="small" style={styles.infoValue}>{value}</ThemedText>
    </View>
  );
}

function StatusBadge({ label, warning }: { label: string; warning: boolean }) {
  return (
    <View style={[styles.badge, warning ? styles.warningBadge : styles.validBadge]}>
      <ThemedText type="smallBold" style={[styles.badgeText, warning ? styles.warningText : styles.validText]}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.76)' },
  safeArea: { flex: 1 },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(43, 76, 53, 0.08)' },
  backButton: { width: 28, height: 36, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 16 },
  intro: { paddingHorizontal: 13, paddingTop: 11, paddingBottom: 5 },
  title: { color: '#183E2A', fontSize: 17 },
  subtitle: { color: '#728176', fontSize: 9, lineHeight: 14, marginTop: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  searchBox: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 9, borderWidth: 1, borderColor: '#DCE8DC', borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.96)' },
  searchInput: { flex: 1, height: 38, color: '#3E5145', fontSize: 9, paddingVertical: 0 },
  searchButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#075D38' },
  disabledButton: { opacity: 0.55 },
  pressed: { opacity: 0.82 },
  errorText: { color: '#A43D2F', fontSize: 9, marginTop: 6 },
  content: { flexGrow: 1, gap: 7, paddingHorizontal: 11, paddingTop: 6, paddingBottom: 14 },
  emptyState: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 25, paddingVertical: 42 },
  emptyText: { color: '#738177', fontSize: 10, textAlign: 'center', lineHeight: 16 },
  matchCard: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: '#DCE8DC', backgroundColor: 'rgba(255,255,255,0.96)' },
  matchInfo: { flex: 1 },
  matchCode: { color: '#254633', fontSize: 11 },
  matchType: { color: '#728176', fontSize: 8, marginTop: 2, textTransform: 'capitalize' },
  section: { gap: 6, marginTop: 5 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  sectionTitle: { flex: 1, color: '#254633', fontSize: 11 },
  sectionCount: { color: '#789080', fontSize: 9 },
  dataCard: { gap: 5, padding: 10, borderRadius: 11, borderWidth: 1, borderColor: '#E1E9E1', backgroundColor: 'rgba(255,255,255,0.97)' },
  warningCard: { borderColor: '#E8C4B8', backgroundColor: 'rgba(255,248,245,0.98)' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  cardTitle: { flex: 1, color: '#34473A', fontSize: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  infoLabel: { width: 90, color: '#85938A', fontSize: 8, lineHeight: 12 },
  infoValue: { flex: 1, color: '#495A4E', fontSize: 8, lineHeight: 12 },
  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 9 },
  validBadge: { backgroundColor: '#DDF5E5' },
  warningBadge: { backgroundColor: '#FCE7DE' },
  badgeText: { fontSize: 7 },
  validText: { color: '#178249' },
  warningText: { color: '#A43D2F', fontSize: 8 },
  noRecords: { color: '#849188', fontSize: 8, paddingHorizontal: 4, paddingVertical: 3 },
});
