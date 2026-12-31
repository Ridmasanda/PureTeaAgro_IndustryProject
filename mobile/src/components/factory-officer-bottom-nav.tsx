import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type FactoryOfficerTab = 'Home' | 'Books' | 'Reports' | 'Alerts' | 'Profile';

const tabs: { label: FactoryOfficerTab; icon: IconName; activeIcon: IconName }[] = [
  { label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { label: 'Books', icon: 'book-open-outline', activeIcon: 'book-open-variant' },
  { label: 'Reports', icon: 'chart-bar', activeIcon: 'chart-bar' },
  { label: 'Alerts', icon: 'bell-outline', activeIcon: 'bell' },
  { label: 'Profile', icon: 'account-outline', activeIcon: 'account' },
];

export function FactoryOfficerBottomNav({
  activeTab,
  showAlertsDot = false,
  fullWidth = false,
  onActiveTabPress,
}: {
  activeTab: FactoryOfficerTab;
  showAlertsDot?: boolean;
  fullWidth?: boolean;
  onActiveTabPress?: () => void;
}) {
  const navigate = (tab: FactoryOfficerTab) => {
    switch (tab) {
      case 'Home':
        router.replace('/factory-officer-dashboard');
        break;
      case 'Books':
        router.replace('/factory-books');
        break;
      case 'Reports':
        router.replace('/factory-reports');
        break;
      case 'Alerts':
        router.replace('/factory-officer-notifications');
        break;
      case 'Profile':
        router.replace('/factory-officer-profile');
        break;
    }
  };

  return (
    <View style={[styles.bottomNav, fullWidth && styles.fullWidth]}>
      {tabs.map(({ label, icon, activeIcon }) => {
        const selected = activeTab === label;
        const color = selected ? '#087B4A' : '#78837B';

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            key={label}
            onPress={() => {
              if (selected && onActiveTabPress) onActiveTabPress();
              else navigate(label);
            }}
            style={({ pressed }) => [styles.navItem, pressed && styles.pressed]}>
            <View style={styles.navIconWrap}>
              <MaterialCommunityIcons name={selected ? activeIcon : icon} size={21} color={color} />
              {label === 'Alerts' && showAlertsDot ? <View style={styles.navDot} /> : null}
            </View>
            <ThemedText type="small" style={[styles.navLabel, selected && styles.navLabelSelected]}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    height: 58,
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#E7ECE6',
    backgroundColor: 'rgba(255,255,255,0.97)',
  },
  fullWidth: {
    marginHorizontal: -15,
  },
  navItem: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  navIconWrap: {
    position: 'relative',
  },
  navDot: {
    position: 'absolute',
    top: -1,
    right: -2,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E24A4A',
  },
  navLabel: {
    color: '#78837B',
    fontSize: 9,
    lineHeight: 12,
  },
  navLabelSelected: {
    color: '#087B4A',
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});