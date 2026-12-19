import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps } from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Notification = {
  icon: IconName;
  title: string;
  message: string;
  date: string;
  status: string;
  tone: 'green' | 'yellow' | 'blue' | 'purple';
  unread?: boolean;
};

const notifications: Notification[] = [
  {
    icon: 'account-check-outline',
    title: 'Field visit assigned',
    message: 'You have been assigned a field visit for Nimal Perera.',
    date: '12 Sep 2026 • 09:15 AM',
    status: 'New',
    tone: 'green',
    unread: true,
  },
  {
    icon: 'file-document-outline',
    title: 'Collection record needs attention',
    message: 'One collection record requires review and verification.',
    date: '11 Sep 2026 • 04:32 PM',
    status: 'Unread',
    tone: 'yellow',
    unread: true,
  },
  {
    icon: 'flag-outline',
    title: 'New instruction from Manager',
    message: 'Please check the updated guidelines for agrochemical records.',
    date: '10 Sep 2026 • 11:20 AM',
    status: 'Unread',
    tone: 'blue',
    unread: true,
  },
  {
    icon: 'calendar-month-outline',
    title: 'Daily report reminder',
    message: 'Submit your daily field report before end of day.',
    date: '10 Sep 2026 • 08:00 AM',
    status: 'Read',
    tone: 'purple',
  },
];

function NotificationCard({ notification }: { notification: Notification }) {
  return (
    <Pressable
      accessibilityLabel={`${notification.title}. ${notification.message}`}
      accessibilityRole="button"
      style={({ pressed }) => [styles.notificationCard, pressed && styles.pressed]}>
      <View style={[styles.notificationIcon, styles[`${notification.tone}Icon`]]}>
        <MaterialCommunityIcons
          name={notification.icon}
          size={20}
          color={styles[`${notification.tone}IconColor`].color}
        />
      </View>
      <View style={styles.notificationCopy}>
        <View style={styles.notificationTitleRow}>
          <ThemedText type="smallBold" style={styles.notificationTitle}>
            {notification.title}
          </ThemedText>
          <View style={[styles.statusBadge, styles[`${notification.tone}Badge`]]}>
            <ThemedText style={[styles.statusText, styles[`${notification.tone}Text`]]}>
              {notification.status}
            </ThemedText>
          </View>
        </View>
        <ThemedText style={styles.message}>{notification.message}</ThemedText>
        <ThemedText style={styles.date}>{notification.date}</ThemedText>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={19} color="#91A8B1" />
      {notification.unread && <View style={styles.unreadDot} />}
    </Pressable>
  );
}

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
      <MaterialCommunityIcons name={icon} size={18} color={active ? '#087A4A' : '#667A70'} />
      <ThemedText style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</ThemedText>
    </Pressable>
  );
}

export default function FieldOfficerNotificationsScreen() {
  return (
    <ImageBackground source={require('@/assets/images/background.png')} resizeMode="cover" style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.page}>
          <ScrollView bounces={false} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={22} color="#2D4554" />
              </Pressable>
              <ThemedText type="smallBold" style={styles.headerTitle}>Notifications</ThemedText>
              <Image accessibilityLabel="PureTeaAgro" source={require('@/assets/images/logo.png')} resizeMode="contain" style={styles.logo} />
            </View>

            <View style={styles.sectionHeading}>
              <ThemedText type="smallBold" style={styles.sectionTitle}>Recent Updates</ThemedText>
              <View style={styles.unreadBadge}>
                <ThemedText style={styles.unreadCount}>{notifications.filter((notification) => notification.unread).length} unread</ThemedText>
              </View>
            </View>

            <View style={styles.notificationList}>
              {notifications.map((notification) => (
                <NotificationCard key={notification.title} notification={notification} />
              ))}
            </View>
          </ScrollView>

          <View style={styles.bottomNavigation}>
            <BottomTab icon="home" label="Home" onPress={() => router.push('./field-officer-dashboard')} />
            <BottomTab icon="account-group-outline" label="Farmers" onPress={() => router.push('./field-officer-farmers')} />
            <BottomTab icon="leaf" label="Collections" onPress={() => router.push('./field-officer-collections')} />
            <BottomTab icon="clipboard-text-outline" label="Diary" onPress={() => router.push('./field-officer-diary-history')} />
            <BottomTab icon="account-outline" label="Profile" onPress={() => router.push('./field-officer-profile')} />
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.32)' },
  safeArea: { flex: 1, paddingHorizontal: 7 },
  page: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 12 },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, backgroundColor: 'rgba(250,255,251,0.78)' },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#283D4B', fontSize: 19, lineHeight: 25, marginLeft: 7 },
  logo: { width: 86, height: 28 },
  sectionHeading: { minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 11, paddingTop: 7 },
  sectionTitle: { color: '#174B2F', fontSize: 16, lineHeight: 21 },
  unreadBadge: { borderRadius: 14, backgroundColor: 'rgba(220,247,228,0.94)', paddingHorizontal: 10, paddingVertical: 5 },
  unreadCount: { color: '#176B3F', fontSize: 11, lineHeight: 15, fontWeight: '700' },
  notificationList: { flexGrow: 1, gap: 9, paddingHorizontal: 9, paddingTop: 6, paddingBottom: 6 },
  notificationCard: { flex: 1, minHeight: 100, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: 'rgba(214,235,222,0.96)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 },
  notificationIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  greenIcon: { backgroundColor: '#DDF8E9' },
  yellowIcon: { backgroundColor: '#FFF2C9' },
  blueIcon: { backgroundColor: '#DDF2FF' },
  purpleIcon: { backgroundColor: '#F0E2FF' },
  greenIconColor: { color: '#0B9A64' },
  yellowIconColor: { color: '#E28A00' },
  blueIconColor: { color: '#1A9BD2' },
  purpleIconColor: { color: '#9346E6' },
  notificationCopy: { flex: 1, minWidth: 0 },
  notificationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  notificationTitle: { color: '#243D31', fontSize: 14, lineHeight: 19, flex: 1 },
  statusBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  greenBadge: { backgroundColor: '#D9F5E5' },
  yellowBadge: { backgroundColor: '#FFF0C6' },
  blueBadge: { backgroundColor: '#DDF4FF' },
  purpleBadge: { backgroundColor: '#F0DFFF' },
  statusText: { fontSize: 10, lineHeight: 14, fontWeight: '600' },
  greenText: { color: '#1A9960' },
  yellowText: { color: '#167BAE' },
  blueText: { color: '#167BAE' },
  purpleText: { color: '#9346E6' },
  message: { color: '#485F52', fontSize: 12, lineHeight: 17, marginTop: 4 },
  date: { color: '#64796C', fontSize: 11, lineHeight: 15, marginTop: 6 },
  unreadDot: { position: 'absolute', top: 13, left: 49, width: 7, height: 7, borderRadius: 4, backgroundColor: '#E64E5B' },
  bottomNavigation: { height: 59, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderTopColor: '#E4E8E6', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  bottomTab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 45 },
  bottomLabel: { color: '#667A70', fontSize: 10, lineHeight: 14 },
  bottomLabelActive: { color: '#087A4A', fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
