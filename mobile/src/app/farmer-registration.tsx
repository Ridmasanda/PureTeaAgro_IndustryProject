import { ThemedText } from '@/components/themed-text';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentProps } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { register } from '@/services/auth-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type ProfilePhotoMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
type SelectedProfilePhoto = { uri: string; base64: string; mimeType: ProfilePhotoMimeType };
type Form = { fullName: string; nic: string; mobile: string; email: string; address: string; district: string; landName: string; landSize: string; location: string; password: string; confirmPassword: string };
const steps = ['Personal Information', 'Tea Land Information', 'Account Security'];
const initialForm: Form = { fullName: '', nic: '', mobile: '', email: '', address: '', district: '', landName: '', landSize: '', location: '', password: '', confirmPassword: '' };

export default function FarmerRegistrationScreen() {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState<Form>(initialForm);
  const [profilePhoto, setProfilePhoto] = useState<SelectedProfilePhoto | null>(null);
  const [unit, setUnit] = useState('Hectares');
  const [unitOpen, setUnitOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const update = (key: keyof Form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const chooseProfilePhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const mimeType = asset.mimeType ?? 'image/jpeg';
        const data = asset.base64;

        if (!data || !isProfilePhotoMimeType(mimeType)) {
          setError('Choose a JPEG, PNG, or WebP profile photo.');
          return;
        }

        if (Math.ceil(data.length * 3 / 4) > 3 * 1024 * 1024) {
          setError('Profile photos must be 3 MB or smaller.');
          return;
        }

        setProfilePhoto({ uri: asset.uri, base64: data, mimeType });
        setError('');
      }
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not select a profile photo.');
    }
  };
  const validate = () => {
    const required = step === 0 ? ['fullName', 'nic', 'mobile', 'email', 'address', 'district'] : step === 1 ? ['landName', 'landSize', 'location'] : [];
    if (required.some((key) => !form[key as keyof Form].trim())) { setError(step === 0 ? 'Please complete all personal information fields.' : 'Please add your tea land details and location.'); return false; }
    if (step === 2 && (!form.password || !form.confirmPassword || form.password !== form.confirmPassword || !agreed)) { setError(form.password !== form.confirmPassword ? 'Passwords do not match.' : 'Complete your password and accept the terms.'); return false; }
    setError(''); return true;
  };
  const next = async () => {
    if (!validate()) return;
    if (step < 2) {
      setStep((current) => current + 1);
      return;
    }
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: 'farmer',
        nic: form.nic.trim().toUpperCase(),
        mobile: form.mobile.trim(),
        address: form.address.trim(),
        district: form.district.trim(),
        profilePhoto: profilePhoto
          ? { data: profilePhoto.base64, mimeType: profilePhoto.mimeType }
          : undefined,
      });
      setDone(true);
    } catch (registrationError) {
      setError(registrationError instanceof Error ? registrationError.message : 'Registration failed.');
    }
  };
  if (done) return <Success nic={form.nic} />;
  return <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}><StatusBar style="dark" /><View style={styles.overlay} /><SafeAreaView style={styles.safeArea}><View style={styles.header}><Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => step ? setStep((current) => current - 1) : router.back()} style={styles.back}><MaterialCommunityIcons name="arrow-left" size={23} color="#173F25" /></Pressable><Image source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.logo} /><View style={styles.headerSpace} /></View><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><ThemedText type="subtitle" style={styles.title}>Farmer Registration</ThemedText><ThemedText type="small" style={styles.subtitle}>{step === 0 ? 'Create your PureTeaAgro farmer account' : 'Complete your farmer account details'}</ThemedText><Progress step={step} /><ThemedText type="smallBold" style={styles.sectionTitle}>{step + 1}. {steps[step]}</ThemedText>{step === 0 && <Personal form={form} update={update} photoUri={profilePhoto?.uri ?? null} onChoosePhoto={chooseProfilePhoto} />}{step === 1 && <Land form={form} update={update} unit={unit} setUnit={setUnit} unitOpen={unitOpen} setUnitOpen={setUnitOpen} />}{step === 2 && <Security form={form} update={update} agreed={agreed} setAgreed={setAgreed} showPassword={showPassword} setShowPassword={setShowPassword} showConfirm={showConfirm} setShowConfirm={setShowConfirm} />}{!!error && <ThemedText type="small" style={styles.error}>{error}</ThemedText>}<Pressable accessibilityRole="button" onPress={next} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}><ThemedText type="smallBold" style={styles.primaryText}>{step === 2 ? 'Create Farmer Account' : 'Next'}</ThemedText><MaterialCommunityIcons name={step === 2 ? 'check' : 'arrow-right'} size={21} color="#FFF" /></Pressable></ScrollView></SafeAreaView></ImageBackground>;
}
function Progress({ step }: { step: number }) { return <View style={styles.progress}>{steps.map((label, index) => <View key={label} style={styles.progressItem}><View style={[styles.dot, index <= step && styles.activeDot]}>{index < step ? <MaterialCommunityIcons name="check" size={14} color="#FFF" /> : <ThemedText style={[styles.dotNumber, index === step && styles.activeNumber]}>{index + 1}</ThemedText>}</View>{index < 2 && <View style={[styles.line, index < step && styles.activeLine]} />}</View>)}</View>; }
function isProfilePhotoMimeType(mimeType: string): mimeType is ProfilePhotoMimeType {
  return mimeType === 'image/jpeg' || mimeType === 'image/png' || mimeType === 'image/webp';
}
function Personal({ form, update, photoUri, onChoosePhoto }: { form: Form; update: (key: keyof Form, value: string) => void; photoUri: string | null; onChoosePhoto: () => void }) {
  return (
    <View>
      {field('Full Name', 'account-outline', 'fullName', form.fullName, update, 'Enter your full name')}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={photoUri ? 'Change profile photo' : 'Add profile photo'}
        onPress={onChoosePhoto}
        style={photoStyles.button}>
        <View style={photoStyles.preview}>
          {photoUri
            ? <Image source={{ uri: photoUri }} style={photoStyles.image} />
            : <MaterialCommunityIcons name="camera-plus-outline" size={28} color="#4D7D4F" />}
        </View>
        <View style={photoStyles.copy}>
          <ThemedText type="smallBold" style={photoStyles.title}>Profile Photo (optional)</ThemedText>
          <ThemedText type="small" style={photoStyles.hint}>{photoUri ? 'Tap to change your photo' : 'Add a clear photo of yourself'}</ThemedText>
        </View>
        <MaterialCommunityIcons name={photoUri ? 'check-circle' : 'chevron-right'} size={22} color="#16813C" />
      </Pressable>
      {field('NIC Number', 'card-account-details-outline', 'nic', form.nic, update, 'Enter your NIC number')}
      {field('Mobile Number', 'cellphone', 'mobile', form.mobile, update, 'Enter your mobile number', 'phone-pad')}
      {field('Email Address', 'email-outline', 'email', form.email, update, 'Enter your email address', 'email-address')}
      {field('Address', 'map-marker-outline', 'address', form.address, update, 'Enter your address')}
      {field('District', 'map-marker-outline', 'district', form.district, update, 'Select your district')}
    </View>
  );
}
function Land({ form, update, unit, setUnit, unitOpen, setUnitOpen }: { form: Form; update: (key: keyof Form, value: string) => void; unit: string; setUnit: (value: string) => void; unitOpen: boolean; setUnitOpen: (value: boolean) => void }) { return <View>{field('Initial Tea Land Name', 'home-city-outline', 'landName', form.landName, update, 'Enter tea land name')}{field('Tea Land Size', 'ruler-square', 'landSize', form.landSize, update, 'Enter land size', 'decimal-pad')}<ThemedText type="small" style={styles.fieldLabel}>Unit</ThemedText><Pressable onPress={() => setUnitOpen(!unitOpen)} style={styles.inputWrap}><ThemedText type="small" style={styles.value}>{unit}</ThemedText><MaterialCommunityIcons name="chevron-down" size={20} color="#4D7D4F" /></Pressable>{unitOpen && <View style={styles.unitMenu}>{['Hectares', 'Acres'].map((option) => <Pressable key={option} onPress={() => { setUnit(option); setUnitOpen(false); }} style={styles.unitOption}><ThemedText type="small">{option}</ThemedText></Pressable>)}</View>}<ThemedText type="small" style={styles.fieldLabel}>GPS Location</ThemedText><View style={styles.inputWrap}><MaterialCommunityIcons name="map-marker-outline" size={20} color="#4D7D4F" /><ThemedText type="small" style={[styles.value, !form.location && styles.placeholder]}>{form.location || 'Location not selected'}</ThemedText></View><Pressable onPress={() => update('location', '6.0535, 80.2210')} style={styles.locationButton}><MaterialCommunityIcons name="crosshairs-gps" size={18} color="#FFF" /><ThemedText type="smallBold" style={styles.locationText}>Use Current Location</ThemedText></Pressable>{!!form.location && <View style={styles.selected}><MaterialCommunityIcons name="map-marker" size={23} color="#16813C" /><View style={styles.flex}><ThemedText type="smallBold" style={styles.infoValue}>Selected Location</ThemedText><ThemedText type="small" style={styles.infoLabel}>{form.location}</ThemedText></View><MaterialCommunityIcons name="check-circle" size={20} color="#16813C" /></View>}</View>; }
function Security({ form, update, agreed, setAgreed, showPassword, setShowPassword, showConfirm, setShowConfirm }: { form: Form; update: (key: keyof Form, value: string) => void; agreed: boolean; setAgreed: (value: boolean) => void; showPassword: boolean; setShowPassword: (value: boolean) => void; showConfirm: boolean; setShowConfirm: (value: boolean) => void }) { return <View>{passwordField('Password', 'password', form.password, update, showPassword, () => setShowPassword(!showPassword))}{passwordField('Confirm Password', 'confirmPassword', form.confirmPassword, update, showConfirm, () => setShowConfirm(!showConfirm))}<Pressable onPress={() => setAgreed(!agreed)} style={styles.terms}><MaterialCommunityIcons name={agreed ? 'checkbox-marked' : 'checkbox-blank-outline'} size={23} color={agreed ? '#16813C' : '#708074'} /><ThemedText type="small" style={styles.termsText}>I agree to the PureTeaAgro <ThemedText type="smallBold" style={styles.link}>terms and conditions</ThemedText></ThemedText></Pressable></View>; }
function field(label: string, icon: IconName, key: keyof Form, value: string, update: (key: keyof Form, value: string) => void, placeholder: string, keyboardType?: 'phone-pad' | 'email-address' | 'decimal-pad') { return <View style={styles.field}><ThemedText type="small" style={styles.fieldLabel}>{label}</ThemedText><View style={styles.inputWrap}><MaterialCommunityIcons name={icon} size={19} color="#4D7D4F" /><TextInput value={value} onChangeText={(text) => update(key, text)} placeholder={placeholder} placeholderTextColor="#93A099" style={styles.input} keyboardType={keyboardType} autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'} /></View></View>; }
function passwordField(label: string, key: keyof Form, value: string, update: (key: keyof Form, value: string) => void, visible: boolean, toggle: () => void) { return <View style={styles.field}><ThemedText type="small" style={styles.fieldLabel}>{label}</ThemedText><View style={styles.inputWrap}><MaterialCommunityIcons name="lock-outline" size={19} color="#4D7D4F" /><TextInput value={value} onChangeText={(text) => update(key, text)} placeholder={label} placeholderTextColor="#93A099" style={styles.input} secureTextEntry={!visible} /><Pressable accessibilityLabel={visible ? 'Hide password' : 'Show password'} onPress={toggle}><MaterialCommunityIcons name={visible ? 'eye-outline' : 'eye-off-outline'} size={19} color="#607269" /></Pressable></View></View>; }
function Success({ nic }: { nic: string }) { return <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}><StatusBar style="dark" /><View style={styles.overlay} /><SafeAreaView style={styles.safeArea}><View style={styles.success}><Image source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.successLogo} /><View style={styles.checkCircle}><MaterialCommunityIcons name="check" size={65} color="#FFF" /></View><ThemedText type="subtitle" style={styles.successTitle}>Registration Success!</ThemedText><ThemedText type="small" style={styles.successSubtitle}>Farmer account created successfully.</ThemedText><View style={styles.accountCard}><InfoRow icon="account-outline" label="Farmer ID" value={`FARM-${nic || '001234'}`} /><InfoRow icon="shield-check-outline" label="Account Status" value="Active" /></View><Pressable accessibilityRole="button" onPress={() => router.replace('/login')} style={styles.primary}><ThemedText type="smallBold" style={styles.primaryText}>Go to Login</ThemedText></Pressable></View></SafeAreaView></ImageBackground>; }
function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) { return <View style={styles.infoRow}><MaterialCommunityIcons name={icon} size={20} color="#20833D" /><View><ThemedText type="small" style={styles.infoLabel}>{label}</ThemedText><ThemedText type="smallBold" style={styles.infoValue}>{value}</ThemedText></View></View>; }

const styles = StyleSheet.create({
  container: { flex: 1 }, overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(252, 255, 249, 0.72)' }, safeArea: { flex: 1, paddingHorizontal: 20 },     header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, back: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }, logo: { width: 142, height: 42 }, headerSpace: { width: 38 }, content: { paddingBottom: 28 }, title: { color: '#134A27', fontSize: 25, lineHeight: 31, fontWeight: '800' }, subtitle: { color: '#53685A', marginTop: 2, marginBottom: 18 }, progress: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 }, progressItem: { flex: 1, flexDirection: 'row', alignItems: 'center' }, dot: { width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2EFE0' }, activeDot: { backgroundColor: '#16813C' }, dotNumber: { color: '#67816B', fontSize: 12, fontWeight: '700' }, activeNumber: { color: '#FFF' }, line: { height: 2, flex: 1, marginHorizontal: 5, backgroundColor: '#D9E7D8' }, activeLine: { backgroundColor: '#16813C' }, sectionTitle: { color: '#183C25', fontSize: 17, marginBottom: 12 }, field: { marginBottom: 11 }, fieldLabel: { color: '#35543C', marginBottom: 6, fontSize: 12 }, inputWrap: { minHeight: 48, borderRadius: 9, borderWidth: 1, borderColor: '#C9DDD0', backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9 }, input: { flex: 1, minHeight: 46, color: '#1B3020', fontSize: 14 }, value: { flex: 1, color: '#304C37' }, placeholder: { color: '#93A099' }, unitMenu: { borderWidth: 1, borderColor: '#C9DDD0', backgroundColor: '#FFF', borderRadius: 8, marginTop: 4, overflow: 'hidden' }, unitOption: { paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#E5EFE6' }, locationButton: { height: 46, borderRadius: 9, marginTop: 10, backgroundColor: '#16813C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, locationText: { color: '#FFF' }, selected: { marginTop: 10, borderRadius: 10, borderWidth: 1, borderColor: '#B8D8BD', backgroundColor: '#F5FBF3', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 9 }, flex: { flex: 1 }, error: { color: '#B13B2E', marginTop: 6, marginBottom: 10 }, primary: { minHeight: 50, borderRadius: 10, backgroundColor: '#16813C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 14 }, primaryText: { color: '#FFF', fontSize: 15 }, pressed: { opacity: 0.84 }, terms: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 15 }, termsText: { flex: 1, color: '#435A49', lineHeight: 20 }, link: { color: '#16813C', textDecorationLine: 'underline' }, success: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 30 }, successLogo: { width: 160, height: 50, marginBottom: 22 }, checkCircle: { width: 112, height: 112, borderRadius: 56, backgroundColor: '#2DA849', alignItems: 'center', justifyContent: 'center', borderWidth: 8, borderColor: '#CFEBCB', marginBottom: 20 }, successTitle: { color: '#146B31', fontSize: 22, fontWeight: '800' }, successSubtitle: { color: '#5B6D5F', marginTop: 5 }, accountCard: { width: '100%', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: '#C8E0C9', marginTop: 24, paddingHorizontal: 15 }, infoRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#E2EEE2' }, infoLabel: { color: '#718076', fontSize: 11 }, infoValue: { color: '#264D30', marginTop: 2 },
});

const photoStyles = StyleSheet.create({
  button: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, marginBottom: 11, borderWidth: 1, borderColor: '#C9DDD0', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.9)' },
  preview: { width: 62, height: 62, borderRadius: 31, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F4E9', borderWidth: 1, borderColor: '#BFD8C2' },
  image: { width: '100%', height: '100%' },
  copy: { flex: 1, gap: 3 },
  title: { color: '#264D30' },
  hint: { color: '#718076', fontSize: 11 },
});
