import { useEffect, useState, type ComponentProps } from 'react';
import { Animated, AppState, Keyboard, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs, useRouter } from 'expo-router';
import { ClipboardList, Compass, LayoutDashboard, UserRound, Handshake } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { useUniWorkApi } from '@/lib/use-api';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
const tabs: Record<string, { label: string; icon: LucideIcon; href: '/(student)/(tabs)/dashboard' | '/(student)/(tabs)/marketplace' | '/(student)/(tabs)/applied' | '/(student)/(tabs)/direct-tasks' | '/(student)/(tabs)/profile' }> = {
  dashboard: { label: 'Dashboard', icon: LayoutDashboard, href: '/(student)/(tabs)/dashboard' },
  marketplace: { label: 'Marketplace', icon: Compass, href: '/(student)/(tabs)/marketplace' },
  applied: { label: 'Applied Tasks', icon: ClipboardList, href: '/(student)/(tabs)/applied' },
  'direct-tasks': { label: 'Direct Tasks', icon: Handshake, href: '/(student)/(tabs)/direct-tasks' },
  profile: { label: 'Profile', icon: UserRound, href: '/(student)/(tabs)/profile' },
};

function TabIcon({ icon: Icon, focused, badge }: { icon: LucideIcon; focused: boolean; badge?: number }) {
  const theme = useTheme();
  const [progress] = useState(() => new Animated.Value(focused ? 1 : 0));
  useEffect(() => {
    Animated.timing(progress, { toValue: focused ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [focused, progress]);
  return <Animated.View style={{ transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}><View><Icon size={22} strokeWidth={focused ? 2.1 : 1.9} color={focused ? theme.accent : theme.muted} />{badge ? <View style={{ position: 'absolute', top: -7, right: -9, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: theme.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.surface }}><Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{badge > 9 ? '9+' : badge}</Text></View> : null}</View></Animated.View>;
}

function FloatingTabBar({ state, descriptors }: TabBarProps) {
  const theme = useTheme();
  const { api } = useUniWorkApi();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [applicationBadge, setApplicationBadge] = useState(0);
  const [directBadge, setDirectBadge] = useState(0);
  useEffect(() => {
    if (!api) return;
    const refresh = async () => {
      if (AppState.currentState !== 'active') return;
      try {
        const counts = await api.unreadNotificationCounts();
        setApplicationBadge((counts.APPLICATION || 0) + (counts.TASK || 0) + (counts.IDENTITY_REVIEW || 0)); setDirectBadge(counts.DIRECT_TASK || 0);
      } catch { /* Badges recover on the next foreground refresh. */ }
    };
    void refresh(); const timer = setInterval(() => void refresh(), 30000);
    const sub = AppState.addEventListener('change', (value) => { if (value === 'active') void refresh(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [api]);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  if (keyboardVisible) return null;
  return <View pointerEvents="box-none" style={[styles.dockPosition, { bottom: Math.max(insets.bottom, 12) }]}>
    <View style={[styles.dock, { width: Math.min(width - 32, 420), backgroundColor: theme.floatingBar, borderColor: theme.borderStrong }]}>
      {state.routes.filter((route) => route.name !== 'index').map((route) => {
        const entry = tabs[route.name];
        if (!entry) return null;
        const focused = state.index === state.routes.indexOf(route);
        const options = descriptors[route.key]?.options;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={entry.label} accessibilityState={{ selected: focused }} onPress={() => { if (!focused) router.navigate(entry.href); }} testID={options?.tabBarButtonTestID} style={({ pressed }) => [styles.tab, focused && { backgroundColor: theme.subtle }, pressed && styles.pressed]}>
          <TabIcon icon={entry.icon} focused={focused} badge={entry.label === 'Applied Tasks' ? applicationBadge : entry.label === 'Direct Tasks' ? directBadge : undefined} />
          {focused ? <View style={[styles.activeDot, { backgroundColor: theme.accent }]} /> : null}
        </Pressable>;
      })}
    </View>
  </View>;
}

export default function StudentTabs() {
  return <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
    <Tabs.Screen name="index" options={{ href: null }} />
    <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
    <Tabs.Screen name="marketplace" options={{ title: 'Marketplace' }} />
    <Tabs.Screen name="applied" options={{ title: 'Applied Tasks' }} />
    <Tabs.Screen name="direct-tasks" options={{ title: 'Direct Tasks' }} />
    <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
  </Tabs>;
}

const styles = StyleSheet.create({
  dockPosition: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  dock: { height: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 7, borderWidth: 1, borderRadius: 25, shadowColor: '#000000', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  tab: { flex: 1, height: 54, maxWidth: 74, alignItems: 'center', justifyContent: 'center', borderRadius: 19, gap: 3 },
  activeDot: { width: 4, height: 4, borderRadius: 2 },
  pressed: { opacity: 0.68 },
});
