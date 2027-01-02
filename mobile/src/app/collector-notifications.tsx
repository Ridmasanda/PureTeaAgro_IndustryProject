import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandHeaderLogo } from '@/components/brand-header-logo';
import {
  getMyNotifications,
  markMyNotificationRead,
  type UserNotification,
} from '@/services/user-notifications-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const tabs: { label: 'Home' | 'Collections' | 'Notifications' | 'Profile'; icon: IconName }[] = [
  { label: 'Home', icon: 'home-outline' },
  { label: 'Collections', icon: 'clipboard-list-outline' },
  { label: 'Notifications', icon: 'bell' },
  { label: 'Profile', icon: 'account-outline' },
];

export default function CollectorNotificationsScreen() {
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    try {
      setError('');
      setNotifications(await getMyNotifications());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadNotifications();
  }, [loadNotifications]));

  async function markRead(notification: UserNotification) {
    if (notification.isRead) return;
    try {
      const saved = await markMyNotificationRead(notification.id);
      setNotifications((current) => current.map((item) => item.id === saved.id ? saved : item));
    } catch (readError) {
      Alert.alert(
        'Unable to update notification',
        readError instanceof Error ? readError.message : 'Please try again.',
      );
    }
  }

  function navigateToTab(tab: (typeof tabs)[number]['label']) {
    if (tab === 'Notifications') {
      return;
    }

    if (tab === 'Home') {
      router.replace('/collector-home');
      return;
    }

    if (tab === 'Collections') {
      router.replace('/collector-collection-history');
      return;
    }

    router.replace('/collector-profile');
  }

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            void loadNotifications();
          }} />}
          showsVerticalScrollIndicator={false}>
          <View style={styles.brand}>
            <BrandHeaderLogo />
          </View>

          <View style={styles.heading}>
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={() => router.back()}
              style={styles.backButton}>
              <MaterialCommunityIcons name="arrow-left" size={22} color="#1E5735" />
            </Pressable>
            <MaterialCommunityIcons name="bell-outline" size={23} color="#176B39" />
            <ThemedText type="smallBold" style={styles.title}>Notifications</ThemedText>
          </View>

          <View style={styles.notificationList}>
            {notifications.map((notification) => {
              const warning = notification.title.toLowerCase().includes('held')
                || notification.title.toLowerCase().includes('reject');
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: notification.isRead }}
                  key={notification.id}
                  onPress={() => void markRead(notification)}
                  style={({ pressed }) => [
                    styles.notificationCard,
                    notification.isRead && styles.notificationCardRead,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[
                    styles.notificationIcon,
                    warning ? styles.warningIcon : styles.greenIcon,
                  ]}>
                    <MaterialCommunityIcons
                      name={warning ? 'alert-circle-outline' : 'bell-outline'}
                      size={22}
                      color={warning ? '#E9A314' : '#20803D'}
                    />
                  </View>

                  <View style={styles.notificationBody}>
                    <ThemedText type="smallBold" style={styles.notificationTitle}>
                      {notification.title}
                    </ThemedText>
                    <ThemedText type="small" style={styles.notificationMessage}>
                      {notification.message}
                    </ThemedText>
                  </View>

                  <View style={styles.notificationAside}>
                    <ThemedText type="small" style={styles.notificationDate}>
                      {new Date(notification.createdAt).toLocaleString(undefined, {
                        timeZone: 'Asia/Colombo',
                      })}
                    </ThemedText>
                    <MaterialCommunityIcons name="chevron-right" size={19} color="#47775A" />
                  </View>
                </Pressable>
              );
            })}
            {loading ? <ActivityIndicator color="#14783D" /> : null}
            {!loading && error ? (
              <ThemedText accessibilityRole="alert" type="small" style={styles.notificationMessage}>
                {error}
              </ThemedText>
            ) : null}
            {!loading && !error && notifications.length === 0 ? (
              <ThemedText type="small" style={styles.notificationMessage}>
                No notifications yet.
              </ThemedText>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.bottomNav}>
          {tabs.map((tab) => {
            const selected = tab.label === 'Notifications';
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={tab.label}
                onPress={() => navigateToTab(tab.label)}
                style={styles.tabButton}>
                <MaterialCommunityIcons
                  name={tab.icon}
                  size={20}
                  color={selected ? '#14783D' : '#718A7D'}
                />
                <ThemedText type="small" style={[styles.tabLabel, selected && styles.selectedTabLabel]}>
                  {tab.label}
                </ThemedText>
                {selected && <View style={styles.activeTabIndicator} />}
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3FBF2',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(246, 253, 246, 0.79)',
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 0,
    paddingBottom: 10,
  },
  brand: {
    height: 73,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  logo: {
    width: 92,
    height: 70,
  },
  heading: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 9,
  },
  backButton: {
    width: 27,
    height: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  title: {
    color: '#17563A',
    fontSize: 18,
    lineHeight: 24,
  },
  notificationList: {
    gap: 8,
  },
  notificationCard: {
    minHeight: 72,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#DCECE0',
    backgroundColor: 'rgba(255,255,255,0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  notificationCardRead: {
    backgroundColor: 'rgba(248,252,248,0.96)',
  },
  notificationIcon: {
    width: 38,
    height: 38,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  greenIcon: {
    backgroundColor: '#E2F5DE',
  },
  warningIcon: {
    backgroundColor: '#FFF0C8',
  },
  notificationBody: {
    flex: 1,
    minWidth: 0,
    paddingRight: 3,
  },
  notificationTitle: {
    color: '#28563C',
    fontSize: 10,
    lineHeight: 14,
  },
  notificationMessage: {
    color: '#728479',
    fontSize: 9,
    lineHeight: 13,
    marginTop: 2,
  },
  notificationAside: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginLeft: 2,
  },
  notificationDate: {
    color: '#829087',
    fontSize: 8,
    lineHeight: 11,
    textAlign: 'right',
  },
  bottomNav: {
    minHeight: 59,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopWidth: 1,
    borderTopColor: '#E0ECE2',
    paddingHorizontal: 7,
    paddingBottom: 3,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    color: '#718A7D',
    fontSize: 9,
    lineHeight: 13,
    marginTop: 2,
  },
  selectedTabLabel: {
    color: '#14783D',
    fontWeight: '700',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -5,
    width: 31,
    height: 2,
    borderRadius: 2,
    backgroundColor: '#14783D',
  },
  pressed: {
    opacity: 0.86,
  },
});
