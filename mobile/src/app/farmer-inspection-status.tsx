import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, Image, ImageBackground, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { authClient } from '@/services/auth-api';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type Screen = 'history' | 'details' | 'findings' | 'evidence' | 'timeline' | 'followUp';
type InspectionTone = 'green' | 'blue' | 'yellow' | 'red';

type Inspection = {
  id: string;
  date: string;
  status: string;
  tone: InspectionTone;
  sectors: string[];
  issueSectors: string[];
  land: string;
};

const inspections: Inspection[] = [
  { id: 'Inspection #001', date: '18 Sep 2026', status: 'Completed', tone: 'green', sectors: ['Sector 1', 'Sector 2', 'Sector 3'], issueSectors: [], land: 'Green Valley Tea Land' },
  { id: 'Inspection #002', date: '10 Sep 2026', status: 'In Progress', tone: 'yellow', sectors: ['Sector 2'], issueSectors: [], land: 'Sunrise Estate' },
  { id: 'Inspection #003', date: '02 Sep 2026', status: 'Scheduled', tone: 'blue', sectors: ['Sector 3'], issueSectors: [], land: 'Silver Leaf Land' },
  { id: 'Inspection #004', date: '25 Aug 2026', status: 'Follow-up Required', tone: 'red', sectors: ['Sector 1', 'Sector 2', 'Sector 3'], issueSectors: ['Sector 2'], land: 'Green Valley Tea Land' },
];

export default function FarmerInspectionStatusScreen() {
  const { visitId } = useLocalSearchParams<{ visitId?: string }>();
  const routeVisitId = Array.isArray(visitId) ? visitId[0] : visitId;
  const [screen, setScreen] = useState<Screen>('history');
  const [selectedInspection, setSelectedInspection] = useState(inspections[0]);
  const [selectedSector, setSelectedSector] = useState('All');
  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Header
            title={titles[screen]}
            subtitle={screen === 'details' ? selectedSector === 'All' ? 'All sectors' : getSectorName(selectedSector) : undefined}
            onBack={screen === 'history' ? () => router.back() : screen === 'details' ? () => setScreen('history') : () => setScreen('details')}
          />
          {screen === 'history' && <History onSelect={(inspection) => { setSelectedInspection(inspection); setSelectedSector('All'); setScreen('details'); }} />}
          {screen === 'details' && <Details inspection={selectedInspection} selectedSector={selectedSector} onSelectSector={setSelectedSector} onFindings={() => setScreen('findings')} onEvidence={() => setScreen('evidence')} onTimeline={() => setScreen('timeline')} onFollowUp={() => setScreen('followUp')} />}
          {screen === 'findings' && <Findings onBack={() => setScreen('details')} />}
          {screen === 'evidence' && <Evidence onBack={() => setScreen('details')} />}
          {screen === 'timeline' && <Timeline onNext={() => setScreen('followUp')} />}
          {screen === 'followUp' && <FollowUp visitId={routeVisitId} />}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const titles: Record<Screen, string> = { history: 'Inspection Status', details: 'Inspection Details', findings: 'Inspector Findings', evidence: 'Inspection Evidence', timeline: 'Inspection Timeline', followUp: 'Inspection Status' };

function Header({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack: () => void }) {
  return <View style={styles.header}><Pressable accessibilityLabel="Go back" onPress={onBack} style={styles.back}><MaterialCommunityIcons name="arrow-left" size={22} color="#173F25" /></Pressable><View style={inspectionDetailStyles.headerCopy}><ThemedText type="smallBold" style={styles.headerTitle}>{title}</ThemedText>{subtitle && <ThemedText type="small" style={inspectionDetailStyles.headerSubtitle}>{subtitle}</ThemedText>}</View><Image source={require('@/assets/images/icon.png')} style={styles.headerLogo} resizeMode="contain" /></View>;
}

function History({ onSelect }: { onSelect: (inspection: Inspection) => void }) {
  return (
    <>
      <ThemedText type="smallBold" style={styles.sectionTitle}>Inspection History</ThemedText>
      {inspections.map((inspection) => (
        <Pressable
          key={inspection.id}
          accessibilityRole="button"
          accessibilityLabel={`${inspection.id}, ${inspection.status}, ${inspection.sectors.join(', ')}`}
          onPress={() => onSelect(inspection)}
          style={({ pressed }) => [inspectionStyles.historyCard, pressed && inspectionStyles.pressed]}>
          <View style={inspectionStyles.historyTop}>
            <ThemedText type="smallBold" style={inspectionStyles.historyInspectionTitle}>{inspection.id}</ThemedText>
            <View style={[styles.statusBadge, inspectionBadgeStyles[inspection.tone]]}>
              <ThemedText type="smallBold" style={[styles.statusText, { color: inspectionStatusColors[inspection.tone] }]}>{inspection.status}</ThemedText>
            </View>
          </View>
          <SectorTags sectors={inspection.sectors} />
          <ThemedText type="small" style={inspectionStyles.historyLand}>{inspection.land}</ThemedText>
          <ThemedText type="small" style={inspectionStyles.historyDate}>{inspection.date}</ThemedText>
        </Pressable>
      ))}
    </>
  );
}

function Details({ inspection, selectedSector, onSelectSector, onFindings, onEvidence, onTimeline, onFollowUp }: {
  inspection: Inspection;
  selectedSector: string;
  onSelectSector: (sector: string) => void;
  onFindings: () => void;
  onEvidence: () => void;
  onTimeline: () => void;
  onFollowUp: () => void;
}) {
  const sectors = selectedSector === 'All' ? inspection.sectors : [selectedSector];
  const issueSectors = sectors.filter((sector) => inspection.issueSectors.includes(sector));
  const healthySectorCount = sectors.length - issueSectors.length;
  const hasIssues = issueSectors.length > 0;
  const scope = selectedSector === 'All' ? 'ALL SECTORS' : selectedSector.toUpperCase();
  const rows = hasIssues
    ? selectedSector === 'All'
      ? [
          ['Inspector Findings', `${healthySectorCount} of ${sectors.length} sectors good`],
          ['Compliance Status', `${issueSectors.length} sector needs attention`],
          ['Corrective Actions', `${issueSectors[0]}: 1 action`],
          ['Submitted Evidence', '3 photos, 1 document (by sector)'],
          ['Follow-up Date', `${issueSectors[0]}: 08 Sep 2026`],
          ['Inspection Timeline', 'View inspection progress'],
        ]
      : [
          ['Inspector Findings', 'Needs attention · 2 issues'],
          ['Compliance Status', 'Needs Attention'],
          ['Corrective Actions', '1 action: treat the pest problem'],
          ['Submitted Evidence', '2 photos, 1 document (Sector 2)'],
          ['Follow-up Date', '08 Sep 2026'],
          ['Inspection Timeline', `View ${selectedSector} progress`],
        ]
    : [
        ['Inspector Findings', selectedSector === 'All' ? `All ${sectors.length} sectors good` : 'No issues found'],
        ['Compliance Status', 'Compliant'],
        ['Corrective Actions', 'None required'],
        ['Submitted Evidence', selectedSector === 'All' ? `Evidence available for ${sectors.length} sectors` : `Evidence available (${selectedSector})`],
        ['Follow-up Date', 'Not required'],
        ['Inspection Timeline', selectedSector === 'All' ? 'View inspection progress' : `View ${selectedSector} progress`],
      ];

  return (
    <>
      <View style={styles.inspectionSummary}>
        <View style={styles.largeIcon}><MaterialCommunityIcons name="file-document-check-outline" size={28} color="#168B3E" /></View>
        <View style={styles.summaryCopy}>
          <View style={styles.summaryTop}>
            <ThemedText type="smallBold" style={styles.rowTitle}>{inspection.id}</ThemedText>
            <View style={[styles.statusBadge, inspectionBadgeStyles[inspection.tone]]}>
              <ThemedText type="smallBold" style={[styles.statusText, { color: inspectionStatusColors[inspection.tone] }]}>{inspection.status}</ThemedText>
            </View>
          </View>
          <SectorTags sectors={inspection.sectors} />
          <Info icon="home-outline" label="Land" value={inspection.land} />
          <Info icon="account-outline" label="Inspector" value="Assigned Officer" />
          <Info icon="calendar-outline" label="Date" value={inspection.date} />
        </View>
      </View>
      <View style={inspectionDetailStyles.sectorFilters}>
        <SectorFilter label="All" selected={selectedSector === 'All'} onPress={() => onSelectSector('All')} />
        {inspection.sectors.map((sector) => (
          <SectorFilter
            key={sector}
            label={`S${sectorNumber(sector)}`}
            selected={selectedSector === sector}
            issue={inspection.issueSectors.includes(sector)}
            onPress={() => onSelectSector(sector)}
          />
        ))}
      </View>
      <ThemedText type="smallBold" style={inspectionDetailStyles.summaryHeading}>INSPECTION SUMMARY · {scope}</ThemedText>
      <View style={inspectionDetailStyles.summaryCard}>
        {rows.map(([label, value], index) => (
          <InfoRow
            key={label}
            icon="check"
            label={label}
            value={value}
            onPress={index === 0 ? onFindings : index === 3 ? onEvidence : index === 4 ? onFollowUp : index === 5 ? onTimeline : undefined}
          />
        ))}
      </View>
      <ActionButton label="View Evidence" onPress={onEvidence} />
    </>
  );
}

function SectorFilter({ label, selected, issue = false, onPress }: {
  label: string;
  selected: boolean;
  issue?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[inspectionDetailStyles.sectorFilter, selected && inspectionDetailStyles.sectorFilterSelected]}>
      <ThemedText type="smallBold" style={[inspectionDetailStyles.sectorFilterText, selected && inspectionDetailStyles.sectorFilterTextSelected]}>{label}</ThemedText>
      {label !== 'All' && <View style={[inspectionDetailStyles.sectorDot, issue ? inspectionDetailStyles.issueDot : inspectionDetailStyles.healthyDot]} />}
    </Pressable>
  );
}

function sectorNumber(sector: string) {
  return sector.match(/\d+/)?.[0] ?? sector;
}

function getSectorName(sector: string) {
  const names: Record<string, string> = {
    'Sector 1': 'Sector 1 - Upper Slope',
    'Sector 2': 'Sector 2 - River Side',
    'Sector 3': 'Sector 3 - Road Front',
  };
  return names[sector] ?? sector;
}

function SectorTags({ sectors }: { sectors: string[] }) {
  return (
    <View style={inspectionStyles.sectorTags}>
      {sectors.map((sector) => (
        <View key={sector} style={inspectionStyles.sectorTag}>
          <ThemedText type="smallBold" style={inspectionStyles.sectorTagText}>{sector}</ThemedText>
        </View>
      ))}
    </View>
  );
}

function Findings({ onBack }: { onBack: () => void }) {
  return <><View style={styles.inspectionSummary}><View style={styles.largeIcon}><MaterialCommunityIcons name="account-hard-hat" size={28} color="#168B3E" /></View><View><ThemedText type="smallBold" style={styles.rowTitle}>Inspector Report</ThemedText><ThemedText type="small" style={styles.rowDate}>Land inspection completed</ThemedText></View></View><ThemedText type="smallBold" style={styles.sectionTitle}>Key Findings</ThemedText><View style={styles.card}>{['Land condition is good', 'No illegal chemical usage', 'Records are properly maintained'].map((item) => <View key={item} style={styles.finding}><MaterialCommunityIcons name="check-circle" size={16} color="#168B3E" /><ThemedText type="small" style={styles.rowTitle}>{item}</ThemedText></View>)}</View><View style={styles.compliance}><MaterialCommunityIcons name="leaf" size={38} color="#168B3E" /><View style={styles.rowCopy}><ThemedText type="small" style={styles.rowDate}>Compliance Status</ThemedText><ThemedText type="smallBold" style={styles.compliant}>Compliant</ThemedText></View><MaterialCommunityIcons name="check-circle" size={22} color="#168B3E" /></View><ActionButton label="Back" onPress={onBack} /></>;
}

function Evidence({ onBack }: { onBack: () => void }) {
  return <><View style={styles.evidenceGrid}>{['Landscape', 'Tea Leaves', 'Document', 'Inspection'].map((label) => <View key={label} style={styles.evidenceTile}><View style={styles.evidenceImage}><MaterialCommunityIcons name={label === 'Document' ? 'file-document-outline' : 'image-outline'} size={32} color="#168B3E" /></View><ThemedText type="small" style={styles.evidenceLabel}>{label}</ThemedText></View>)}</View><ThemedText type="smallBold" style={styles.sectionTitle}>Evidence</ThemedText><View style={styles.card}><InfoRow icon="camera-outline" label="Photos" value="3" /><InfoRow icon="file-document-outline" label="Documents" value="1" /></View><ActionButton label="Back" onPress={onBack} /></>;
}

function Timeline({ onNext }: { onNext: () => void }) {
  const steps: [IconName, string, string, string][] = [['calendar-check-outline', 'Scheduled', '15 Sep 2026  10:00 AM', 'green'], ['progress-clock', 'In Progress', '18 Sep 2026  09:30 AM', 'blue'], ['check-circle', 'Completed', '18 Sep 2026  02:15 PM', 'green'], ['alert-circle-outline', 'Follow-up Required', '-', 'red']];
  return <><View style={styles.timeline}>{steps.map(([icon, label, date, tone], index) => <View key={label} style={styles.timelineRow}><View style={[styles.timelineIcon, styles[`${tone}Icon` as keyof typeof styles] as object]}><MaterialCommunityIcons name={icon} size={16} color="#FFF" /></View><View style={[styles.timelineLine, index === steps.length - 1 && styles.hidden]} /><View style={[styles.timelineCopy, label === 'Completed' && styles.completedRow]}><ThemedText type="smallBold" style={styles.rowTitle}>{label}</ThemedText><ThemedText type="small" style={styles.rowDate}>{date}</ThemedText></View></View>)}</View><ActionButton label="View Follow-up Status" onPress={onNext} /></>;
}

function FollowUp({ visitId }: { visitId?: string }) {
  const [proofUrl, setProofUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submitProof() {
    if (!visitId) {
      Alert.alert('Visit unavailable', 'Open this screen from a recorded follow-up visit.');
      return;
    }
    if (!proofUrl.trim() && !fileName.trim()) {
      Alert.alert('Proof required', 'Enter a proof URL or file name.');
      return;
    }
    setSubmitting(true);
    try {
      await authClient.post(`/farmer/visits/${encodeURIComponent(visitId)}/proofs`, {
        proofUrl: proofUrl.trim(),
        fileName: fileName.trim(),
        note: note.trim(),
      });
      setProofUrl('');
      setFileName('');
      setNote('');
      Alert.alert('Proof submitted', 'The Tea Inspector will review your corrective proof.');
    } catch (error) {
      Alert.alert(
        'Could not submit proof',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <View style={styles.followUp}>
        <MaterialCommunityIcons name="alert-circle" size={42} color="#E34B4B" />
        <View style={styles.rowCopy}>
          <ThemedText type="smallBold" style={styles.followTitle}>Follow-up Required</ThemedText>
          <ThemedText type="small" style={styles.rowDate}>Complete corrective actions and submit proof.</ThemedText>
        </View>
      </View>
      <ThemedText type="smallBold" style={styles.sectionTitle}>Submit Corrective Proof</ThemedText>
      <View style={styles.card}>
        <TextInput
          accessibilityLabel="Proof URL"
          value={proofUrl}
          onChangeText={setProofUrl}
          placeholder="Photo or document URL"
          placeholderTextColor="#91A79A"
          style={styles.proofInput}
          autoCapitalize="none"
        />
        <TextInput
          accessibilityLabel="Proof file name"
          value={fileName}
          onChangeText={setFileName}
          placeholder="File name (optional)"
          placeholderTextColor="#91A79A"
          style={styles.proofInput}
        />
        <TextInput
          accessibilityLabel="Corrective action note"
          value={note}
          onChangeText={setNote}
          placeholder="Describe corrective action"
          placeholderTextColor="#91A79A"
          style={[styles.proofInput, styles.proofNoteInput]}
          multiline
          textAlignVertical="top"
        />
        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          onPress={() => void submitProof()}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
          <ThemedText type="smallBold" style={styles.actionButtonText}>
            {submitting ? 'Submitting...' : 'Submit Proof'}
          </ThemedText>
        </Pressable>
      </View>
    </>
  );
}

function Info({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return <View style={styles.infoLine}><MaterialCommunityIcons name={icon} size={15} color="#168B3E" /><ThemedText type="small" style={styles.infoLabel}>{label}</ThemedText><ThemedText type="small" style={styles.infoValue}>{value}</ThemedText></View>;
}

function InfoRow({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress?: () => void }) {
  const content = <View style={styles.infoRow}><View style={styles.statusIcon}><MaterialCommunityIcons name={icon} size={17} color="#168B3E" /></View><View style={styles.rowCopy}><ThemedText type="small" style={styles.rowTitle}>{label}</ThemedText><ThemedText type="small" style={styles.rowDate}>{value}</ThemedText></View><MaterialCommunityIcons name="chevron-right" size={18} color="#39785B" /></View>;
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress}>{content}</Pressable> : content;
}

function ActionButton({ label, onPress, outline = false }: { label: string; onPress: () => void; outline?: boolean }) {
  return <Pressable onPress={onPress} style={[styles.actionButton, outline && styles.actionButtonOutline]}><ThemedText type="smallBold" style={[styles.actionButtonText, outline && styles.actionButtonOutlineText]}>{label}</ThemedText></Pressable>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' }, proofInput: { minHeight: 36, marginHorizontal: 10, marginTop: 8, borderRadius: 8, borderWidth: 1, borderColor: '#DCEBE3', color: '#456C54', fontSize: 10, paddingHorizontal: 8 }, proofNoteInput: { minHeight: 72, paddingTop: 8 }, overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.62 }, safeArea: { flex: 1 }, content: { paddingHorizontal: 14, paddingBottom: 24 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }, back: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E9F7EC', alignItems: 'center', justifyContent: 'center' }, headerTitle: { color: '#173F25', fontSize: 16 }, headerLogo: { width: 34, height: 34 }, sectionTitle: { color: '#195436', fontSize: 14, marginBottom: 9, marginTop: 7 }, card: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 14, borderWidth: 1, borderColor: '#D4E9D9', overflow: 'hidden', marginBottom: 14 }, historyRow: { minHeight: 74, padding: 10, borderBottomWidth: 1, borderBottomColor: '#E6F1E8', flexDirection: 'row', alignItems: 'center', gap: 8 }, statusIcon: { width: 34, height: 34, borderRadius: 18, backgroundColor: '#E5F7E8', alignItems: 'center', justifyContent: 'center' }, rowCopy: { flex: 1 }, rowTitle: { color: '#315945', fontSize: 11 }, rowDate: { color: '#789080', fontSize: 10, marginTop: 2 }, statusBadge: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginTop: 3 }, greenSoft: { backgroundColor: '#DDF5E1' }, blueSoft: { backgroundColor: '#D9F1FF' }, yellowSoft: { backgroundColor: '#FFF1C2' }, redSoft: { backgroundColor: '#FFE1E1' }, greenBadge: { backgroundColor: '#C9F0CF' }, blueBadge: { backgroundColor: '#D9F1FF' }, yellowBadge: { backgroundColor: '#FFF1C2' }, redBadge: { backgroundColor: '#FFD2D2' }, statusText: { color: '#28733A', fontSize: 9 }, inspectionSummary: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 14, borderWidth: 1, borderColor: '#D4E9D9', padding: 12, flexDirection: 'row', gap: 10, marginBottom: 8 }, largeIcon: { width: 44, height: 44, borderRadius: 23, backgroundColor: '#DDF5E1', alignItems: 'center', justifyContent: 'center' }, summaryCopy: { flex: 1 }, summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }, completed: { color: '#168B3E', backgroundColor: '#C9F0CF', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, fontSize: 9 }, infoLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }, infoLabel: { color: '#789080', fontSize: 9, width: 48 }, infoValue: { color: '#315945', fontSize: 9, flex: 1 }, infoRow: { minHeight: 51, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#E6F1E8', flexDirection: 'row', alignItems: 'center', gap: 8 }, finding: { minHeight: 42, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }, compliance: { marginTop: 8, marginBottom: 13, borderRadius: 13, padding: 14, backgroundColor: 'rgba(219,250,224,0.92)', flexDirection: 'row', alignItems: 'center', gap: 10 }, compliant: { color: '#168B3E', fontSize: 18 }, evidenceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 12 }, evidenceTile: { width: '48.5%', backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 12, padding: 7, borderWidth: 1, borderColor: '#D4E9D9' }, evidenceImage: { height: 76, borderRadius: 8, backgroundColor: '#DFF3FA', alignItems: 'center', justifyContent: 'center' }, evidenceLabel: { color: '#315945', fontSize: 10, marginTop: 4 }, timeline: { marginBottom: 14 }, timelineRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', position: 'relative' }, timelineIcon: { width: 34, height: 34, borderRadius: 18, alignItems: 'center', justifyContent: 'center', zIndex: 1 }, greenIcon: { backgroundColor: '#168B3E' }, blueIcon: { backgroundColor: '#218FD6' }, redIcon: { backgroundColor: '#E51E5A' }, timelineLine: { position: 'absolute', left: 16, top: 34, width: 2, height: 68, backgroundColor: '#B7DEC0' }, hidden: { opacity: 0 }, timelineCopy: { flex: 1, marginLeft: 12, padding: 8 }, completedRow: { backgroundColor: 'rgba(219,250,224,0.92)', borderRadius: 12 }, followUp: { borderWidth: 1, borderColor: '#F0A3A3', backgroundColor: 'rgba(255,241,241,0.94)', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }, followTitle: { color: '#D52C2C', fontSize: 14 }, actionButton: { minHeight: 45, borderRadius: 23, backgroundColor: '#07863C', alignItems: 'center', justifyContent: 'center', marginTop: 8 }, actionButtonText: { color: '#FFF', fontSize: 11 }, actionButtonOutline: { backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: '#168B3E' }, actionButtonOutlineText: { color: '#168B3E' },
});

const inspectionStyles = StyleSheet.create({
  historyCard: { backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 13, borderWidth: 1, borderColor: '#DCEADF', padding: 11, marginBottom: 9 },
  historyTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  historyInspectionTitle: { color: '#173F25', fontSize: 11 },
  sectorTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginVertical: 2 },
  sectorTag: { borderRadius: 10, backgroundColor: '#E8EAED', paddingHorizontal: 8, paddingVertical: 3 },
  sectorTagText: { color: '#26384D', fontSize: 8 },
  historyLand: { color: '#315945', fontSize: 9, marginTop: 2 },
  historyDate: { color: '#789080', fontSize: 9, marginTop: 2 },
  pressed: { opacity: 0.8 },
});

const inspectionBadgeStyles: Record<InspectionTone, object> = {
  green: styles.greenBadge,
  blue: styles.blueBadge,
  yellow: styles.yellowBadge,
  red: styles.redBadge,
};

const inspectionStatusColors: Record<InspectionTone, string> = {
  green: '#28733A',
  blue: '#1678AD',
  yellow: '#8A6500',
  red: '#C3333A',
};

const inspectionDetailStyles = StyleSheet.create({
  headerCopy: { flex: 1, alignItems: 'center' },
  headerSubtitle: { color: '#789080', fontSize: 8, lineHeight: 11 },
  sectorFilters: { flexDirection: 'row', gap: 6, marginTop: 1, marginBottom: 10 },
  sectorFilter: { flex: 1, minHeight: 34, borderWidth: 1, borderColor: '#BBD5C2', borderRadius: 18, backgroundColor: '#FFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  sectorFilterSelected: { backgroundColor: '#12552F', borderColor: '#12552F' },
  sectorFilterText: { color: '#355C45', fontSize: 9 },
  sectorFilterTextSelected: { color: '#FFF' },
  sectorDot: { width: 6, height: 6, borderRadius: 3 },
  healthyDot: { backgroundColor: '#219653' },
  issueDot: { backgroundColor: '#F0A21A' },
  summaryHeading: { color: '#71867A', fontSize: 8, marginHorizontal: 2, marginBottom: 7 },
  summaryCard: { backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 13, borderWidth: 1, borderColor: '#D4E9D9', overflow: 'hidden', marginBottom: 8 },
});
