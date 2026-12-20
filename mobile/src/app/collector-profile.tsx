import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { CollectorDashboardShell } from '@/app/collector-dashboard-shell';
import { getCurrentUser, getStoredUser, logout, type AuthUser } from '@/services/auth-api';

export default function CollectorProfileScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const storedUser = await getStoredUser();
        if (isMounted && storedUser) setUser(storedUser);
      } catch (error) {
        if (isMounted) {
          setProfileError(error instanceof Error ? error.message : 'Unable to read your saved profile.');
        }
      }

      try {
        const currentUser = await getCurrentUser();
        if (isMounted) {
          setUser(currentUser);
          setProfileError('');
        }
      } catch (error) {
        if (isMounted) {
          setProfileError(error instanceof Error ? error.message : 'Unable to refresh your profile.');
        }
      }
    }

    void loadProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  const collectorId = user?.collectorId ?? user?.employeeId;
  const assignedFactory = user?.assignedFactory ?? user?.factory;

  async function signOut() {
    await logout();
    router.replace('/login');
  }

  return (
    <CollectorDashboardShell activeTab="Profile">
      <View style={styles.topBar}>
        <Pressable
          accessibilityLabel="Go back to collector home"
          accessibilityRole="button"
          onPress={() => router.replace('/collector-home')}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="arrow-left" size={27} color="#237A3A" />
        </Pressable>
        <View style={styles.brand}>
          <Image
            source={require('@/assets/images/icon.png')}
            resizeMode="contain"
            style={styles.brandLogo}
          />
          <ThemedText type="smallBold" style={styles.brandText}>PureTeaAgro</ThemedText>
        </View>
        <View style={styles.topSpacer} />
      </View>

      <View style={styles.heading}>
        <MaterialCommunityIcons name="account-outline" size={24} color="#237A3A" />
        <ThemedText type="smallBold" style={styles.title}>Profile</ThemedText>
      </View>

      <View style={styles.hero}>
        <View style={styles.avatar}>
          <MaterialCommunityIcons name="account-hard-hat" size={66} color="#26743A" />
        </View>
        <ThemedText type="smallBold" style={styles.name}>
          {user?.fullName ?? 'Loading profile...'}
        </ThemedText>
        <ThemedText type="small" style={styles.role}>Collector</ThemedText>
        <View style={styles.idPill}>
          <MaterialCommunityIcons name="badge-account-outline" size={17} color="#37834A" />
          <ThemedText type="smallBold" style={styles.idText}>{collectorId ?? '—'}</ThemedText>
        </View>
      </View>

      {profileError ? (
        <ThemedText accessibilityRole="alert" type="small" style={styles.error}>
          {profileError}
        </ThemedText>
      ) : null}

      <View style={styles.detailsCard}>
        <DetailRow
          icon="account-outline"
          label="Collector Name"
          value={user?.fullName ?? 'Loading...'}
        />
        <DetailRow
          icon="badge-account-outline"
          label="Collector ID"
          value={collectorId || 'Not provided'}
        />
        <DetailRow
          icon="factory"
          label="Assigned Factory"
          value={assignedFactory || 'Not assigned'}
        />
        <DetailRow
          icon="phone-outline"
          label="Contact Details"
          value={user?.mobile || 'Phone not provided'}
          secondary={user?.email}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={signOut}
        style={({ pressed }) => [styles.logoutCard, pressed && styles.pressed]}>
        <View style={styles.logoutIcon}>
          <MaterialCommunityIcons name="logout" size={24} color="#DF3D31" />
        </View>
        <View style={styles.logoutText}>
          <ThemedText type="smallBold" style={styles.logoutTitle}>Logout</ThemedText>
          <ThemedText type="small" style={styles.logoutSubtitle}>Sign out from your account</ThemedText>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={23} color="#79A18B" />
      </Pressable>
    </CollectorDashboardShell>
  );
}

function DetailRow({
  icon,
  label,
  value,
  secondary,
}: {
  icon: 'account-outline' | 'badge-account-outline' | 'factory' | 'phone-outline';
  label: string;
  value: string;
  secondary?: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}>
        <MaterialCommunityIcons name={icon} size={23} color="#168B3E" />
      </View>
      <View style={styles.detailText}>
        <ThemedText type="small" style={styles.detailLabel}>{label}</ThemedText>
        <ThemedText type="smallBold" style={styles.detailValue}>{value}</ThemedText>
        {secondary ? <ThemedText type="small" style={styles.detailSecondary}>{secondary}</ThemedText> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.88 },
  topBar: {
    minHeight: 66,
    marginHorizontal: -16,
    marginTop: -4,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EAF8EC',
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    width: 34,
    height: 34,
    marginRight: 5,
  },
  brandText: {
    color: '#237A3A',
    fontSize: 15,
    lineHeight: 20,
  },
  topSpacer: { width: 42, height: 42 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 13,
    marginBottom: 11,
  },
  title: {
    color: '#174A2A',
    fontSize: 22,
    lineHeight: 28,
  },
  hero: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDEDE1',
    backgroundColor: 'rgba(255,255,255,0.97)',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    marginBottom: 12,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#DFF5E3',
    borderWidth: 5,
    borderColor: '#F1FAF2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  name: {
    color: '#194B31',
    fontSize: 21,
    lineHeight: 27,
    textAlign: 'center',
  },
  role: {
    color: '#738478',
    fontSize: 14,
    lineHeight: 20,
  },
  idPill: {
    minHeight: 31,
    borderRadius: 16,
    backgroundColor: '#E7F5E4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    marginTop: 8,
  },
  idText: {
    color: '#347B46',
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: '#A12A2A',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  detailsCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDEDE1',
    backgroundColor: 'rgba(255,255,255,0.97)',
    paddingHorizontal: 13,
    marginBottom: 12,
  },
  detailRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
    paddingVertical: 8,
  },
  detailIcon: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#E4F6E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailText: {
    flex: 1,
    minWidth: 0,
  },
  detailLabel: {
    color: '#738478',
    fontSize: 12,
    lineHeight: 16,
  },
  detailValue: {
    color: '#294B35',
    fontSize: 15,
    lineHeight: 20,
  },
  detailSecondary: {
    color: '#4E6D5A',
    fontSize: 13,
    lineHeight: 18,
  },
  logoutCard: {
    minHeight: 72,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDEDE1',
    backgroundColor: 'rgba(255,255,255,0.97)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
  },
  logoutIcon: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#FFE6E3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  logoutText: {
    flex: 1,
  },
  logoutTitle: {
    color: '#D9453A',
    fontSize: 16,
    lineHeight: 21,
  },
  logoutSubtitle: {
    color: '#738478',
    fontSize: 12,
    lineHeight: 17,
  },
});
