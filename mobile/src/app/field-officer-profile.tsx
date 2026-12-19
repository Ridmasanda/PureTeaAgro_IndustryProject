import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  getFieldOfficerProfile,
  updateFieldOfficerProfile,
  type FieldOfficerProfile,
  type FieldOfficerProfileUpdate,
} from '@/services/auth-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type ProfileField = {
  key: keyof FieldOfficerProfileUpdate;
  label: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
};

const profileFields: ProfileField[] = [
  { key: 'fullName', label: 'Full name', autoCapitalize: 'words' },
  { key: 'nic', label: 'NIC number', autoCapitalize: 'characters' },
  { key: 'mobile', label: 'Mobile number', keyboardType: 'phone-pad' },
  { key: 'email', label: 'Email address', keyboardType: 'email-address', autoCapitalize: 'none' },
  { key: 'address', label: 'Address' },
  { key: 'employeeId', label: 'Employee / Staff ID', autoCapitalize: 'characters' },
  { key: 'organization', label: 'Organization', autoCapitalize: 'words' },
  { key: 'district', label: 'Assigned district', autoCapitalize: 'words' },
  { key: 'designation', label: 'Designation', autoCapitalize: 'words' },
];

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
      <MaterialCommunityIcons name={icon} size={18} color={active ? '#087A4A' : '#A8B5BB'} />
      <ThemedText style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</ThemedText>
    </Pressable>
  );
}

function SettingRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.settingRow, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={19} color="#168C63" />
      <ThemedText style={styles.settingLabel}>{label}</ThemedText>
      {value && <ThemedText style={styles.settingValue}>{value}</ThemedText>}
      <MaterialCommunityIcons name="chevron-right" size={17} color="#9AAAB0" />
    </Pressable>
  );
}

export default function FieldOfficerProfileScreen() {
  const [language, setLanguage] = useState('English');
  const [theme, setTheme] = useState('Light');
  const [profile, setProfile] = useState<FieldOfficerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editValues, setEditValues] = useState<FieldOfficerProfileUpdate | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const fetchProfile = useCallback(() => getFieldOfficerProfile(), []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setProfile(await fetchProfile());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
    }
  }, [fetchProfile]);

  useEffect(() => {
    let active = true;
    void fetchProfile()
      .then((result) => {
        if (active) setProfile(result);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load your profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchProfile]);

  const openEditProfile = () => {
    if (!profile) return;
    setEditValues({
      fullName: profile.fullName,
      nic: profile.nic,
      mobile: profile.mobile,
      email: profile.email,
      address: profile.address,
      employeeId: profile.employeeId,
      organization: profile.organization,
      district: profile.district,
      designation: profile.designation,
    });
    setSaveError('');
    setEditing(true);
  };

  const saveProfile = async () => {
    if (!editValues) return;
    setSaving(true);
    setSaveError('');
    try {
      setProfile(await updateFieldOfficerProfile(editValues));
      setEditing(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to update your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView bounces={false} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={21} color="#176A4B" />
              </Pressable>
              <Image accessibilityLabel="PureTeaAgro" source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.logo} />
            </View>

            <ThemedText type="smallBold" style={styles.title}>Profile & Settings</ThemedText>

            <View style={styles.profileCard}>
              <View style={styles.avatar}>
                <MaterialCommunityIcons name="account-tie" size={29} color="#0B8C60" />
              </View>
              <View style={styles.profileCopy}>
                <ThemedText type="smallBold" style={styles.name}>
                  {profile?.fullName || (loading ? 'Loading profile...' : 'Profile unavailable')}
                </ThemedText>
                <ThemedText style={styles.role}>{profile?.designation || 'Field Officer'}</ThemedText>
                <ThemedText style={styles.officerId}>{profile?.employeeId || '—'}</ThemedText>
                <ThemedText style={styles.organization}>
                  <MaterialCommunityIcons name="map-marker" size={10} color="#0B9B65" />{' '}
                  {profile ? `${profile.organization} - ${profile.district}` : '—'}
                </ThemedText>
              </View>
            </View>

            {loading && (
              <ActivityIndicator
                accessibilityLabel="Loading field officer profile"
                color="#087A4A"
                style={styles.loading}
              />
            )}
            {loadError ? (
              <View style={styles.loadError}>
                <ThemedText accessibilityRole="alert" style={styles.errorText}>{loadError}</ThemedText>
                <Pressable accessibilityRole="button" onPress={() => void loadProfile()}>
                  <ThemedText style={styles.retryText}>Retry</ThemedText>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.settingsCard}>
              <SettingRow icon="account-outline" label="Edit Profile" onPress={openEditProfile} />
              <SettingRow icon="lock-outline" label="Change Password" />
              <SettingRow icon="bell-outline" label="Notification Settings" />
              <SettingRow icon="web" label="Language" value={language} onPress={() => setLanguage(language === 'English' ? 'Sinhala' : 'English')} />
              <SettingRow icon="white-balance-sunny" label="Theme" value={theme} onPress={() => setTheme(theme === 'Light' ? 'Dark' : 'Light')} />
            </View>

            <Pressable
              accessibilityLabel="Logout"
              accessibilityRole="button"
              onPress={() => router.replace('/login')}
              style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="logout" size={16} color="#E54B58" />
              <ThemedText type="smallBold" style={styles.logoutText}>Logout</ThemedText>
            </Pressable>
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
            <BottomTab icon="account-outline" label="Profile" active />
          </View>
        </View>
      </SafeAreaView>

      <Modal
        animationType="slide"
        onRequestClose={() => setEditing(false)}
        transparent
        visible={editing && editValues !== null}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <ThemedText type="smallBold" style={styles.modalTitle}>Edit Profile</ThemedText>
              <Pressable
                accessibilityLabel="Close profile editor"
                accessibilityRole="button"
                disabled={saving}
                onPress={() => setEditing(false)}
                style={styles.modalClose}>
                <MaterialCommunityIcons name="close" size={21} color="#536372" />
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={styles.editFields}>
              {profileFields.map((field) => (
                <View key={field.key} style={styles.editField}>
                  <ThemedText style={styles.editLabel}>{field.label}</ThemedText>
                  <TextInput
                    accessibilityLabel={field.label}
                    autoCapitalize={field.autoCapitalize ?? 'sentences'}
                    autoCorrect={field.key !== 'email'}
                    keyboardType={field.keyboardType ?? 'default'}
                    onChangeText={(value) => setEditValues((current) =>
                      current ? { ...current, [field.key]: value } : current)}
                    placeholder={field.label}
                    placeholderTextColor="#8DA2B9"
                    style={styles.editInput}
                    value={editValues?.[field.key] ?? ''}
                  />
                </View>
              ))}
            </ScrollView>
            {saveError ? (
              <ThemedText accessibilityRole="alert" style={styles.errorText}>{saveError}</ThemedText>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => setEditing(false)}
                style={[styles.modalButton, styles.cancelButton]}>
                <ThemedText style={styles.cancelText}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void saveProfile()}
                style={[styles.modalButton, styles.saveButton, saving && styles.disabledButton]}>
                <ThemedText style={styles.saveText}>{saving ? 'Saving...' : 'Save changes'}</ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.35)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  content: { paddingBottom: 18 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(250,255,251,0.78)' },
  backButton: { position: 'absolute', left: 7, width: 40, height: 40, justifyContent: 'center' },
  logo: { width: 116, height: 30 },
  title: { color: '#174B2F', fontSize: 19, lineHeight: 25, marginHorizontal: 14, marginTop: 8, marginBottom: 12 },
  profileCard: { minHeight: 98, marginHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(235,250,241,0.88)', borderWidth: 1, borderColor: 'rgba(198,230,210,0.9)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  avatar: { width: 56, height: 56, borderRadius: 29, backgroundColor: '#D5F9E5', borderWidth: 1, borderColor: '#8AE3B7', alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  profileCopy: { flex: 1 },
  name: { color: '#243B42', fontSize: 16, lineHeight: 21 },
  role: { color: '#278B61', fontSize: 13, lineHeight: 18, marginTop: 1 },
  officerId: { color: '#0A8056', fontSize: 12, lineHeight: 16, fontWeight: '700' },
  organization: { color: '#526D62', fontSize: 11, lineHeight: 15, marginTop: 3 },
  loading: { marginTop: 10 },
  loadError: { marginHorizontal: 12, marginTop: 10, alignItems: 'center' },
  errorText: { color: '#A32620', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  retryText: { color: '#087A4A', fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 4 },
  settingsCard: { marginHorizontal: 12, marginTop: 12, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: 'rgba(222,235,226,0.9)', overflow: 'hidden' },
  settingRow: { minHeight: 51, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(231,239,234,0.95)' },
  settingLabel: { color: '#263D43', fontSize: 14, lineHeight: 19, marginLeft: 12, flex: 1 },
  settingValue: { color: '#526A60', fontSize: 12, lineHeight: 16, marginRight: 8 },
  logoutButton: { minHeight: 46, marginHorizontal: 12, marginTop: 12, borderRadius: 23, backgroundColor: 'rgba(255,239,241,0.92)', borderWidth: 1, borderColor: 'rgba(245,214,218,0.92)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15 },
  logoutText: { color: '#D94250', fontSize: 14, lineHeight: 19, marginLeft: 9 },
  bottomNavigation: { height: 59, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#667A70', fontSize: 10, lineHeight: 14 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,31,22,0.45)', justifyContent: 'center', padding: 18 },
  modalCard: { maxHeight: '90%', borderRadius: 14, backgroundColor: '#FFFFFF', padding: 16 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  modalTitle: { color: '#174B2F', fontSize: 18, lineHeight: 24 },
  modalClose: { padding: 4 },
  editFields: { flexGrow: 0 },
  editField: { marginBottom: 11 },
  editLabel: { color: '#405A4D', fontSize: 12, lineHeight: 17, marginBottom: 4 },
  editInput: { height: 44, borderRadius: 9, borderWidth: 1, borderColor: '#D6E0E8', paddingHorizontal: 11, color: '#26384D', fontSize: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 12 },
  modalButton: { minWidth: 94, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13 },
  cancelButton: { backgroundColor: '#F1F4F2' },
  cancelText: { color: '#536372', fontSize: 13, fontWeight: '700' },
  saveButton: { backgroundColor: '#087A4A' },
  saveText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  pressed: { opacity: 0.78 },
});
