import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';

const purposes = [
  { label: 'Routine Visit', icon: 'leaf' as const },
  { label: 'Plucking Check', icon: 'content-cut' as const },
  { label: 'Crop Quality Check', icon: 'shield-check-outline' as const },
  { label: 'Agrochemical Check', icon: 'flask-outline' as const },
  { label: 'Land Maintenance Check', icon: 'chart-bar' as const },
  { label: 'Other', icon: 'dots-horizontal' as const },
];

function SelectInput({
  placeholder,
  value,
  onPress,
}: {
  placeholder: string;
  value?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={value || placeholder} onPress={onPress} style={styles.selectInput}>
      <ThemedText numberOfLines={1} style={[styles.selectText, !value && styles.placeholderText]}>{value || placeholder}</ThemedText>
      <MaterialCommunityIcons name="chevron-right" size={18} color="#97AAB5" />
    </Pressable>
  );
}

export default function FieldOfficerFieldVisitScreen() {
  const params = useLocalSearchParams<{ name?: string; id?: string; area?: string }>();
  const [purpose, setPurpose] = useState('Routine Visit');
  const [findings, setFindings] = useState('');
  const [issues, setIssues] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [photos, setPhotos] = useState(2);

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
          <View style={styles.page}>
            <View style={styles.header}>
              <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={22} color="#16834B" />
              </Pressable>
              <ThemedText type="smallBold" style={styles.headerTitle}>Field Visit</ThemedText>
              <BrandHeaderLogo />
            </View>

            <View style={styles.content}>
              <View style={styles.farmerHeader}>
                <View style={styles.farmerAvatar}>
                  <MaterialCommunityIcons name="account" size={30} color="#0A7044" />
                </View>
                <View style={styles.farmerCopy}>
                  <ThemedText type="smallBold" style={styles.farmerName}>{params.name ?? 'Nimal Perera'}</ThemedText>
                  <ThemedText style={styles.farmerId}>Farmer ID: {params.id ?? 'FRM-0021'}</ThemedText>
                </View>
              </View>

              <View style={styles.visitMeta}>
                <MetaItem icon="leaf" label="FARMER AREA" value={params.area ?? '3.5 ha'} />
                <MetaItem icon="calendar-outline" label="VISIT DATE" value={new Date().toLocaleDateString()} />
                <MetaItem icon="target" label="PURPOSE" value={purpose} />
              </View>

              <View style={styles.purposeSection}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>Select Visit Purpose</ThemedText>
                <View style={styles.purposeGrid}>
                  {purposes.map((item) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={item.label}
                      key={item.label}
                      onPress={() => setPurpose(item.label)}
                      style={[styles.purposeCard, purpose === item.label && styles.purposeCardSelected]}>
                      <MaterialCommunityIcons name={item.icon} size={19} color={purpose === item.label ? '#087A4A' : '#428C60'} />
                      <ThemedText style={styles.purposeText}>{item.label}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.visitFields}>
                <View style={styles.fieldRow}>
                  <ThemedText type="smallBold" style={styles.fieldLabel}>Findings</ThemedText>
                  <SelectInput placeholder="Add your findings..." value={findings} onPress={() => setFindings('Tea plants are growing well')} />
                </View>
                <View style={styles.fieldRow}>
                  <ThemedText type="smallBold" style={styles.fieldLabel}>Issues</ThemedText>
                  <SelectInput placeholder="Optional" value={issues} onPress={() => setIssues('No issues observed')} />
                </View>
                <View style={styles.fieldRow}>
                  <ThemedText numberOfLines={1} type="smallBold" style={styles.fieldLabel}>Recommendations</ThemedText>
                  <SelectInput placeholder="Add recommendations..." value={recommendations} onPress={() => setRecommendations('Continue regular maintenance')} />
                </View>
              </View>

              <View style={styles.photoSection}>
                <ThemedText type="smallBold" style={styles.sectionTitle}>
                  <MaterialCommunityIcons name="camera-outline" size={17} color="#1A7651" /> Visit Photos
                </ThemedText>
                <View style={styles.photos}>
                  <Pressable accessibilityLabel="Take a photo" accessibilityRole="button" style={styles.cameraTile}>
                    <MaterialCommunityIcons name="camera-outline" size={22} color="#FFFFFF" />
                  </Pressable>
                  {Array.from({ length: photos }).map((_, index) => (
                    <Image key={index} source={require('@/assets/images/background.png')} style={styles.photo} />
                  ))}
                  <Pressable accessibilityLabel="Add photo" accessibilityRole="button" onPress={() => setPhotos((count) => Math.min(count + 1, 4))} style={styles.addPhoto}>
                    <MaterialCommunityIcons name="plus" size={22} color="#159867" />
                  </Pressable>
                </View>
              </View>
            </View>

            <Pressable accessibilityLabel="Save Field Visit" accessibilityRole="button" style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="content-save-outline" size={17} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.saveText}>Save Field Visit</ThemedText>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

function MetaItem({ icon, label, value }: { icon: 'leaf' | 'calendar-outline' | 'target'; label: string; value: string }) {
  return (
    <View style={styles.metaItem}>
      <View style={styles.metaIcon}><MaterialCommunityIcons name={icon} size={13} color="#17915E" /></View>
      <View style={styles.metaCopy}>
        <ThemedText numberOfLines={1} style={styles.metaLabel}>{label}</ThemedText>
        <ThemedText numberOfLines={1} type="smallBold" style={styles.metaValue}>{value}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  keyboard: { flex: 1 },
  page: { flex: 1 },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, backgroundColor: 'rgba(250,255,251,0.76)' },
  backButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#173E36', fontSize: 18, lineHeight: 24, marginLeft: 6 },
  headerBrand: { color: '#397B59', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  content: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 5, paddingBottom: 7 },
  farmerHeader: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5 },
  farmerAvatar: { width: 43, height: 43, borderRadius: 22, backgroundColor: 'rgba(207,240,218,0.9)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' },
  farmerCopy: { flex: 1, marginLeft: 11 },
  farmerName: { color: '#1E3829', fontSize: 16, lineHeight: 21 },
  farmerId: { color: '#526D5E', fontSize: 12, lineHeight: 17, marginTop: 2 },
  visitMeta: { minHeight: 47, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(214,236,220,0.9)', backgroundColor: 'rgba(255,255,255,0.76)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 5 },
  metaItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 2 },
  metaCopy: { flexShrink: 1 },
  metaIcon: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(226,247,234,0.95)', alignItems: 'center', justifyContent: 'center' },
  metaLabel: { color: '#5D7768', fontSize: 9, lineHeight: 12 },
  metaValue: { color: '#243E30', fontSize: 11, lineHeight: 15, marginTop: 1 },
  purposeSection: { marginTop: 2 },
  sectionTitle: { color: '#173F2B', fontSize: 14, lineHeight: 19, marginBottom: 5 },
  purposeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  purposeCard: { width: '31.8%', height: 53, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.82)', borderWidth: 1, borderColor: 'rgba(222,239,226,0.9)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  purposeCardSelected: { borderWidth: 1.5, borderColor: '#16834B', backgroundColor: 'rgba(233,250,238,0.9)' },
  purposeText: { color: '#345646', textAlign: 'center', fontSize: 11, lineHeight: 14, marginTop: 3 },
  visitFields: { gap: 6 },
  fieldRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fieldLabel: { width: 116, color: '#183F2B', fontSize: 13, lineHeight: 17 },
  selectInput: { flex: 1, minHeight: 40, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(184,222,194,0.95)', backgroundColor: 'rgba(255,255,255,0.93)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11 },
  selectText: { flex: 1, color: '#263F32', fontSize: 13, lineHeight: 18 },
  placeholderText: { color: '#526A5D' },
  photoSection: { marginTop: 2 },
  photos: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  cameraTile: { width: 43, height: 43, borderRadius: 9, backgroundColor: '#087A4A', alignItems: 'center', justifyContent: 'center' },
  photo: { width: 43, height: 43, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
  addPhoto: { width: 43, height: 43, borderRadius: 9, borderWidth: 1, borderStyle: 'dashed', borderColor: '#77C89B', backgroundColor: 'rgba(240,255,247,0.78)', alignItems: 'center', justifyContent: 'center' },
  saveButton: { minHeight: 48, marginHorizontal: 15, marginTop: 3, marginBottom: 7, borderRadius: 25, backgroundColor: '#087A3B', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveText: { color: '#FFFFFF', fontSize: 15, lineHeight: 20 },
  pressed: { opacity: 0.82 },
});
