import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getMyTeaLands, type TeaLand } from '@/services/tea-land-api';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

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
        <View style={styles.bottomNav}>
          <NavItem icon="home-outline" label="Home" onPress={() => router.replace('/farmer-dashboard')} />
          <NavItem icon="map" label="My Lands" active />
          <NavItem icon="flask-outline" label="Agrochemicals" onPress={() => router.push('/farmer-agrochemicals')} />
          <NavItem icon="bell-outline" label="Notifications" onPress={() => router.push('/farmer-notification')} />
          <NavItem icon="account-outline" label="Profile" onPress={() => router.push('/farmer-profile')} />
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function NavItem({ icon, label, active, onPress }: { icon: IconName; label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={styles.navItem}>
      <MaterialCommunityIcons name={icon} size={22} color={active ? '#168B3E' : '#58776A'} />
      <ThemedText type="small" style={[styles.navLabel, active && styles.activeNavLabel]}>{label}</ThemedText>
      {active && <View style={styles.navIndicator} />}
    </Pressable>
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
        pathname: '/tea-land-details',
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
  title: { color: '#173F25', fontSize: 17, lineHeight: 22 },
  headerLogo: { width: 28, height: 28 },
  landCard: { minHeight: 122, paddingHorizontal: 15, paddingVertical: 14, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12, elevation: 1 },
  landImage: { width: 82, height: 82, borderRadius: 10 },
  landDetails: { flex: 1, justifyContent: 'center' },
  landName: { color: '#23364B', fontSize: 14, lineHeight: 20 },
  landSize: { color: '#64776F', fontSize: 13, lineHeight: 18, marginTop: 3 },
  sectorBadge: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, marginTop: 5 },
  smallSectorBadge: { backgroundColor: '#E5F5E9' },
  mediumSectorBadge: { backgroundColor: '#FFF0D9' },
  sectorText: { fontSize: 11, lineHeight: 15 },
  smallSectorText: { color: '#168B3E' },
  mediumSectorText: { color: '#D88918' },
  addButtonWrap: { paddingHorizontal: 13, paddingTop: 7, paddingBottom: 8 },
  addButton: { minHeight: 42, borderRadius: 22, backgroundColor: '#12552F', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  addText: { color: '#FFF', fontSize: 12 },
  bottomNav: { height: 61, borderTopWidth: 1, borderTopColor: '#D9E9DC', backgroundColor: 'rgba(255,255,255,0.98)', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  navItem: { alignItems: 'center', justifyContent: 'center', minWidth: 60, height: 58 },
  navLabel: { color: '#648074', fontSize: 9, lineHeight: 12, marginTop: 2 },
  activeNavLabel: { color: '#168B3E', fontWeight: '700' },
  navIndicator: { width: 20, height: 2, borderRadius: 1, backgroundColor: '#168B3E', marginTop: 3 },
  loadError: { color: '#B42318', fontSize: 12, marginBottom: 8 },
  emptyHint: { color: '#527565', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 10 },
  pressed: { opacity: 0.8 },
});
