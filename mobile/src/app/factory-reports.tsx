import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps } from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import type { FactoryReportType } from '@/services/factory-report-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const reports: {
  type: FactoryReportType;
  title: string;
  description: string;
  icon: IconName;
  color: string;
}[] = [
  {
    type: 'green_leaf',
    title: 'Green Leaf Collection Report',
    description: 'Collection, quality, weight and PHI',
    icon: 'leaf',
    color: '#1A9C70',
  },
  {
    type: 'chemical_usage',
    title: 'Chemical Usage Report',
    description: 'Chemical distributions by unit',
    icon: 'flask-outline',
    color: '#118A70',
  },
  {
    type: 'field_diary',
    title: 'Field Diary Report',
    description: 'Completed Field Officer diaries',
    icon: 'clipboard-text-outline',
    color: '#168E74',
  },
  {
    type: 'production',
    title: 'Production Report',
    description: 'Batch stages and individual weights',
    icon: 'factory',
    color: '#148B69',
  },
  {
    type: 'tea_dispatch',
    title: 'Tea Dispatch Report',
    description: 'Dispatch quantities, grades and destinations',
    icon: 'truck-delivery-outline',
    color: '#138A70',
  },
  {
    type: 'phi_traceability',
    title: 'PHI & Traceability Report',
    description: 'Collections, applications, inspections and linked records',
    icon: 'shield-check-outline',
    color: '#148A58',
  },
];

export default function FactoryReportsScreen() {
  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={20} color="#30473A" />
          </Pressable>
          <View style={styles.brand}>
            <MaterialCommunityIcons name="leaf" size={15} color="#087B4A" />
            <ThemedText type="smallBold" style={styles.brandName}>PureTeaAgro</ThemedText>
          </View>
          <BrandHeaderLogo />
        </View>
        <View style={styles.page}>
          <View style={styles.titleRow}>
            <View>
              <ThemedText type="smallBold" style={styles.screenTitle}>Factory Reports</ThemedText>
              <ThemedText type="small" style={styles.screenSubtitle}>Build, export and submit factory-scoped snapshots</ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View report submissions"
              onPress={() => router.push('./factory-report-submissions')}
              style={styles.submissionsButton}>
              <MaterialCommunityIcons name="file-document-check-outline" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.reportGrid} showsVerticalScrollIndicator={false}>
            {reports.map((report) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${report.title}`}
                key={report.type}
                onPress={() => {
                  if (report.type === 'field_diary') {
                    router.push('./factory-field-diary-report');
                  } else {
                    router.push({
                      pathname: './factory-report-detail',
                      params: { reportType: report.type },
                    });
                  }
                }}
                style={({ pressed }) => [styles.reportCard, pressed && styles.cardPressed]}>
                <View style={[styles.reportIcon, { backgroundColor: `${report.color}19` }]}>
                  <MaterialCommunityIcons name={report.icon} size={19} color={report.color} />
                </View>
                <ThemedText type="smallBold" style={styles.reportTitle}>{report.title}</ThemedText>
                <ThemedText type="small" style={styles.reportDescription}>{report.description}</ThemedText>
                <View style={styles.viewReportButton}>
                  <ThemedText type="smallBold" style={styles.viewReportText}>View report</ThemedText>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <FactoryOfficerBottomNav activeTab="Reports" />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(249, 253, 247, 0.76)' },
  safeArea: { flex: 1 },
  header: { height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  backButton: { width: 28, height: 32, justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  brandName: { color: '#087344', fontSize: 9 },
  page: { flex: 1, paddingHorizontal: 11, paddingTop: 5 },
  titleRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  screenTitle: { color: '#21372A', fontSize: 15, lineHeight: 20 },
  screenSubtitle: { color: '#7A887F', fontSize: 8, lineHeight: 12 },
  submissionsButton: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#087B4A' },
  reportGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7, paddingTop: 7, paddingBottom: 10 },
  reportCard: { width: '48.7%', minHeight: 94, padding: 8, borderRadius: 11, borderWidth: 1, borderColor: '#E5EBE3', backgroundColor: 'rgba(255,255,255,0.96)' },
  cardPressed: { opacity: 0.83 },
  reportIcon: { width: 27, height: 27, alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginBottom: 5 },
  reportTitle: { color: '#314438', fontSize: 8, lineHeight: 11 },
  reportDescription: { color: '#8A968E', fontSize: 7, lineHeight: 9, marginTop: 2 },
  viewReportButton: { minHeight: 19, alignItems: 'center', justifyContent: 'center', marginTop: 5, borderRadius: 5, backgroundColor: '#E7F7EB' },
  viewReportText: { color: '#16824B', fontSize: 8 },
});
