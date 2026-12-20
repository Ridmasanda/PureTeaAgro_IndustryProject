import { Image, StyleSheet } from 'react-native';

export function BrandHeaderLogo() {
  return (
    <Image
      accessibilityLabel="PureTeaAgro logo"
      source={require('@/assets/images/icon.png')}
      resizeMode="contain"
      style={styles.logo}
    />
  );
}

const styles = StyleSheet.create({
  logo: { width: 60, height: 60 },
});
