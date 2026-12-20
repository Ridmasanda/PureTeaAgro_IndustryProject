import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { createTeaLand } from '@/services/tea-land-api';

type Form = {
  landName: string;
  registrationNumber: string;
  address: string;
  district: string;
  division: string;
  area: string;
  ownership: string;
  location: string;
};

type Sector = {
  id: string;
  name: string;
  area: number;
  teaVariety: string;
  plantAge: string;
  boundaryPoints: { x: number; y: number }[];
};

const steps = ['Basic Info', 'Size', 'Location', 'Add Sector', 'Review', 'Submit'];
const districts = ['Nuwara Eliya', 'Kandy', 'Badulla', 'Galle', 'Matara'];
const teaVarieties = ['TRI 2025', 'TRI 3019', 'Clonal', 'Other'];
const initialSectorForm = { name: '', area: '', teaVariety: 'TRI 2025', plantAge: '' };
const initialForm: Form = {
  landName: '',
  registrationNumber: '',
  address: '',
  district: '',
  division: '',
  area: '',
  ownership: '',
  location: '',
};

function validateStep(step: number, form: Form) {
  if (step === 0) return Boolean(form.landName.trim() && form.address.trim() && form.district.trim() && /^division\s+[a-z]+$/i.test(form.division.trim()));
  if (step === 1) return Number.isFinite(Number(form.area)) && Number(form.area) > 0;
  if (step === 2) return Boolean(form.location.trim());
  return true;
}

export default function FarmerRegisterTeaLandScreen() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(initialForm);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [sectorForm, setSectorForm] = useState(initialSectorForm);
  const [boundaryPoints, setBoundaryPoints] = useState<Sector['boundaryPoints']>([]);
  const [sectorEditorOpen, setSectorEditorOpen] = useState(true);
  const update = (key: keyof Form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const landArea = Number(form.area) || 0;
  const assignedArea = sectors.reduce((total, sector) => total + sector.area, 0);
  const remainingArea = Math.max(0, landArea - assignedArea);

  const saveSector = () => {
    const sectorArea = Number(sectorForm.area);
    if (!sectorForm.name.trim() || !Number.isFinite(sectorArea) || sectorArea <= 0) {
      setError('Enter a sector name and a valid area greater than zero.');
      return;
    }
    if (sectorForm.plantAge.trim() && (!Number.isFinite(Number(sectorForm.plantAge)) || Number(sectorForm.plantAge) < 0)) {
      setError('Enter a valid plant age in years.');
      return;
    }
    if (sectorArea > remainingArea + 0.000001) {
      setError(`Sector area cannot exceed the remaining ${remainingArea.toFixed(1)} ha.`);
      return;
    }
    setSectors((current) => [...current, {
      id: `${Date.now()}-${current.length}`,
      name: sectorForm.name.trim(),
      area: sectorArea,
      teaVariety: sectorForm.teaVariety,
      plantAge: sectorForm.plantAge.trim(),
      boundaryPoints,
    }]);
    setSectorForm(initialSectorForm);
    setBoundaryPoints([]);
    setSectorEditorOpen(false);
    setError('');
  };

  const cancelSector = () => {
    setError('');
    setSectorForm(initialSectorForm);
    setBoundaryPoints([]);
    if (sectors.length) setSectorEditorOpen(false);
    else setStep(2);
  };

  const next = async () => {
    if (submitting) return;
    if (!validateStep(step, form)) {
      setError(step === 0 ? 'Complete the required land information fields.' : step === 1 ? 'Enter a valid land area greater than zero.' : 'Please complete the required field before continuing.');
      return;
    }
    if (step === 3 && sectors.length === 0) {
      setError('Save at least one sector before continuing.');
      return;
    }
    setError('');
    if (step < 5) {
      setStep((current) => current + 1);
    } else {
      setSubmitting(true);
      try {
        await createTeaLand({
          landName: form.landName.trim(),
          registrationNumber: form.registrationNumber.trim() || null,
          address: form.address.trim(),
          district: form.district.trim(),
          division: form.division.trim(),
          area: Number(form.area),
          ownership: form.ownership.trim() || null,
          location: form.location.trim(),
          teaVariety: null,
          teaBushes: null,
          irrigation: null,
          sectors: sectors.map(({ name, area, teaVariety, plantAge, boundaryPoints }) => ({
            name,
            area,
            teaVariety,
            plantAge,
            boundaryPoints,
          })),
        });
        Alert.alert('Tea Land Registered', `${form.landName} has been saved and submitted for verification.`, [{ text: 'View My Lands', onPress: () => router.replace('/farmer-my-tea-lands') }]);
      } catch (registrationError) {
        const message = registrationError instanceof Error
          ? registrationError.message
          : 'Could not save this tea land. Check that the backend is running and try again.';
        setError(message);
        Alert.alert('Registration failed', message);
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => step > 0 ? setStep((current) => current - 1) : router.back()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#173F25" />
          </Pressable>
          <ThemedText type="smallBold" style={styles.title}>Register Tea Land</ThemedText>
          <BrandHeaderLogo />
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Progress step={step} />
          {step === 0 && <BasicInfo form={form} update={update} districtOpen={districtOpen} setDistrictOpen={setDistrictOpen} />}
          {step === 1 && <SizeInfo form={form} update={update} />}
          {step === 2 && <LocationInfo form={form} update={update} />}
          {step === 3 && (sectorEditorOpen
            ? <AddSectorForm
                sectorForm={sectorForm}
                setSectorForm={setSectorForm}
                boundaryPoints={boundaryPoints}
                setBoundaryPoints={setBoundaryPoints}
                remainingArea={remainingArea}
                assignedArea={assignedArea}
                landArea={landArea}
                onCancel={cancelSector}
                onSave={saveSector}
              />
            : <SectorList sectors={sectors} remainingArea={remainingArea} landArea={landArea} onAdd={() => { setSectorEditorOpen(true); setError(''); }} />)}
          {step === 4 && <Review form={form} sectors={sectors} />}
          {step === 5 && <SubmitDetails landName={form.landName} sectorCount={sectors.length} />}
          {!!error && <ThemedText type="small" style={styles.error}>{error}</ThemedText>}
          {!(step === 3 && sectorEditorOpen) && (
            <Pressable accessibilityRole="button" disabled={submitting} onPress={next} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, submitting && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.primaryText}>{submitting ? 'Saving...' : step === 5 ? 'Register Tea Land' : 'Next'}</ThemedText>
              <MaterialCommunityIcons name={step === 5 ? 'check' : 'arrow-right'} size={20} color="#FFF" />
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function Progress({ step }: { step: number }) {
  return <View style={styles.progress}>{steps.map((label, index) => <View key={label} style={styles.progressItem}><View style={[styles.stepDot, index <= step && styles.activeDot]}>{index < step ? <MaterialCommunityIcons name="check" size={13} color="#FFF" /> : <ThemedText type="smallBold" style={[styles.dotNumber, index === step && styles.activeNumber]}>{index + 1}</ThemedText>}</View><ThemedText type="small" style={[styles.stepLabel, index === step && styles.activeStepLabel]}>{label}</ThemedText>{index < steps.length - 1 && <View style={[styles.stepLine, index < step && styles.activeLine]} />}</View>)}</View>;
}

function BasicInfo({ form, update, districtOpen, setDistrictOpen }: { form: Form; update: (key: keyof Form, value: string) => void; districtOpen: boolean; setDistrictOpen: (open: boolean) => void }) {
  return (
    <View>
      <SectionTitle title="1. Basic Land Information" />
      <Field label="Land Name *" placeholder="e.g. Green Valley" value={form.landName} onChangeText={(value) => update('landName', value)} />
      <Field label="Land Registration Number (if applicable)" placeholder="e.g. REG-12345" value={form.registrationNumber} onChangeText={(value) => update('registrationNumber', value)} />
      <Field label="Address *" placeholder="e.g. No. 12, Green Lane" value={form.address} onChangeText={(value) => update('address', value)} />
      <ThemedText type="small" style={styles.fieldLabel}>District *</ThemedText>
      <Pressable onPress={() => setDistrictOpen(!districtOpen)} style={styles.select}>
        <MaterialCommunityIcons name="map-marker-outline" size={18} color="#168B3E" />
        <ThemedText type="small" style={[styles.selectText, !form.district && styles.placeholder]}>{form.district || 'Select District'}</ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={18} color="#39785B" />
      </Pressable>
      {districtOpen && <View style={styles.menu}>{districts.map((district) => <Pressable key={district} onPress={() => { update('district', district); setDistrictOpen(false); }} style={styles.menuItem}><ThemedText type="small">{district}</ThemedText></Pressable>)}</View>}
      <Field label="Division *" placeholder="e.g. Division A" value={form.division} onChangeText={(value) => update('division', value)} />
    </View>
  );
}

function SizeInfo({ form, update }: { form: Form; update: (key: keyof Form, value: string) => void }) {
  return <View><SectionTitle title="2. Land Size" /><View style={styles.sizeRow}><View style={styles.sizeInput}><Field label="Land Area *" placeholder="e.g. 6.5" value={form.area} onChangeText={(value) => update('area', value)} keyboardType="decimal-pad" /></View><View style={styles.sizeInput}><ThemedText type="small" style={styles.fieldLabel}>Unit</ThemedText><View style={styles.fixedSelect}><ThemedText type="small" style={styles.selectText}>Hectares (ha)</ThemedText><MaterialCommunityIcons name="chevron-down" size={18} color="#39785B" /></View></View></View><Field label="Ownership Information (optional)" placeholder="e.g. Own / Lease / Family" value={form.ownership} onChangeText={(value) => update('ownership', value)} /></View>;
}

function LocationInfo({ form, update }: { form: Form; update: (key: keyof Form, value: string) => void }) {
  return <View><SectionTitle title="3. Location" /><ThemedText type="small" style={styles.fieldLabel}>GPS Location *</ThemedText><View style={styles.locationValue}><MaterialCommunityIcons name="map-marker" size={18} color="#168B3E" /><ThemedText type="small" style={[styles.selectText, !form.location && styles.placeholder]}>{form.location || 'Location not selected'}</ThemedText></View><Pressable onPress={() => update('location', '6.0535, 80.2210')} style={styles.locationButton}><MaterialCommunityIcons name="crosshairs-gps" size={18} color="#FFF" /><ThemedText type="smallBold" style={styles.locationButtonText}>{form.location ? 'Update GPS Location' : 'Use Current Location'}</ThemedText></Pressable><View style={styles.mapPreview}><MaterialCommunityIcons name="map-outline" size={40} color="#65A96E" /><ThemedText type="small" style={styles.mapText}>{form.location || 'Map preview will appear here'}</ThemedText></View><Pressable onPress={() => form.location && update('location', form.location)} style={styles.confirmRow}><MaterialCommunityIcons name={form.location ? 'checkbox-marked-outline' : 'checkbox-blank-outline'} size={21} color="#168B3E" /><ThemedText type="small" style={styles.confirmText}>I confirm this is the tea land location</ThemedText></Pressable></View>;
}

function AddSectorForm({
  sectorForm,
  setSectorForm,
  boundaryPoints,
  setBoundaryPoints,
  remainingArea,
  assignedArea,
  landArea,
  onCancel,
  onSave,
}: {
  sectorForm: typeof initialSectorForm;
  setSectorForm: (value: typeof initialSectorForm) => void;
  boundaryPoints: Sector['boundaryPoints'];
  setBoundaryPoints: (value: Sector['boundaryPoints']) => void;
  remainingArea: number;
  assignedArea: number;
  landArea: number;
  onCancel: () => void;
  onSave: () => void;
}) {
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const update = (key: keyof typeof initialSectorForm, value: string) => setSectorForm({ ...sectorForm, [key]: value });
  const boundarySegments = boundaryPoints.length > 2
    ? boundaryPoints.map((point, index) => ({ start: point, end: boundaryPoints[(index + 1) % boundaryPoints.length] }))
    : boundaryPoints.slice(1).map((point, index) => ({ start: boundaryPoints[index], end: point }));

  return (
    <View>
      <SectionTitle title="4. Add Sector" />
      <View style={styles.sectorFormCard}>
        <ThemedText type="small" style={styles.fieldLabel}>Sector name *</ThemedText>
        <TextInput value={sectorForm.name} onChangeText={(value) => update('name', value)} placeholder="e.g. Sector 1 - Upper Slope" placeholderTextColor="#8AA4A8" style={styles.sectorInput} />
      </View>
      <View style={styles.sectorFormCard}>
        <ThemedText type="small" style={styles.fieldLabel}>Area (hectares) *</ThemedText>
        <TextInput value={sectorForm.area} onChangeText={(value) => update('area', value)} placeholder="e.g. 2.0" placeholderTextColor="#8AA4A8" keyboardType="decimal-pad" style={styles.sectorInput} />
      </View>
      <View style={styles.sectorFormCard}>
        <ThemedText type="small" style={styles.fieldLabel}>Tea variety</ThemedText>
        <View style={styles.chipRow}>
          {teaVarieties.map((variety) => (
            <Pressable key={variety} accessibilityRole="button" accessibilityState={{ selected: sectorForm.teaVariety === variety }} onPress={() => update('teaVariety', variety)} style={[styles.varietyChip, sectorForm.teaVariety === variety && styles.varietyChipSelected]}>
              <ThemedText type="smallBold" style={[styles.varietyChipText, sectorForm.teaVariety === variety && styles.varietyChipTextSelected]}>{variety}</ThemedText>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.sectorFormCard}>
        <ThemedText type="small" style={styles.fieldLabel}>Plant age (years)</ThemedText>
        <TextInput value={sectorForm.plantAge} onChangeText={(value) => update('plantAge', value)} placeholder="e.g. 3" placeholderTextColor="#8AA4A8" keyboardType="number-pad" style={styles.sectorInput} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tap to add a boundary point"
        onLayout={(event) => setMapSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
        onPress={(event) => {
          if (!mapSize.width || !mapSize.height) return;
          setBoundaryPoints([...boundaryPoints, {
            x: event.nativeEvent.locationX / mapSize.width,
            y: event.nativeEvent.locationY / mapSize.height,
          }]);
        }}
        style={styles.boundaryMap}>
        <View pointerEvents="none" style={[styles.mapPlot, styles.mapPlotOne]}><ThemedText type="smallBold" style={styles.mapPlotText}>Sector 1</ThemedText></View>
        <View pointerEvents="none" style={[styles.mapPlot, styles.mapPlotTwo]}><ThemedText type="smallBold" style={styles.mapPlotText}>Sector 2</ThemedText></View>
        <View pointerEvents="none" style={[styles.mapPlot, styles.mapPlotThree]}><ThemedText type="smallBold" style={styles.mapPlotText}>Sector 3</ThemedText></View>
        {boundarySegments.map(({ start, end }, index) => {
          const x1 = start.x * mapSize.width;
          const y1 = start.y * mapSize.height;
          const x2 = end.x * mapSize.width;
          const y2 = end.y * mapSize.height;
          const length = Math.hypot(x2 - x1, y2 - y1);
          const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
          return <View key={`boundary-line-${index}`} pointerEvents="none" style={[styles.boundaryLine, { left: (x1 + x2 - length) / 2, top: (y1 + y2) / 2, width: length, transform: [{ rotate: `${angle}deg` }] }]} />;
        })}
        {boundaryPoints.map((point, index) => <View key={`boundary-point-${index}`} pointerEvents="none" style={[styles.boundaryPoint, { left: point.x * mapSize.width - 5, top: point.y * mapSize.height - 5 }]} />)}
      </Pressable>
      <ThemedText type="small" style={styles.mapHint}>Tap points on the map to draw the boundary (optional)</ThemedText>
      {boundaryPoints.length > 0 && <Pressable accessibilityRole="button" onPress={() => setBoundaryPoints([])} style={styles.clearBoundary}><ThemedText type="small">Clear boundary ({boundaryPoints.length} points)</ThemedText></Pressable>}
      <View style={styles.remainingCard}>
        <ThemedText type="smallBold" style={styles.remainingTitle}>Remaining to assign: {remainingArea.toFixed(1)} ha</ThemedText>
        <ThemedText type="small" style={styles.remainingText}>{assignedArea.toFixed(1)} of {landArea.toFixed(1)} ha already assigned to other sectors.</ThemedText>
      </View>
      <View style={styles.sectorActions}>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelButton}><ThemedText type="smallBold" style={styles.cancelText}>Cancel</ThemedText></Pressable>
        <Pressable accessibilityRole="button" onPress={onSave} style={styles.saveSectorButton}><ThemedText type="smallBold" style={styles.saveSectorText}>Save Sector</ThemedText></Pressable>
      </View>
    </View>
  );
}

function SectorList({ sectors, remainingArea, landArea, onAdd }: { sectors: Sector[]; remainingArea: number; landArea: number; onAdd: () => void }) {
  return (
    <View>
      <SectionTitle title="4. Sectors" />
      {sectors.map((sector) => (
        <View key={sector.id} style={styles.savedSectorCard}>
          <View style={styles.savedSectorCopy}>
            <ThemedText type="smallBold" style={styles.savedSectorName}>{sector.name}</ThemedText>
            <ThemedText type="small" style={styles.savedSectorDetails}>{sector.area.toFixed(1)} ha • {sector.teaVariety}{sector.plantAge ? ` • ${sector.plantAge} years` : ''}</ThemedText>
          </View>
          <MaterialCommunityIcons name="check-circle" size={20} color="#168B3E" />
        </View>
      ))}
      <View style={styles.remainingCard}>
        <ThemedText type="smallBold" style={styles.remainingTitle}>Remaining to assign: {remainingArea.toFixed(1)} ha</ThemedText>
        <ThemedText type="small" style={styles.remainingText}>{(landArea - remainingArea).toFixed(1)} of {landArea.toFixed(1)} ha already assigned to other sectors.</ThemedText>
      </View>
      {remainingArea > 0 && <Pressable accessibilityRole="button" onPress={onAdd} style={styles.addSectorButton}><MaterialCommunityIcons name="plus" size={18} color="#145A35" /><ThemedText type="smallBold" style={styles.addSectorText}>Add Another Sector</ThemedText></Pressable>}
    </View>
  );
}

function Review({ form, sectors }: { form: Form; sectors: Sector[] }) {
  const rows: [string, string][] = [['Land Name', form.landName], ['Registration No.', form.registrationNumber || 'Not provided'], ['Address', form.address], ['District', form.district], ['Division', form.division], ['Land Area', `${form.area} hectares`], ['GPS Location', form.location]];
  return <View><SectionTitle title="5. Review Details" /><View style={styles.reviewCard}>{rows.map(([label, value]) => <View key={label} style={styles.reviewRow}><ThemedText type="small" style={styles.reviewLabel}>{label}</ThemedText><ThemedText type="smallBold" style={styles.reviewValue}>{value}</ThemedText></View>)}<ThemedText type="smallBold" style={styles.reviewSectorHeading}>Sectors ({sectors.length})</ThemedText>{sectors.map((sector) => <View key={sector.id} style={styles.reviewSectorRow}><ThemedText type="small" style={styles.reviewLabel}>{sector.name}</ThemedText><ThemedText type="smallBold" style={styles.reviewValue}>{sector.area.toFixed(1)} ha • {sector.teaVariety}</ThemedText></View>)}</View><View style={styles.notice}><MaterialCommunityIcons name="information-outline" size={18} color="#168B3E" /><ThemedText type="small" style={styles.noticeText}>Your tea land will be reviewed before it becomes active.</ThemedText></View></View>;
}

function SubmitDetails({ landName, sectorCount }: { landName: string; sectorCount: number }) {
  return <View><SectionTitle title="6. Submit" /><View style={styles.submitCard}><MaterialCommunityIcons name="clipboard-check-outline" size={34} color="#168B3E" /><ThemedText type="smallBold" style={styles.submitTitle}>Ready to register</ThemedText><ThemedText type="small" style={styles.submitText}>{landName} with {sectorCount} {sectorCount === 1 ? 'sector' : 'sectors'} will be submitted for verification.</ThemedText></View></View>;
}

function SectionTitle({ title }: { title: string }) {
  return <ThemedText type="smallBold" style={styles.sectionTitle}>{title}</ThemedText>;
}

function Field({ label, placeholder, value, onChangeText, keyboardType }: { label: string; placeholder: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'decimal-pad' | 'number-pad' }) {
  return <View style={styles.field}><ThemedText type="small" style={styles.fieldLabel}>{label}</ThemedText><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#8AA4A8" keyboardType={keyboardType} style={styles.input} /></View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.64 },
  safeArea: { flex: 1 },
  header: { minHeight: 62, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  backButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#173F35', fontSize: 20 },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 24 },
  progress: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginVertical: 14 },
  progressItem: { flex: 1, alignItems: 'center', position: 'relative' },
  stepDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2ECEC', zIndex: 1 },
  activeDot: { backgroundColor: '#07863C' },
  dotNumber: { color: '#45656A', fontSize: 12 },
  activeNumber: { color: '#FFF' },
  stepLabel: { color: '#718C8D', fontSize: 10, marginTop: 5 },
  activeStepLabel: { color: '#168B3E', fontWeight: '700' },
  stepLine: { position: 'absolute', top: 14, left: '58%', right: '-42%', height: 1.5, backgroundColor: '#D5E4E1' },
  activeLine: { backgroundColor: '#07863C' },
  sectionTitle: { color: '#1C5142', fontSize: 18, marginTop: 12, marginBottom: 16 },
  field: { marginBottom: 14 },
  fieldLabel: { color: '#527565', fontSize: 13, marginBottom: 6 },
  input: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#D1E6D5', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, paddingVertical: 8, color: '#315945', fontSize: 14 },
  select: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#D1E6D5', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  selectText: { flex: 1, color: '#315945', fontSize: 14 },
  placeholder: { color: '#8AA4A8' },
  menu: { borderWidth: 1, borderColor: '#CFE4D3', borderRadius: 8, backgroundColor: '#FFF', marginTop: 3, overflow: 'hidden' },
  menuItem: { paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EDF5EF' },
  optionText: { color: '#315945', fontSize: 14 },
  sizeRow: { flexDirection: 'row', gap: 9 },
  sizeInput: { flex: 1 },
  fixedSelect: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#D1E6D5', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' },
  locationValue: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#D1E6D5', backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  locationButton: { minHeight: 50, borderRadius: 10, backgroundColor: '#07863C', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginTop: 12 },
  locationButtonText: { color: '#FFF', fontSize: 14 },
  mapPreview: { height: 140, borderRadius: 10, backgroundColor: '#C8E7C7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, marginTop: 12 },
  mapText: { color: '#39785B', fontSize: 12 },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14 },
  confirmText: { color: '#315945', fontSize: 13 },
  sectorFormCard: { borderRadius: 12, borderWidth: 1, borderColor: '#D8E8D8', backgroundColor: 'rgba(255,255,255,0.96)', padding: 14, marginBottom: 12 },
  sectorInput: { minHeight: 44, color: '#153A2A', fontSize: 14, fontWeight: '600', paddingVertical: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  varietyChip: { minHeight: 40, borderWidth: 1, borderColor: '#1C6A40', borderRadius: 20, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF' },
  varietyChipSelected: { backgroundColor: '#145A35' },
  varietyChipText: { color: '#145A35', fontSize: 12 },
  varietyChipTextSelected: { color: '#FFF' },
  boundaryMap: { height: 160, borderRadius: 11, backgroundColor: '#253244', overflow: 'hidden', position: 'relative', marginTop: 3 },
  mapPlot: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFF' },
  mapPlotOne: { left: '37%', top: '48%', width: '39%', height: '38%', backgroundColor: '#12A981', transform: [{ rotate: '-6deg' }] },
  mapPlotTwo: { left: '9%', top: '43%', width: '29%', height: '38%', backgroundColor: '#E4980B', transform: [{ rotate: '-9deg' }] },
  mapPlotThree: { left: '34%', top: '13%', width: '43%', height: '31%', backgroundColor: '#3978D8', transform: [{ rotate: '4deg' }] },
  mapPlotText: { color: '#FFF', fontSize: 10 },
  boundaryLine: { position: 'absolute', height: 2, backgroundColor: '#FFF', zIndex: 2 },
  boundaryPoint: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFF', borderWidth: 2, borderColor: '#168B3E', zIndex: 3 },
  mapHint: { color: '#527565', fontSize: 11, marginTop: 8, marginBottom: 6 },
  clearBoundary: { alignSelf: 'flex-start', paddingVertical: 8 },
  remainingCard: { borderRadius: 11, borderWidth: 1, borderColor: '#D5E9D7', backgroundColor: '#EDF8EE', padding: 14, marginTop: 10 },
  remainingTitle: { color: '#193D2D', fontSize: 13 },
  remainingText: { color: '#527565', fontSize: 11, marginTop: 4 },
  sectorActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelButton: { minHeight: 50, flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#145A35', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#145A35', fontSize: 13 },
  saveSectorButton: { minHeight: 50, flex: 1.8, borderRadius: 10, backgroundColor: '#145A35', alignItems: 'center', justifyContent: 'center' },
  saveSectorText: { color: '#FFF', fontSize: 13 },
  savedSectorCard: { minHeight: 68, flexDirection: 'row', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#D8E8D8', backgroundColor: '#FFF', paddingHorizontal: 14, marginBottom: 10 },
  savedSectorCopy: { flex: 1 },
  savedSectorName: { color: '#193D2D', fontSize: 13 },
  savedSectorDetails: { color: '#6A8980', fontSize: 11, marginTop: 4 },
  addSectorButton: { minHeight: 50, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#145A35', borderRadius: 10, backgroundColor: '#FFF', marginTop: 12 },
  addSectorText: { color: '#145A35', fontSize: 13 },
  reviewCard: { borderRadius: 10, borderWidth: 1, borderColor: '#D1E6D5', backgroundColor: 'rgba(255,255,255,0.92)', padding: 14 },
  reviewRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EDF5EF' },
  reviewLabel: { color: '#6A8980', fontSize: 12 },
  reviewValue: { flex: 1, color: '#315945', fontSize: 12, textAlign: 'right' },
  reviewSectorHeading: { color: '#1C5142', fontSize: 13, marginTop: 12, marginBottom: 5 },
  reviewSectorRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EDF5EF' },
  submitCard: { minHeight: 190, alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: '#D1E6D5', backgroundColor: 'rgba(255,255,255,0.94)', padding: 20 },
  submitTitle: { color: '#1C5142', fontSize: 17 },
  submitText: { color: '#527565', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  notice: { marginTop: 13, borderRadius: 9, borderWidth: 1, borderColor: '#8DD39A', backgroundColor: '#E1F8E4', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  noticeText: { color: '#28733A', fontSize: 12, flex: 1 },
  error: { color: '#C0392B', fontSize: 12, marginTop: 12 },
  primaryButton: { minHeight: 52, borderRadius: 26, backgroundColor: '#07863C', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, marginTop: 'auto' },
  primaryText: { color: '#FFF', fontSize: 15 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
});
