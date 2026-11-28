import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getMyTeaLands, type TeaLand } from '@/services/tea-land-api';

export default function FarmerMyTeaLandsScreen() {
  const [savedLands, setSavedLands] = useState<TeaLand[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    getMyTeaLands().then((items) => {
      if (active) {
        setSavedLands(items);
        setLoadError('');
      }
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Could not load tea lands.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []));

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}><MaterialCommunityIcons name="arrow-left" size={23} color="#173F25" /></Pressable>
            <ThemedText type="smallBold" style={styles.title}>My Tea Lands</ThemedText>
            <Image source={require('@/assets/images/icon.png')} style={styles.headerLogo} resizeMode="contain" />
          </View>
          {!!loadError && <ThemedText type="small" style={styles.loadError}>{loadError}</ThemedText>}
          {savedLands.map((land) => (
            <LandCard
              key={land.id}
              id={land.id}
              name={land.landName}
              size={`${land.area} hectares`}
              sector={land.area >= 10 ? 'Medium Sector' : 'Small Sector'}
              registrationNumber={land.registrationNumber ?? undefined}
              location={land.location}
              databaseLand
            />
          ))}
          {loading && <ThemedText type="small" style={styles.emptyHint}>Loading your tea lands...</ThemedText>}
          {!loading && !loadError && savedLands.length === 0 && <ThemedText type="small" style={styles.emptyHint}>No tea lands saved to your account yet.</ThemedText>}
        </ScrollView>
        <View style={styles.addButtonWrap}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/farmer-register-tea-land')} style={styles.addButton}>
            <MaterialCommunityIcons name="plus" size={16} color="#FFF" />
            <ThemedText type="smallBold" style={styles.addText}>Add New Tea Land</ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function LandCard({ id, name, size, sector, registrationNumber, location, databaseLand = false }: {
  id: string;
  name: string;
  size: string;
  sector: string;
  registrationNumber?: string;
  location?: string;
  databaseLand?: boolean;
}) {
  const isSmallSector = sector === 'Small Sector';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View sectors for ${name}`}
      onPress={() => router.push({
        pathname: '/field-officer-tea-land-details',
        params: {
          landId: id,
          landName: name,
          area: size.replace(' hectares', ''),
          role: 'farmer',
          databaseLand: databaseLand ? 'true' : 'false',
          registrationNumber: registrationNumber ?? '',
          location: location ?? '',
        },
      })}
      style={({ pressed }) => [styles.landCard, pressed && styles.pressed]}>
      <Image source={require('@/assets/images/background.png')} style={styles.landImage} />
      <View style={styles.landDetails}>
        <ThemedText type="smallBold" style={styles.landName}>{name}</ThemedText>
        <ThemedText style={styles.landSize}>{size}</ThemedText>
        <View style={[styles.sectorBadge, isSmallSector ? styles.smallSectorBadge : styles.mediumSectorBadge]}>
          <ThemedText style={[styles.sectorText, isSmallSector ? styles.smallSectorText : styles.mediumSectorText]}>{sector}</ThemedText>
        </View>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={18} color="#C0C9D0" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5FCF7' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#F7FFF8', opacity: 0.62 },
  safeArea: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 4, paddingBottom: 14 },
  header: { height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
  backButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#17283D', fontSize: 13 },
  headerLogo: { width: 28, height: 28 },
  landCard: { minHeight: 68, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 9, elevation: 1 },
  landImage: { width: 49, height: 49, borderRadius: 8 },
  landDetails: { flex: 1, justifyContent: 'center' },
  landName: { color: '#23364B', fontSize: 10, lineHeight: 14 },
  landSize: { color: '#8B9AAF', fontSize: 8, lineHeight: 11, marginTop: 1 },
  sectorBadge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginTop: 2 },
  smallSectorBadge: { backgroundColor: '#E5F5E9' },
  mediumSectorBadge: { backgroundColor: '#FFF0D9' },
  sectorText: { fontSize: 7, lineHeight: 10 },
  smallSectorText: { color: '#168B3E' },
  mediumSectorText: { color: '#D88918' },
  addButtonWrap: { paddingHorizontal: 13, paddingTop: 7, paddingBottom: 8, backgroundColor: 'rgba(255,255,255,0.72)' },
  addButton: { minHeight: 42, borderRadius: 22, backgroundColor: '#12552F', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  addText: { color: '#FFF', fontSize: 10 },
  loadError: { color: '#B42318', fontSize: 9, marginBottom: 8 },
  emptyHint: { color: '#527565', fontSize: 10, textAlign: 'center', marginTop: 10 },
  pressed: { opacity: 0.8 },
});
