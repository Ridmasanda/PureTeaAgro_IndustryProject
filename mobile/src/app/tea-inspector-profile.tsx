import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { ThemedText } from '@/components/themed-text';
import {
  useChangePassword,
  useCreateSupportTicket,
  useFaqs,
  useMe,
  useNotificationSettings,
  useUpdateMe,
  useUpdateNotificationSettings,
} from '@/hooks/useTeaInspector';
import { logout } from '@/services/auth-api';
import type { NotificationSettings } from '@/services/teaInspector';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type DashboardTab = 'Home' | 'Farmers' | 'Visits' | 'Alerts' | 'Profile';
type ProfileAction = 'Edit Profile' | 'Notification Settings' | 'Change Password' | 'Help & Support' | 'Logout';

const tabs: { label: DashboardTab; icon: IconName }[] = [
  { label: 'Home', icon: 'home' },
  { label: 'Farmers', icon: 'account-group-outline' },
  { label: 'Visits', icon: 'calendar-month-outline' },
  { label: 'Alerts', icon: 'bell-outline' },
  { label: 'Profile', icon: 'account-outline' },
];

const profileActions: { label: ProfileAction; icon: IconName }[] = [
  { label: 'Edit Profile', icon: 'account-outline' },
  { label: 'Notification Settings', icon: 'bell-outline' },
  { label: 'Change Password', icon: 'lock-reset' },
  { label: 'Help & Support', icon: 'lifebuoy' },
];

export default function TeaInspectorProfileScreen() {
  const { fullName, inspectorId, district, mobile, organization } = useLocalSearchParams<{
    fullName?: string;
    inspectorId?: string;
    district?: string;
    mobile?: string;
    organization?: string;
  }>();
  const [activeAction, setActiveAction] = useState<ProfileAction | null>(null);
  const queryClient = useQueryClient();
  const meQuery = useMe();
  const settingsQuery = useNotificationSettings();
  const faqsQuery = useFaqs();
  const updateMeMutation = useUpdateMe();
  const changePasswordMutation = useChangePassword();
  const updateSettingsMutation = useUpdateNotificationSettings();
  const createTicketMutation = useCreateSupportTicket();
  const profile = meQuery.data;
  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const navigateToTab = (tab: Exclude<DashboardTab, 'Profile'>) => {
    if (tab === 'Farmers') {
      router.replace({
        pathname: './tea-inspector-farmers',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    if (tab === 'Visits') {
      router.replace({
        pathname: './tea-inspector-visits',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    if (tab === 'Alerts') {
      router.replace({
        pathname: './tea-inspector-alerts',
        params: { fullName, inspectorId, district, mobile, organization },
      });
      return;
    }
    router.replace({
      pathname: './tea-inspector-dashboard',
      params: { tab, fullName, inspectorId, district, mobile, organization },
    });
  };

  const handleAction = (action: ProfileAction) => {
    if (action === 'Logout') {
      Alert.alert('Log out?', 'Are you sure you want to log out of your account?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await logout();
                queryClient.clear();
                router.replace('/login');
              } catch (error) {
                Alert.alert('Logout failed', error instanceof Error ? error.message : 'Could not clear the saved login.');
              }
            })();
          },
        },
      ]);
      return;
    }
    setFormError('');
    setProfileSuccess('');
    if (action === 'Edit Profile' && profile) {
      setFullNameInput(profile.fullName);
      setPhoneInput(profile.phone ?? '');
      setEmailInput(profile.email);
    }
    setActiveAction(action);
  };

  const saveProfile = async () => {
    const fullName = fullNameInput.trim();
    const phone = phoneInput.trim();
    const email = emailInput.trim().toLowerCase();
    if (!fullName || fullName.length > 150) {
      setFormError('Enter a name between 1 and 150 characters.');
      return;
    }
    if (phone && !/^07\d{8}$/.test(phone)) {
      setFormError('Enter a Sri Lankan mobile number in the format 07XXXXXXXX.');
      return;
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Enter a valid email address.');
      return;
    }
    setFormError('');
    try {
      await updateMeMutation.mutateAsync({ fullName, email, ...(phone ? { phone } : {}) });
      setActiveAction(null);
      setProfileSuccess('Profile updated successfully.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not update your profile.');
    }
  };

  const savePassword = async () => {
    if (!currentPassword) return setFormError('Enter your current password.');
    if (newPassword.length < 8) return setFormError('Your new password must be at least 8 characters.');
    if (newPassword === currentPassword) return setFormError('Your new password must be different from your current password.');
    if (newPassword !== confirmPassword) return setFormError('The new password and confirmation do not match.');
    setFormError('');
    try {
      await changePasswordMutation.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setActiveAction(null);
      setProfileSuccess('Password changed successfully.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not change your password.');
    }
  };

  const saveSupportTicket = async () => {
    const subject = ticketSubject.trim();
    const message = ticketMessage.trim();
    if (subject.length < 3 || subject.length > 120) return setFormError('Subject must be between 3 and 120 characters.');
    if (message.length < 10 || message.length > 2000) return setFormError('Message must be between 10 and 2000 characters.');
    setFormError('');
    try {
      await createTicketMutation.mutateAsync({ subject, message });
      setTicketSubject('');
      setTicketMessage('');
      setActiveAction(null);
      setProfileSuccess('Your support request was sent.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not send your support request.');
    }
  };

  const updateSetting = (key: keyof NotificationSettings, value: boolean) => {
    const settings = settingsQuery.data;
    if (!settings) return;
    setFormError('');
    updateSettingsMutation.mutate(
      { ...settings, [key]: value },
      { onError: (error) => setFormError(error.message) },
    );
  };

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.background}>
      <View pointerEvents="none" style={styles.backgroundWash} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={styles.backButton}>
            <MaterialCommunityIcons name="chevron-left" size={22} color="#374B5B" />
          </Pressable>
          <View style={styles.brand}>
            <MaterialCommunityIcons name="sprout" size={18} color="#058A54" />
            <ThemedText type="smallBold" style={styles.brandText}>
              pureTea<ThemedText type="smallBold" style={styles.brandTextGreen}>Agro</ThemedText>
            </ThemedText>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ThemedText type="smallBold" style={styles.pageTitle}>Tea Inspector Profile</ThemedText>

          {meQuery.isLoading ? (
            <View style={styles.profileState}><ActivityIndicator size="small" color="#087B56" /></View>
          ) : meQuery.isError ? (
            <View style={styles.profileState}>
              <ThemedText type="small" style={styles.errorText}>
                {meQuery.error instanceof Error ? meQuery.error.message : 'Could not load your profile.'}
              </ThemedText>
              <Pressable accessibilityRole="button" onPress={() => { void meQuery.refetch(); }} style={styles.retryButton}>
                <ThemedText type="smallBold" style={styles.retryButtonText}>Retry</ThemedText>
              </Pressable>
            </View>
          ) : profile ? (
            <View style={styles.profileCard}>
              <View style={styles.avatarWrap}>
                <View style={styles.avatar}>
                  <MaterialCommunityIcons name="account-tie" size={34} color="#087B45" />
                </View>
                <View style={styles.onlineIndicator} />
              </View>
              <View style={styles.profileInfo}>
                <ThemedText type="smallBold" style={styles.profileName}>{profile.fullName}</ThemedText>
                <ThemedText type="smallBold" style={styles.employeeId}>Employee ID: {profile.employeeId || 'Not assigned'}</ThemedText>
                <ProfileDetail icon="phone-outline" value={profile.phone || 'Phone not set'} />
                <ProfileDetail icon="map-marker-outline" value={profile.district || 'District not set'} />
                <ProfileDetail icon="office-building-outline" value={profile.organization || 'Organization not set'} />
                <ProfileDetail icon="briefcase-outline" value={profile.designation || 'Designation not set'} />
                <View style={styles.roleBadge}>
                  <MaterialCommunityIcons name="flag-variant-outline" size={10} color="#13834F" />
                  <ThemedText type="smallBold" style={styles.roleBadgeText}>Tea Inspector</ThemedText>
                </View>
              </View>
            </View>
          ) : null}
          {profileSuccess ? <ThemedText type="small" style={styles.successText}>{profileSuccess}</ThemedText> : null}

          <View style={styles.settingsCard}>
            {profileActions.map((action, index) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={action.label}
                key={action.label}
                onPress={() => handleAction(action.label)}
                style={({ pressed }) => [
                  styles.settingRow,
                  index < profileActions.length - 1 && styles.settingDivider,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.settingIcon}>
                  <MaterialCommunityIcons name={action.icon} size={14} color="#128354" />
                </View>
                <ThemedText type="smallBold" style={styles.settingTitle}>{action.label}</ThemedText>
                <MaterialCommunityIcons name="chevron-right" size={16} color="#91A0AE" />
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Logout"
            onPress={() => handleAction('Logout')}
            style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="logout" size={14} color="#E6474F" />
            <ThemedText type="smallBold" style={styles.logoutText}>Logout</ThemedText>
          </Pressable>
        </ScrollView>

        <View style={styles.bottomBar}>
          {tabs.map(({ label, icon }) => {
            const selected = label === 'Profile';
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={label}
                key={label}
                onPress={() => {
                  if (!selected) navigateToTab(label);
                }}
                style={styles.tabButton}>
                <MaterialCommunityIcons name={icon} size={17} color={selected ? '#087B56' : '#92A1B1'} />
                <ThemedText type="small" style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
                  {label}
                </ThemedText>
                {selected ? <View style={styles.activeTabIndicator} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.homeIndicator} />

        <Modal
          transparent
          visible={activeAction !== null}
          animationType="fade"
          onRequestClose={() => setActiveAction(null)}>
          <View style={styles.modalBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              onPress={() => setActiveAction(null)}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.modalCard}>
              <View style={styles.modalHeading}>
                <View style={styles.modalIcon}>
                  <MaterialCommunityIcons
                    name={activeAction === 'Notification Settings' ? 'bell-check-outline' : 'information-outline'}
                    size={20}
                    color="#087B56"
                  />
                </View>
                <ThemedText type="smallBold" style={styles.modalTitle}>{activeAction}</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setActiveAction(null)} style={styles.modalClose}>
                  <MaterialCommunityIcons name="close" size={18} color="#697B70" />
                </Pressable>
              </View>
              {activeAction === 'Edit Profile' ? (
                <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
                  <FormInput label="Full name" value={fullNameInput} onChangeText={setFullNameInput} />
                  <FormInput label="Phone (07XXXXXXXX)" value={phoneInput} onChangeText={setPhoneInput} keyboardType="phone-pad" />
                  <FormInput label="Email" value={emailInput} onChangeText={setEmailInput} keyboardType="email-address" autoCapitalize="none" />
                  <FormError message={formError} />
                  <ModalButton label={updateMeMutation.isPending ? 'Saving...' : 'Save Profile'} disabled={updateMeMutation.isPending} onPress={() => { void saveProfile(); }} />
                </ScrollView>
              ) : null}
              {activeAction === 'Notification Settings' ? (
                <ScrollView style={styles.modalBody}>
                  {settingsQuery.isLoading ? <ActivityIndicator size="small" color="#087B56" /> : null}
                  {settingsQuery.isError ? (
                    <>
                      <FormError message={settingsQuery.error instanceof Error ? settingsQuery.error.message : 'Could not load notification settings.'} />
                      <ModalButton label="Retry" onPress={() => { void settingsQuery.refetch(); }} />
                    </>
                  ) : settingsQuery.data ? (
                    <>
                      <SettingToggle label="Push notifications" value={settingsQuery.data.push_enabled} disabled={updateSettingsMutation.isPending} onChange={(value) => updateSetting('push_enabled', value)} />
                      <SettingToggle label="Email notifications" value={settingsQuery.data.email_enabled} disabled={updateSettingsMutation.isPending} onChange={(value) => updateSetting('email_enabled', value)} />
                      <SettingToggle label="Visit reminders" value={settingsQuery.data.visit_reminders} disabled={updateSettingsMutation.isPending} onChange={(value) => updateSetting('visit_reminders', value)} />
                      <SettingToggle label="Agricultural advisories" value={settingsQuery.data.advisory_alerts} disabled={updateSettingsMutation.isPending} onChange={(value) => updateSetting('advisory_alerts', value)} />
                    </>
                  ) : null}
                  {updateSettingsMutation.isPending ? <ActivityIndicator size="small" color="#087B56" /> : null}
                  <FormError message={formError} />
                </ScrollView>
              ) : null}
              {activeAction === 'Change Password' ? (
                <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
                  <FormInput label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
                  <FormInput label="New password (at least 8 characters)" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
                  <FormInput label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
                  <FormError message={formError} />
                  <ModalButton label={changePasswordMutation.isPending ? 'Updating...' : 'Change Password'} disabled={changePasswordMutation.isPending} onPress={() => { void savePassword(); }} />
                </ScrollView>
              ) : null}
              {activeAction === 'Help & Support' ? (
                <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
                  <ThemedText type="smallBold" style={styles.faqHeading}>Frequently asked questions</ThemedText>
                  {faqsQuery.isLoading ? <ActivityIndicator size="small" color="#087B56" /> : null}
                  {faqsQuery.isError ? (
                    <>
                      <FormError message={faqsQuery.error instanceof Error ? faqsQuery.error.message : 'Could not load FAQs.'} />
                      <ModalButton label="Retry FAQs" onPress={() => { void faqsQuery.refetch(); }} />
                    </>
                  ) : faqsQuery.data?.map((faq, index) => (
                    <View key={`${faq.question}-${index}`} style={styles.faqItem}>
                      <ThemedText type="smallBold" style={styles.faqQuestion}>{faq.question}</ThemedText>
                      <ThemedText type="small" style={styles.faqAnswer}>{faq.answer}</ThemedText>
                    </View>
                  ))}
                  <ThemedText type="smallBold" style={styles.faqHeading}>Contact support</ThemedText>
                  <FormInput label="Subject" value={ticketSubject} onChangeText={setTicketSubject} maxLength={120} />
                  <FormInput label="Message (10-2000 characters)" value={ticketMessage} onChangeText={setTicketMessage} multiline maxLength={2000} />
                  <FormError message={formError} />
                  <ModalButton label={createTicketMutation.isPending ? 'Sending...' : 'Send Support Request'} disabled={createTicketMutation.isPending} onPress={() => { void saveSupportTicket(); }} />
                </ScrollView>
              ) : null}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
}

function ProfileDetail({ icon, value }: { icon: IconName; value: string }) {
  return (
    <View style={styles.profileDetail}>
      <MaterialCommunityIcons name={icon} size={10} color="#188558" />
      <ThemedText type="small" style={styles.profileMeta}>{value}</ThemedText>
    </View>
  );
}

function FormInput({
  label,
  multiline = false,
  ...inputProps
}: {
  label: string;
  multiline?: boolean;
} & Pick<ComponentProps<typeof TextInput>,
  'value' | 'onChangeText' | 'keyboardType' | 'autoCapitalize' | 'secureTextEntry' | 'maxLength'>) {
  return (
    <View style={styles.formField}>
      <ThemedText type="smallBold" style={styles.formLabel}>{label}</ThemedText>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        multiline={multiline}
        placeholder={label}
        placeholderTextColor="#8A9991"
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.formInput, multiline && styles.formInputMultiline]}
      />
    </View>
  );
}

function FormError({ message }: { message: string }) {
  return message ? <ThemedText type="small" style={styles.formError}>{message}</ThemedText> : null;
}

function ModalButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.modalButton, disabled && styles.disabledButton]}>
      <ThemedText type="smallBold" style={styles.modalButtonText}>{label}</ThemedText>
    </Pressable>
  );
}

function SettingToggle({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <ThemedText type="smallBold" style={styles.toggleLabel}>{label}</ThemedText>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: '#D6E0D9', true: '#8DD8AE' }}
        thumbColor={value ? '#087B56' : '#F7FAF8'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#EFF5EB',
  },
  backgroundWash: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,255,255,0.42)',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    height: 49,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 30,
    height: 34,
    justifyContent: 'center',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    gap: 3,
  },
  brandText: {
    color: '#172632',
    fontSize: 12,
    lineHeight: 16,
  },
  brandTextGreen: {
    color: '#098E55',
  },
  headerSpacer: {
    width: 30,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 13,
    paddingTop: 6,
    paddingBottom: 12,
  },
  pageTitle: {
    color: '#07583E',
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 11,
  },
  profileCard: {
    minHeight: 133,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.97)',
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    shadowColor: '#233B2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  profileState: {
    minHeight: 125,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
  },
  errorText: {
    color: '#B5473F',
    textAlign: 'center',
    fontSize: 8,
  },
  retryButton: {
    minHeight: 26,
    borderRadius: 7,
    backgroundColor: '#087B56',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  successText: {
    color: '#168454',
    fontSize: 8,
    marginTop: 6,
  },
  avatarWrap: {
    width: 54,
    height: 54,
    marginTop: 1,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: '#7DD5B0',
    backgroundColor: '#DDF8EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineIndicator: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#08BA7E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfo: {
    flex: 1,
    gap: 1,
  },
  profileName: {
    color: '#202E3E',
    fontSize: 11,
    lineHeight: 15,
  },
  employeeId: {
    color: '#087848',
    fontSize: 8,
    lineHeight: 11,
    marginBottom: 2,
  },
  profileDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  profileMeta: {
    color: '#657589',
    fontSize: 7,
    lineHeight: 10,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    minHeight: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#B9EFD2',
    backgroundColor: '#DFF9EB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 3,
    marginTop: 7,
  },
  roleBadgeText: {
    color: '#087A4C',
    fontSize: 7,
    lineHeight: 10,
  },
  settingsCard: {
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.97)',
    marginTop: 12,
    paddingHorizontal: 10,
    overflow: 'hidden',
    shadowColor: '#233B2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 5,
    elevation: 2,
  },
  settingRow: {
    minHeight: 41,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  settingDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1EF',
  },
  settingIcon: {
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: '#E5F8ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingTitle: {
    flex: 1,
    color: '#293646',
    fontSize: 9,
    lineHeight: 13,
  },
  logoutButton: {
    minHeight: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(255,245,243,0.96)',
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  logoutText: {
    color: '#E6474F',
    fontSize: 9,
  },
  bottomBar: {
    minHeight: 54,
    paddingHorizontal: 7,
    paddingTop: 3,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226,234,231,0.92)',
    backgroundColor: 'rgba(255,255,255,0.97)',
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tabButton: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 0,
    position: 'relative',
  },
  tabLabel: {
    color: '#92A1B1',
    fontSize: 7,
    lineHeight: 10,
  },
  tabLabelSelected: {
    color: '#087B56',
    fontWeight: '700',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -3,
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#087B56',
  },
  homeIndicator: {
    alignSelf: 'center',
    width: 92,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#9BA4AE',
    marginTop: 4,
    marginBottom: 5,
  },
  pressed: {
    opacity: 0.82,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(19,35,28,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  modalCard: {
    width: '100%',
    maxHeight: '86%',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
  },
  modalHeading: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  modalIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E5F8ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    flex: 1,
    color: '#26394D',
    fontSize: 12,
  },
  modalClose: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flexGrow: 0,
  },
  formField: {
    marginBottom: 9,
    gap: 4,
  },
  formLabel: {
    color: '#536A5D',
    fontSize: 8,
  },
  formInput: {
    minHeight: 36,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DCE8DF',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    color: '#344A3F',
    fontSize: 10,
  },
  formInputMultiline: {
    minHeight: 88,
    paddingTop: 8,
  },
  formError: {
    color: '#B5473F',
    fontSize: 8,
    marginVertical: 4,
  },
  disabledButton: {
    opacity: 0.55,
  },
  toggleRow: {
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1EF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  toggleLabel: {
    flex: 1,
    color: '#33483D',
    fontSize: 9,
  },
  faqHeading: {
    color: '#2D4839',
    fontSize: 9,
    marginTop: 7,
    marginBottom: 5,
  },
  faqItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1EF',
    paddingVertical: 7,
    gap: 3,
  },
  faqQuestion: {
    color: '#344A3F',
    fontSize: 8,
  },
  faqAnswer: {
    color: '#6D7D8E',
    fontSize: 8,
    lineHeight: 12,
  },
  modalMessage: {
    color: '#6D7D8E',
    fontSize: 9,
    lineHeight: 14,
    textAlign: 'center',
  },
  modalButton: {
    minHeight: 30,
    minWidth: 100,
    borderRadius: 7,
    backgroundColor: '#087B56',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
  },
});
