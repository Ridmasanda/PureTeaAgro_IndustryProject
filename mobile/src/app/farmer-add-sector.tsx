import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { createTeaLandSector, getTeaLand, type TeaLand } from '@/services/tea-land-api';

const teaVarieties = ['TRI 2025', 'TRI 3019', 'Clonal', 'Other'];

type BoundaryPoint = { x: number; y: number };

export default function FarmerAddSectorScreen() {
  const { landId = '', landName = 'Tea Land' } = useLocalSearchParams<{ landId?: string; landName?: string }>();
  const [land, setLand] = useState<TeaLand | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sectorForm, setSectorForm] = useState({ name: '', area: '', teaVariety: 'TRI 2025', plantAge: '' });
  const [boundaryPoints, setBoundaryPoints] = useState<BoundaryPoint[]>([]);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    getTeaLand(landId).then((loadedLand) => {
      if (active) {
        setLand(loadedLand);
        setError('');
      }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load this tea land.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [landId]));

  const assignedArea = land?.sectors.reduce((total, sector) => total + sector.area, 0) ?? 0;
  const remainingArea = Math.max(0, (land?.area ?? 0) - assignedArea);
  const boundarySegments = boundaryPoints.length > 2
    ? boundaryPoints.map((point, index) => ({ start: point, end: boundaryPoints[(index + 1) % boundaryPoints.length] }))
    : boundaryPoints.slice(1).map((point, index) => ({ start: boundaryPoints[index], end: point }));

  const saveSector = async () => {
    const area = Number(sectorForm.area);
    if (!land) {
      setError('Tea land details are not available. Try again after reloading.');
      return;
    }
    if (!sectorForm.name.trim() || !Number.isFinite(area) || area <= 0) {
      setError('Enter a sector name and a valid area greater than zero.');
      return;
    }
    if (sectorForm.plantAge.trim() && (!Number.isFinite(Number(sectorForm.plantAge)) || Number(sectorForm.plantAge) < 0)) {
      setError('Enter a valid plant age in years.');
      return;
    }
    if (area > remainingArea + 0.000001) {
      setError(`Sector area cannot exceed the remaining ${remainingArea.toFixed(1)} ha.`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await createTeaLandSector(land.id, {
        name: sectorForm.name.trim(),
        area,
        teaVariety: sectorForm.teaVariety,
        plantAge: sectorForm.plantAge.trim(),
        boundaryPoints,
      });
      Alert.alert('Sector Saved', `${sectorForm.name.trim()} has been added to ${land.landName}.`, [
        { text: 'View Tea Land', onPress: () => router.back() },
      ]);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this sector.');
    } finally {
      setSaving(false);
    }
  };

  const updateForm = (key: keyof typeof sectorForm, value: string) => {
    setSectorForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={23} color="#173F25" />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText type="smallBold" style={styles.title}>Add Sector</ThemedText>
            <ThemedText type="small" style={styles.subtitle}>{landName}</ThemedText>
          </View>
          <BrandHeaderLogo />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {loading && <ThemedText type="small" style={styles.message}>Loading land details...</ThemedText>}
          {!loading && land && (
            <>
              <View style={styles.fieldCard}>
                <ThemedText type="small" style={styles.label}>Sector name *</ThemedText>
                <TextInput value={sectorForm.name} onChangeText={(value) => updateForm('name', value)} placeholder="e.g. Sector 3 - Road Front" placeholderTextColor="#8AA4A8" style={styles.input} />
              </View>
              <View style={styles.fieldCard}>
                <ThemedText type="small" style={styles.label}>Area (hectares) *</ThemedText>
                <TextInput value={sectorForm.area} onChangeText={(value) => updateForm('area', value)} placeholder="e.g. 2.0" placeholderTextColor="#8AA4A8" keyboardType="decimal-pad" style={styles.input} />
              </View>
              <View style={styles.fieldCard}>
                <ThemedText type="small" style={styles.label}>Tea variety</ThemedText>
                <View style={styles.chipRow}>
                  {teaVarieties.map((variety) => (
                    <Pressable key={variety} accessibilityRole="button" accessibilityState={{ selected: sectorForm.teaVariety === variety }} onPress={() => updateForm('teaVariety', variety)} style={[styles.chip, sectorForm.teaVariety === variety && styles.chipSelected]}>
                      <ThemedText type="smallBold" style={[styles.chipText, sectorForm.teaVariety === variety && styles.chipTextSelected]}>{variety}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.fieldCard}>
                <ThemedText type="small" style={styles.label}>Plant age (years)</ThemedText>
                <TextInput value={sectorForm.plantAge} onChangeText={(value) => updateForm('plantAge', value)} placeholder="e.g. 3" placeholderTextColor="#8AA4A8" keyboardType="decimal-pad" style={styles.input} />
              </View>

              <ThemedText type="smallBold" style={styles.sectionTitle}>Boundary map (optional)</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tap to add a boundary point"
                onLayout={(event) => setMapSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
                onPress={(event) => {
                  if (mapSize.width && mapSize.height) {
                    setBoundaryPoints((current) => [...current, {
                      x: event.nativeEvent.locationX / mapSize.width,
                      y: event.nativeEvent.locationY / mapSize.height,
                    }]);
                  }
                }}
                style={styles.boundaryMap}>
                <View pointerEvents="none" style={[styles.mapPlot, styles.mapPlotOne]} />
                <View pointerEvents="none" style={[styles.mapPlot, styles.mapPlotTwo]} />
                <View pointerEvents="none" style={[styles.mapPlot, styles.mapPlotThree]} />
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
              <ThemedText type="small" style={styles.hint}>Tap points on the map to draw the sector boundary.</ThemedText>
              {boundaryPoints.length > 0 && (
                <Pressable accessibilityRole="button" onPress={() => setBoundaryPoints([])} style={styles.clearButton}>
                  <ThemedText type="small">Clear boundary ({boundaryPoints.length} points)</ThemedText>
                </Pressable>
              )}

              <View style={styles.remainingCard}>
                <ThemedText type="smallBold" style={styles.remainingTitle}>Remaining area: {remainingArea.toFixed(1)} ha</ThemedText>
                <ThemedText type="small" style={styles.remainingText}>{assignedArea.toFixed(1)} of {land.area.toFixed(1)} ha already assigned to sectors.</ThemedText>
              </View>
            </>
          )}
          {!!error && <ThemedText type="small" style={styles.error}>{error}</ThemedText>}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancelButton}>
              <ThemedText type="smallBold" style={styles.cancelText}>Cancel</ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving || loading || !land} onPress={saveSector} style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, (saving || loading || !land) && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.saveText}>{saving ? 'Saving...' : 'Save Sector'}</ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.62 },
  safeArea: { flex: 1 },
  header: { minHeight: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'center' },
  title: { color: '#17283D', fontSize: 13 },
  subtitle: { color: '#82928D', fontSize: 8, marginTop: 1 },
  content: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 22 },
  fieldCard: { borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, marginBottom: 8, backgroundColor: 'rgba(255,255,255,0.96)' },
  label: { color: '#48675A', fontSize: 9, marginBottom: 5 },
  input: { minHeight: 35, borderRadius: 7, borderWidth: 1, borderColor: '#DDE9E1', paddingHorizontal: 9, color: '#23364B', fontSize: 11, backgroundColor: '#FCFEFC' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F0F5F1', borderWidth: 1, borderColor: '#E1EAE3' },
  chipSelected: { backgroundColor: '#E2F4E7', borderColor: '#56A66E' },
  chipText: { color: '#66786D', fontSize: 8 },
  chipTextSelected: { color: '#146332' },
  sectionTitle: { color: '#48675A', fontSize: 10, marginTop: 4, marginBottom: 6 },
  boundaryMap: { height: 160, borderRadius: 10, backgroundColor: '#273749', overflow: 'hidden' },
  mapPlot: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)' },
  mapPlotOne: { left: '37%', top: 9, width: '48%', height: 55, backgroundColor: '#3978D8', transform: [{ rotate: '-3deg' }] },
  mapPlotTwo: { left: '3%', top: 67, width: '48%', height: 81, backgroundColor: '#E69B0D', transform: [{ rotate: '-7deg' }] },
  mapPlotThree: { left: '42%', top: 67, width: '54%', height: 82, backgroundColor: '#12B483', transform: [{ rotate: '-5deg' }] },
  boundaryLine: { position: 'absolute', height: 2, backgroundColor: '#FFFFFF', transformOrigin: 'center' },
  boundaryPoint: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#14552E' },
  hint: { color: '#73867B', fontSize: 8, marginTop: 5 },
  clearButton: { alignSelf: 'flex-start', marginTop: 5 },
  remainingCard: { marginTop: 11, padding: 11, borderRadius: 10, backgroundColor: '#E8F6EB', borderWidth: 1, borderColor: '#CDE8D3' },
  remainingTitle: { color: '#176333', fontSize: 10 },
  remainingText: { color: '#61786A', fontSize: 8, marginTop: 3 },
  message: { color: '#527565', fontSize: 9, textAlign: 'center', marginVertical: 20 },
  error: { color: '#B42318', fontSize: 9, marginTop: 9 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 14 },
  cancelButton: { flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: '#B8CDBE', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF' },
  cancelText: { color: '#476554', fontSize: 10 },
  saveButton: { flex: 1.4, minHeight: 40, borderRadius: 20, backgroundColor: '#12552F', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFF', fontSize: 10 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.82 },
});
