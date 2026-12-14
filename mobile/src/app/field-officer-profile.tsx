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
      <MaterialCommunityIcons name={icon} size={16} color="#168C63" />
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

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setProfile(await getFieldOfficerProfile());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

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
  header: { height: 51, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(250,255,251,0.72)' },
  backButton: { position: 'absolute', left: 5, width: 30, height: 30, justifyContent: 'center' },
  logo: { width: 106, height: 25 },
  title: { color: '#174B2F', fontSize: 15, lineHeight: 20, marginHorizontal: 14, marginTop: 3, marginBottom: 10 },
  profileCard: { minHeight: 74, marginHorizontal: 14, borderRadius: 13, backgroundColor: 'rgba(235,250,241,0.94)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  avatar: { width: 43, height: 43, borderRadius: 23, backgroundColor: '#D5F9E5', borderWidth: 1, borderColor: '#8AE3B7', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  profileCopy: { flex: 1 },
  name: { color: '#243B42', fontSize: 10, lineHeight: 13 },
  role: { color: '#278B61', fontSize: 8, lineHeight: 11 },
  officerId: { color: '#0A9A60', fontSize: 8, lineHeight: 11, fontWeight: '700' },
  organization: { color: '#718582', fontSize: 7, lineHeight: 10, marginTop: 2 },
  loading: { marginTop: 7 },
  loadError: { marginHorizontal: 14, marginTop: 7, alignItems: 'center' },
  errorText: { color: '#B42318', fontSize: 9, lineHeight: 13, textAlign: 'center' },
  retryText: { color: '#087A4A', fontSize: 9, lineHeight: 13, fontWeight: '700', marginTop: 3 },
  settingsCard: { marginHorizontal: 14, marginTop: 10, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.96)', overflow: 'hidden' },
  settingRow: { minHeight: 35, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2F0' },
  settingLabel: { color: '#263D43', fontSize: 8, lineHeight: 11, marginLeft: 10, flex: 1 },
  settingValue: { color: '#7E8C93', fontSize: 8, lineHeight: 11, marginRight: 8 },
  logoutButton: { height: 34, marginHorizontal: 14, marginTop: 10, borderRadius: 17, backgroundColor: 'rgba(255,239,241,0.98)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 },
  logoutText: { color: '#E54B58', fontSize: 8, lineHeight: 11, marginLeft: 8 },
  bottomNavigation: { height: 55, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#A8B5BB', fontSize: 7, lineHeight: 10 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,31,22,0.45)', justifyContent: 'center', padding: 18 },
  modalCard: { maxHeight: '90%', borderRadius: 14, backgroundColor: '#FFFFFF', padding: 16 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  modalTitle: { color: '#174B2F', fontSize: 15 },
  modalClose: { padding: 4 },
  editFields: { flexGrow: 0 },
  editField: { marginBottom: 9 },
  editLabel: { color: '#536372', fontSize: 9, lineHeight: 13, marginBottom: 3 },
  editInput: { height: 38, borderRadius: 7, borderWidth: 1, borderColor: '#D6E0E8', paddingHorizontal: 10, color: '#26384D', fontSize: 11 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  modalButton: { minWidth: 82, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  cancelButton: { backgroundColor: '#F1F4F2' },
  cancelText: { color: '#536372', fontSize: 10, fontWeight: '700' },
  saveButton: { backgroundColor: '#087A4A' },
  saveText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  pressed: { opacity: 0.78 },
});
