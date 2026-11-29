import { useEffect, useState, type ComponentProps } from 'react';
import { Animated, Keyboard, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs, useRouter } from 'expo-router';
import { ClipboardList, Compass, LayoutDashboard, UserRound, Handshake } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
const tabs: Record<string, { label: string; icon: LucideIcon; href: '/(student)/(tabs)/dashboard' | '/(student)/(tabs)/marketplace' | '/(student)/(tabs)/applied' | '/(student)/(tabs)/direct-tasks' | '/(student)/(tabs)/profile' }> = {
  dashboard: { label: 'Dashboard', icon: LayoutDashboard, href: '/(student)/(tabs)/dashboard' },
  marketplace: { label: 'Marketplace', icon: Compass, href: '/(student)/(tabs)/marketplace' },
  applied: { label: 'Applied Tasks', icon: ClipboardList, href: '/(student)/(tabs)/applied' },
  'direct-tasks': { label: 'Direct Tasks', icon: Handshake, href: '/(student)/(tabs)/direct-tasks' },
  profile: { label: 'Profile', icon: UserRound, href: '/(student)/(tabs)/profile' },
};

function TabIcon({ icon: Icon, focused }: { icon: LucideIcon; focused: boolean }) {
  const theme = useTheme();
  const [progress] = useState(() => new Animated.Value(focused ? 1 : 0));
  useEffect(() => {
    Animated.timing(progress, { toValue: focused ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [focused, progress]);
  return <Animated.View style={{ transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
    <Icon size={23} strokeWidth={focused ? 2.3 : 1.9} color={focused ? theme.accent : theme.muted} />
  </Animated.View>;
}

function FloatingTabBar({ state, descriptors }: TabBarProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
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
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={entry.label} accessibilityState={{ selected: focused }} onPress={() => { if (!focused) router.navigate(entry.href); }} testID={options?.tabBarButtonTestID} style={({ pressed }) => [styles.tab, focused && { backgroundColor: theme.accentSoft }, pressed && styles.pressed]}>
          <TabIcon icon={entry.icon} focused={focused} />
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
  dock: { height: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 7, borderWidth: 1, borderRadius: 25, shadowColor: '#080B1C', shadowOpacity: 0.18, shadowRadius: 22, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  tab: { flex: 1, height: 54, maxWidth: 74, alignItems: 'center', justifyContent: 'center', borderRadius: 19, gap: 3 },
  activeDot: { width: 4, height: 4, borderRadius: 2 },
  pressed: { opacity: 0.68 },
});
