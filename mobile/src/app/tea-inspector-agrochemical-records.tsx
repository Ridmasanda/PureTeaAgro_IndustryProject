import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { useAgrochemicalRecords, useFarmer } from '@/hooks/useTeaInspector';

function formatDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function TeaInspectorAgrochemicalRecordsScreen() {
  const { farmerId } = useLocalSearchParams<{ farmerId?: string }>();
  const id = Array.isArray(farmerId) ? farmerId[0] ?? '' : farmerId ?? '';
  const farmerQuery = useFarmer(id);
  const recordsQuery = useAgrochemicalRecords(id, 50);
  const isLoading = farmerQuery.isLoading || recordsQuery.isLoading;
  const errorQuery = farmerQuery.isError ? farmerQuery : recordsQuery;

  const retry = () => {
    void Promise.all([farmerQuery.refetch(), recordsQuery.refetch()]);
  };

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <View pointerEvents="none" style={styles.backgroundWash} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to farmer details"
            onPress={() => router.back()}
            style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={20} color="#344458" />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText type="smallBold" style={styles.headerTitle}>Agrochemical Records</ThemedText>
            <ThemedText type="small" style={styles.headerSubtitle}>
              {farmerQuery.data?.name ?? 'Farmer records'}
            </ThemedText>
          </View>
          <MaterialCommunityIcons name="flask-outline" size={20} color="#07815A" />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {isLoading ? (
            <View style={styles.state}>
              <ActivityIndicator size="small" color="#07815A" />
            </View>
          ) : errorQuery.isError ? (
            <View style={styles.state}>
              <ThemedText type="small" style={styles.errorText}>
                {errorQuery.error instanceof Error
                  ? errorQuery.error.message
                  : 'Could not load agrochemical records.'}
              </ThemedText>
              <Pressable accessibilityRole="button" onPress={retry} style={styles.retryButton}>
                <ThemedText type="smallBold" style={styles.retryText}>Retry</ThemedText>
              </Pressable>
            </View>
          ) : (
            <>
              {farmerQuery.data ? (
                <View style={styles.farmerCard}>
                  <ThemedText type="smallBold" style={styles.farmerName}>{farmerQuery.data.name}</ThemedText>
                  <ThemedText type="small" style={styles.farmerId}>
                    Farmer ID: {farmerQuery.data.farmerCode || farmerQuery.data.id}
                  </ThemedText>
                </View>
              ) : null}
              {recordsQuery.data?.length ? (
                <View style={styles.recordsList}>
                  {recordsQuery.data.map((record) => {
                    const noWaitingPeriod = record.waitingDaysRemaining === 0;
                    const waitingLabel = noWaitingPeriod
                      ? 'No waiting period'
                      : record.waitingDaysRemaining === null
                        ? record.waitingPeriodLabel
                        : `${record.waitingDaysRemaining} days (PHI)`;
                    const waitingIsAmber = !noWaitingPeriod;
                    return (
                      <View key={record.id} style={styles.recordCard}>
                        <View style={[styles.recordIcon, waitingIsAmber && styles.recordIconAmber]}>
                          <MaterialCommunityIcons
                            name={record.chemicalType === 'Fertilizer' ? 'leaf' : 'flask-outline'}
                            size={17}
                            color={waitingIsAmber ? '#D98718' : '#16835B'}
                          />
                        </View>
                        <View style={styles.recordCopy}>
                          <ThemedText type="smallBold" style={styles.chemicalName}>
                            {record.chemicalName}
                          </ThemedText>
                          <ThemedText type="small" style={styles.metadata}>
                            {record.chemicalType} · {formatDate(record.applicationDate)}
                          </ThemedText>
                          <View style={styles.waitingRow}>
                            <MaterialCommunityIcons
                              name={waitingIsAmber ? 'clock-outline' : 'check-circle-outline'}
                              size={12}
                              color={waitingIsAmber ? '#D98718' : '#15945F'}
                            />
                            <ThemedText
                              type="small"
                              style={[styles.waitingText, waitingIsAmber && styles.waitingTextAmber]}>
                              {waitingLabel}
                            </ThemedText>
                          </View>
                        </View>
                        <View style={styles.quantityBadge}>
                          <ThemedText type="smallBold" style={styles.quantityText}>
                            {record.quantity} {record.unit}
                          </ThemedText>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.state}>
                  <MaterialCommunityIcons name="file-document-outline" size={28} color="#8BA39A" />
                  <ThemedText type="small" style={styles.emptyText}>No agrochemical records found.</ThemedText>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.42)',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    minHeight: 57,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EDF0',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  backButton: {
    width: 30,
    height: 36,
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  headerTitle: {
    color: '#183A2D',
    fontSize: 13,
    lineHeight: 17,
  },
  headerSubtitle: {
    color: '#6A8978',
    fontSize: 8,
    lineHeight: 12,
  },
  content: {
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 18,
  },
  farmerCard: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    backgroundColor: '#F2FBF6',
    borderWidth: 1,
    borderColor: '#E0F1E7',
  },
  farmerName: {
    color: '#293A4B',
    fontSize: 10,
  },
  farmerId: {
    color: '#6E7F90',
    fontSize: 8,
    marginTop: 2,
  },
  recordsList: {
    gap: 6,
  },
  recordCard: {
    minHeight: 58,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8EEF0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 7,
  },
  recordIcon: {
    width: 29,
    height: 29,
    borderRadius: 8,
    backgroundColor: '#E6F7EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordIconAmber: {
    backgroundColor: '#FFF4DF',
  },
  recordCopy: {
    flex: 1,
    gap: 2,
  },
  chemicalName: {
    color: '#334455',
    fontSize: 9,
  },
  metadata: {
    color: '#708191',
    fontSize: 8,
  },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waitingText: {
    color: '#16845A',
    fontSize: 8,
  },
  waitingTextAmber: {
    color: '#D98718',
  },
  quantityBadge: {
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E7ECEF',
    backgroundColor: '#FAFBFC',
    paddingHorizontal: 5,
    paddingVertical: 4,
  },
  quantityText: {
    color: '#46596A',
    fontSize: 7,
  },
  state: {
    minHeight: 130,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  errorText: {
    color: '#B42318',
    fontSize: 9,
    textAlign: 'center',
  },
  emptyText: {
    color: '#718578',
    fontSize: 9,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 27,
    borderRadius: 6,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
});
