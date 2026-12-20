import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState, type ComponentProps } from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Farmer = {
  name: string;
  id: string;
  area: string;
  avatar: 'man' | 'woman';
};

const farmers: Farmer[] = [
  { name: 'Nimal Perera', id: 'F001', area: '3.5 ha', avatar: 'man' },
  { name: 'Sunil Silva', id: 'F002', area: '5.2 ha', avatar: 'man' },
  { name: 'Kamalani Fernando', id: 'F003', area: '2.8 ha', avatar: 'woman' },
  { name: 'Wijesinghe Rohan', id: 'F004', area: '4.1 ha', avatar: 'man' },
  { name: 'Sampath Jayasinghe', id: 'F005', area: '6.3 ha', avatar: 'man' },
  { name: 'Chandrika Perera', id: 'F006', area: '3.2 ha', avatar: 'woman' },
];

function FarmerAvatar({ type }: { type: Farmer['avatar'] }) {
  return (
    <View style={styles.avatar}>
      <View style={[styles.avatarHair, type === 'woman' && styles.avatarHairWoman]} />
      <View style={styles.avatarFace} />
      <View style={styles.avatarShirt} />
    </View>
  );
}

function BottomTab({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.bottomTab}>
      <MaterialCommunityIcons name={icon} size={18} color={active ? '#16834B' : '#A2AABA'} />
      <ThemedText style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</ThemedText>
    </Pressable>
  );
}

export default function FieldOfficerFarmersScreen() {
  const [search, setSearch] = useState('');
  const filteredFarmers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return farmers;
    return farmers.filter((farmer) => `${farmer.name} ${farmer.id}`.toLowerCase().includes(query));
  }, [search]);

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable
                accessibilityLabel="Go back to dashboard"
                accessibilityRole="button"
                onPress={() => router.back()}
                style={styles.headerButton}>
                <MaterialCommunityIcons name="arrow-left" size={23} color="#FFFFFF" />
              </Pressable>
              <ThemedText type="smallBold" style={styles.headerTitle}>
                Farmers
              </ThemedText>
              <BrandHeaderLogo />
            </View>

            <View style={styles.searchWrap}>
              <MaterialCommunityIcons name="magnify" size={18} color="#16935E" />
              <TextInput
                accessibilityLabel="Search farmers"
                onChangeText={setSearch}
                placeholder="Search farmer name or ID..."
                placeholderTextColor="#A2AFB7"
                style={styles.searchInput}
                value={search}
              />
                <MaterialCommunityIcons name="leaf" size={17} color="#7CA98A" />
            </View>

              <View style={styles.countBadge}>
                <MaterialCommunityIcons name="account-group-outline" size={17} color="#397458" />
                <ThemedText type="smallBold" style={styles.countText}>
                  {filteredFarmers.length} Farmers
                </ThemedText>
              </View>

            <View style={styles.farmerList}>
              {filteredFarmers.map((farmer) => (
                <Pressable
                  accessibilityLabel={`${farmer.name}, Farmer ID ${farmer.id}, ${farmer.area}, Active`}
                  accessibilityRole="button"
                  key={farmer.id}
                  onPress={() =>
                    router.push({
                      pathname: '/field-officer-farmer-details',
                      params: { name: farmer.name, id: farmer.id, area: farmer.area, avatar: farmer.avatar },
                    })
                  }
                  style={({ pressed }) => [styles.farmerCard, pressed && styles.cardPressed]}>
                  <FarmerAvatar type={farmer.avatar} />
                  <View style={styles.farmerDetails}>
                    <View style={styles.farmerNameRow}>
                      <ThemedText type="smallBold" style={styles.farmerName}>
                        {farmer.name}
                      </ThemedText>
                      <View style={styles.activeBadge}>
                        <View style={styles.activeDot} />
                        <ThemedText style={styles.activeText}>Active</ThemedText>
                      </View>
                    </View>
                    <ThemedText style={styles.farmerId}>Farmer ID: {farmer.id}</ThemedText>
                    <View style={styles.farmerMeta}>
                      <MaterialCommunityIcons name="leaf" size={14} color="#14905A" />
                      <ThemedText style={styles.areaText}>{farmer.area}</ThemedText>
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color="#527A65" />
                </Pressable>
              ))}
              {filteredFarmers.length === 0 && (
                <ThemedText style={styles.emptyText}>No farmers found.</ThemedText>
              )}
            </View>
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" active />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.37)',
  },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 12 },
  header: {
    minHeight: 62,
    marginHorizontal: 5,
    marginTop: 5,
    borderRadius: 16,
    backgroundColor: 'rgba(9, 104, 55, 0.88)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 19,
    lineHeight: 25,
    marginLeft: 10,
  },
  searchWrap: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: 'rgba(205,230,214,0.95)',
    backgroundColor: 'rgba(255,255,255,0.91)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    marginHorizontal: 10,
    marginTop: 12,
  },
  searchInput: {
    flex: 1,
    color: '#203D2D',
    fontSize: 14,
    lineHeight: 19,
    marginHorizontal: 9,
    paddingVertical: 8,
  },
  countBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.74)',
    borderWidth: 1,
    borderColor: 'rgba(223,237,226,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
  },
  countText: {
    color: '#214C34',
    fontSize: 13,
    lineHeight: 18,
  },
  farmerList: { flexGrow: 1, paddingHorizontal: 9, gap: 9 },
  farmerCard: {
    minHeight: 80,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(218,234,222,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 9,
    shadowColor: '#1C5D39',
    shadowOpacity: 0.08,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardPressed: { opacity: 0.84 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 27,
    backgroundColor: '#C9EED6',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginRight: 11,
  },
  avatarHair: {
    position: 'absolute',
    top: 7,
    width: 28,
    height: 19,
    borderRadius: 15,
    backgroundColor: '#257B48',
  },
  avatarHairWoman: {
    width: 32,
    height: 34,
    top: 6,
    borderRadius: 17,
  },
  avatarFace: {
    width: 19,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E8B68A',
    marginBottom: 14,
  },
  avatarShirt: {
    position: 'absolute',
    bottom: 0,
    width: 37,
    height: 17,
    borderRadius: 19,
    backgroundColor: '#186A3E',
  },
  farmerDetails: { flex: 1, minWidth: 0 },
  farmerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  farmerName: { flex: 1, color: '#1F3529', fontSize: 15, lineHeight: 19 },
  farmerId: { color: '#536B5C', fontSize: 12, lineHeight: 16, marginTop: 1 },
  farmerMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  areaText: { color: '#315C43', fontSize: 12, lineHeight: 16, marginLeft: 3 },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(214,248,222,0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  activeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#19A34A' },
  activeText: { color: '#1A6635', fontSize: 11, lineHeight: 14, fontWeight: '700' },
  emptyText: {
    textAlign: 'center',
    color: '#284D3A',
    fontSize: 14,
    paddingVertical: 35,
    marginTop: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  bottomNavigation: {
    height: 57,
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopWidth: 1,
    borderTopColor: '#E4E8E6',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 54 },
  bottomLabel: { color: '#9CA6B3', fontSize: 8, lineHeight: 11 },
  bottomLabelActive: { color: '#16834B', fontWeight: '700' },
});
