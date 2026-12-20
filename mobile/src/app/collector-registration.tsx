import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentProps } from 'react';
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { register } from '@/services/auth-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type CollectorDetails = {
  fullName: string;
  nic: string;
  mobile: string;
  email: string;
  address: string;
  collectorId: string;
  district: string;
  collectionArea: string;
  factory: string;
  vehicleNumber: string;
  password: string;
  confirmPassword: string;
};

const initialDetails: CollectorDetails = {
  fullName: '',
  nic: '',
  mobile: '',
  email: '',
  address: '',
  collectorId: '',
  district: '',
  collectionArea: '',
  factory: '',
  vehicleNumber: '',
  password: '',
  confirmPassword: '',
};

function FormField({
  label,
  icon,
  placeholder,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize = 'sentences',
  secureTextEntry = false,
  trailingIcon,
}: {
  label: string;
  icon: IconName;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  trailingIcon?: IconName;
}) {
  return (
    <View style={styles.field}>
      <ThemedText type="small" style={styles.fieldLabel}>{label}</ThemedText>
      <View style={styles.inputWrap}>
        <MaterialCommunityIcons name={icon} size={17} color="#4D7D4F" />
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#839087"
          style={styles.input}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          secureTextEntry={secureTextEntry}
        />
        {trailingIcon && <MaterialCommunityIcons name={trailingIcon} size={17} color="#4D7D4F" />}
      </View>
    </View>
  );
}

export default function CollectorRegistrationScreen() {
  const [details, setDetails] = useState(initialDetails);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState(1);

  function updateField(field: keyof CollectorDetails, value: string) {
    setDetails((current) => ({ ...current, [field]: value }));
    if (error) setError('');
  }

  function validateStep(step: number): string {
    if (step === 1) {
      const personalInformation = [
        details.fullName,
        details.nic,
        details.mobile,
        details.email,
        details.address,
        details.district,
      ];
      if (personalInformation.some((value) => !value.trim())) {
        return 'Please complete all personal information fields.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) {
        return 'Please enter a valid email address.';
      }
    }

    if (step === 2) {
      const collectionInformation = [
        details.collectorId,
        details.collectionArea,
        details.factory,
      ];
      if (collectionInformation.some((value) => !value.trim())) {
        return 'Please complete all collection information fields.';
      }
    }

    if (step === 3 && !details.vehicleNumber.trim()) {
      return 'Please enter your vehicle number.';
    }

    if (step === 4) {
      if (!details.password.trim() || !details.confirmPassword.trim()) {
        return 'Please enter and confirm your password.';
      }
      if (details.password.length < 8) {
        return 'Password must be at least 8 characters long.';
      }
      if (details.password !== details.confirmPassword) {
        return 'Your passwords do not match.';
      }
      if (!acceptedTerms) {
        return 'Please agree to the terms and conditions to continue.';
      }
    }

    return '';
  }

  function continueToNextStep() {
    const stepError = validateStep(activeStep);
    if (stepError) {
      setError(stepError);
      return;
    }

    setError('');
    setActiveStep((step) => Math.min(step + 1, 4));
  }

  async function submitRegistration() {
    if (isSubmitting) return;

    for (let step = 1; step <= 4; step += 1) {
      const stepError = validateStep(step);
      if (stepError) {
        setActiveStep(step);
        setError(stepError);
        return;
      }
    }

    setError('');
    setIsSubmitting(true);
    try {
      await register({
        fullName: details.fullName.trim(),
        email: details.email.trim().toLowerCase(),
        password: details.password,
        role: 'leaf-collector',
        nic: details.nic.trim().toUpperCase(),
        mobile: details.mobile.trim(),
        address: details.address.trim(),
        district: details.district.trim(),
        factory: details.factory.trim(),
        employeeId: details.collectorId.trim().toUpperCase(),
        vehicleNumber: details.vehicleNumber.trim().toUpperCase(),
      });
      router.push('/collector-registration-success');
    } catch (registrationError) {
      setError(registrationError instanceof Error ? registrationError.message : 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardArea}>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable
                accessibilityLabel="Go back"
                accessibilityRole="button"
                onPress={() => router.back()}
                style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={22} color="#163E25" />
              </Pressable>
              <Image source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.logo} />
              <View style={styles.headerSpacer} />
            </View>

            <ThemedText type="smallBold" style={styles.title}>
              Leaf Collector Registration
            </ThemedText>
            <ThemedText type="small" style={styles.subtitle}>
              Create your PureTeaAgro leaf collector account
            </ThemedText>

            <View style={styles.progressRow}>
              {[1, 2, 3, 4].map((step) => (
                <View key={step} style={styles.progressItem}>
                  <Pressable
                    accessibilityLabel={`Step ${step}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activeStep === step }}
                    hitSlop={8}
                    onPress={() => {
                      setActiveStep(step);
                      setError('');
                    }}
                    style={[styles.progressStep, activeStep === step && styles.progressStepActive]}>
                    <ThemedText
                      type="smallBold"
                      style={[styles.progressText, activeStep === step && styles.progressTextActive]}>
                      {step}
                    </ThemedText>
                  </Pressable>
                  {step < 4 && <View style={styles.progressLine} />}
                </View>
              ))}
            </View>

            <View style={styles.formCard}>
              {activeStep === 1 && (
                <>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>1. Personal Information</ThemedText>
                  <FormField
                    label="Full Name"
                    icon="account-outline"
                    placeholder="Enter your full name"
                    value={details.fullName}
                    onChangeText={(value) => updateField('fullName', value)}
                  />
                  <FormField
                    label="NIC Number"
                    icon="card-account-details-outline"
                    placeholder="Enter your NIC number"
                    value={details.nic}
                    onChangeText={(value) => updateField('nic', value)}
                    autoCapitalize="characters"
                  />
                  <FormField
                    label="Mobile Number"
                    icon="cellphone"
                    placeholder="Enter your mobile number"
                    value={details.mobile}
                    onChangeText={(value) => updateField('mobile', value)}
                    keyboardType="phone-pad"
                  />
                  <FormField
                    label="Email Address"
                    icon="email-outline"
                    placeholder="Enter your email address"
                    value={details.email}
                    onChangeText={(value) => updateField('email', value)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <FormField
                    label="Address"
                    icon="map-marker-outline"
                    placeholder="Enter your address"
                    value={details.address}
                    onChangeText={(value) => updateField('address', value)}
                  />
                  <FormField
                    label="District"
                    icon="map-marker-outline"
                    placeholder="Select your district"
                    value={details.district}
                    onChangeText={(value) => updateField('district', value)}
                    trailingIcon="chevron-down"
                  />
                </>
              )}

              {activeStep === 2 && (
                <>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>2. Collection Information</ThemedText>
                  <FormField
                    label="Collector ID"
                    icon="badge-account-outline"
                    placeholder="Enter your collector ID"
                    value={details.collectorId}
                    onChangeText={(value) => updateField('collectorId', value)}
                    autoCapitalize="characters"
                  />
                  <FormField
                    label="Collection Area"
                    icon="briefcase-outline"
                    placeholder="Enter your collection area"
                    value={details.collectionArea}
                    onChangeText={(value) => updateField('collectionArea', value)}
                  />
                  <FormField
                    label="Assigned Factory"
                    icon="factory"
                    placeholder="Select your assigned factory"
                    value={details.factory}
                    onChangeText={(value) => updateField('factory', value)}
                    trailingIcon="chevron-down"
                  />
                </>
              )}

              {activeStep === 3 && (
                <>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>3. Vehicle Information</ThemedText>
                  <FormField
                    label="Vehicle Number"
                    icon="truck-outline"
                    placeholder="Enter your vehicle number"
                    value={details.vehicleNumber}
                    onChangeText={(value) => updateField('vehicleNumber', value)}
                    autoCapitalize="characters"
                  />
                </>
              )}

              {activeStep === 4 && (
                <>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>4. Account Security</ThemedText>
                  <FormField
                    label="Password"
                    icon="lock-outline"
                    placeholder="Enter your password"
                    value={details.password}
                    onChangeText={(value) => updateField('password', value)}
                    autoCapitalize="none"
                    secureTextEntry
                    trailingIcon="eye-off-outline"
                  />
                  <FormField
                    label="Confirm Password"
                    icon="lock-outline"
                    placeholder="Confirm your password"
                    value={details.confirmPassword}
                    onChangeText={(value) => updateField('confirmPassword', value)}
                    autoCapitalize="none"
                    secureTextEntry
                    trailingIcon="eye-off-outline"
                  />

                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: acceptedTerms }}
                    onPress={() => {
                      setAcceptedTerms((current) => !current);
                      if (error) setError('');
                    }}
                    style={styles.termsRow}>
                    <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                      {acceptedTerms && <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" />}
                    </View>
                    <ThemedText type="small" style={styles.termsText}>
                      I agree to the PureTeaAgro{' '}
                      <ThemedText type="smallBold" style={styles.termsLink}>
                        terms and conditions
                      </ThemedText>
                    </ThemedText>
                  </Pressable>
                </>
              )}

              {error ? (
                <ThemedText accessibilityRole="alert" type="small" style={styles.errorText}>
                  {error}
                </ThemedText>
              ) : null}

              <View style={styles.navigationRow}>
                {activeStep > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setActiveStep((step) => step - 1);
                      setError('');
                    }}
                    style={[styles.navigationButton, styles.previousButton]}>
                    <ThemedText type="smallBold" style={styles.previousText}>Back</ThemedText>
                  </Pressable>
                ) : <View />}

                {activeStep < 4 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={continueToNextStep}
                    style={({ pressed }) => [styles.navigationButton, styles.nextButton, pressed && styles.buttonPressed]}>
                    <ThemedText type="smallBold" style={styles.submitText}>Next</ThemedText>
                    <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={submitRegistration}
                    style={({ pressed }) => [
                      styles.navigationButton,
                      styles.nextButton,
                      pressed && !isSubmitting && styles.buttonPressed,
                      isSubmitting && styles.submitButtonDisabled,
                    ]}>
                    <ThemedText type="smallBold" style={styles.submitText}>
                      {isSubmitting ? 'Creating Account...' : 'Create Collector Account'}
                    </ThemedText>
                    {!isSubmitting && <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />}
                  </Pressable>
                )}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(250, 255, 248, 0.72)',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 16,
  },
  keyboardArea: {
    flex: 1,
  },
  content: {
    paddingTop: 5,
    paddingBottom: 24,
  },
  header: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  backButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  logo: {
    width: 32,
    height: 32,
    position: 'absolute',
  },
  headerSpacer: {
    width: 36,
    height: 36,
    position: 'absolute',
    right: 0,
  },
  title: {
    color: '#143F25',
    fontSize: 19,
    lineHeight: 24,
  },
  subtitle: {
    color: '#5A6E5D',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 0,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
    paddingHorizontal: 10,
  },
  progressItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressStepActive: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: '#176B32',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressStep: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: '#E3ECE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTextActive: {
    color: '#FFFFFF',
    fontSize: 11,
  },
  progressText: {
    color: '#6F8173',
    fontSize: 11,
  },
  progressLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#BFCFC1',
    marginHorizontal: 7,
  },
  formCard: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sectionTitle: {
    color: '#1B5130',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 0,
    marginBottom: 8,
  },
  field: {
    marginBottom: 7,
  },
  fieldLabel: {
    color: '#21432B',
    fontSize: 10,
    lineHeight: 14,
    marginBottom: 3,
  },
  inputWrap: {
    minHeight: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C8DCCB',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 36,
    color: '#1D3222',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 0,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    marginBottom: 6,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#6F9275',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  checkboxChecked: {
    backgroundColor: '#176B32',
    borderColor: '#176B32',
  },
  termsText: {
    color: '#405C46',
    fontSize: 10,
    lineHeight: 15,
  },
  termsLink: {
    color: '#176B32',
    textDecorationLine: 'underline',
    fontSize: 10,
  },
  errorText: {
    color: '#B42318',
    fontSize: 11,
    marginBottom: 8,
  },
  navigationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  navigationButton: {
    minHeight: 42,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    flex: 1,
  },
  previousButton: {
    borderWidth: 1,
    borderColor: '#176B32',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  previousText: {
    color: '#176B32',
    fontSize: 13,
  },
  nextButton: {
    backgroundColor: '#176B32',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 13,
  },
  buttonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
