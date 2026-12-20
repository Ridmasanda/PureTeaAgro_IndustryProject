import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';

export default function FieldOfficerDiarySuccessScreen() {
  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.brandLogo}>
          <BrandHeaderLogo />
        </View>
        <View style={styles.content}>
          <View style={styles.successCard}>
            <View style={styles.successDecor}>
              <View style={[styles.confetti, styles.confettiTeal]} />
              <View style={[styles.confetti, styles.confettiYellow]} />
              <View style={[styles.confetti, styles.confettiGreen]} />
              <View style={[styles.confetti, styles.confettiRight]} />
              <View style={styles.successCircle}>
                <MaterialCommunityIcons name="check-bold" size={38} color="#FFFFFF" />
              </View>
            </View>

            <ThemedText type="subtitle" style={styles.title}>
              Field Diary Saved{'\n'}Successfully!
            </ThemedText>

            <Pressable
              accessibilityLabel="Back to Dashboard"
              accessibilityRole="button"
              onPress={() => router.replace('/field-officer-dashboard')}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
              <ThemedText type="smallBold" style={styles.primaryText}>Back to Dashboard</ThemedText>
            </Pressable>

            <Pressable
              accessibilityLabel="View Diary History"
              accessibilityRole="button"
              onPress={() => router.replace('/field-officer-diary-history')}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}>
              <ThemedText type="smallBold" style={styles.secondaryText}>View Diary History</ThemedText>
            </Pressable>

            <View pointerEvents="none" style={styles.bottomDecoration}>
              <View style={styles.leftHill} />
              <View style={styles.rightHill} />
              <MaterialCommunityIcons name="sprout" size={54} color="#53A85A" style={styles.sprout} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(246,255,248,0.58)' },
  safeArea: { flex: 1, paddingHorizontal: 18 },
  brandLogo: { position: 'absolute', top: 8, right: 16, zIndex: 1 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  successCard: {
    width: '100%',
    maxWidth: 390,
    minHeight: 430,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 92,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#16834B',
    backgroundColor: 'rgba(250,255,250,0.94)',
    overflow: 'hidden',
    shadowColor: '#176A3C',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  successDecor: { width: 180, height: 112, alignItems: 'center', justifyContent: 'center' },
  successCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#35A23B',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#176A3C',
    shadowOpacity: 0.2,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  confetti: { position: 'absolute', width: 8, height: 3, borderRadius: 2 },
  confettiTeal: { left: 20, top: 42, backgroundColor: '#319BA0', transform: [{ rotate: '35deg' }] },
  confettiYellow: { left: 43, top: 19, backgroundColor: '#C8C936', transform: [{ rotate: '50deg' }] },
  confettiGreen: { left: 37, top: 68, width: 5, backgroundColor: '#64B765', transform: [{ rotate: '-35deg' }] },
  confettiRight: { right: 25, top: 27, backgroundColor: '#E4A62B', transform: [{ rotate: '-50deg' }] },
  title: {
    color: '#155D32',
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 19,
  },
  primaryButton: { width: '100%', minHeight: 48, borderRadius: 25, backgroundColor: '#087A32', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryText: { color: '#FFFFFF', fontSize: 15, lineHeight: 20 },
  secondaryButton: { width: '100%', minHeight: 48, borderRadius: 25, borderWidth: 1.5, borderColor: '#23834D', backgroundColor: 'rgba(255,255,255,0.72)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 10 },
  secondaryText: { color: '#172B20', fontSize: 15, lineHeight: 20 },
  bottomDecoration: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 83 },
  leftHill: { position: 'absolute', left: -20, right: 75, bottom: -34, height: 83, borderRadius: 80, backgroundColor: 'rgba(195,237,182,0.8)', transform: [{ rotate: '-8deg' }] },
  rightHill: { position: 'absolute', left: 90, right: -25, bottom: -47, height: 95, borderRadius: 90, backgroundColor: 'rgba(166,222,141,0.72)', transform: [{ rotate: '8deg' }] },
  sprout: { position: 'absolute', right: 19, bottom: 9 },
  buttonPressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
});
