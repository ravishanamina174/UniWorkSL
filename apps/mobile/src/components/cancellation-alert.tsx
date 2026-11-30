import { useCallback, useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton } from '@/components/ui';
import { useUniWorkApi } from '@/lib/use-api';
import type { AppNotification } from '@/lib/api';
import { useTheme } from '@/theme';

export function CancellationAlert() {
  const { api } = useUniWorkApi();
  const theme = useTheme();
  const [pending, setPending] = useState<AppNotification[]>([]);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => { if (api && AppState.currentState === 'active') {
    try { setPending(await api.pendingCriticalNotifications()); } catch { /* Retry on resume or next poll. */ }
  } }, [api]);
  useEffect(() => {
    void Promise.resolve().then(refresh);
    const timer = setInterval(() => void refresh(), 30000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, [refresh]);
  const item = pending[0];
  if (!item) return null;
  async function acknowledge() { if (!api || busy) return; setBusy(true); try { await api.acknowledgeNotification(item.notificationId); await refresh(); } finally { setBusy(false); } }
  return <View accessibilityRole="alert" style={{ position: 'absolute', top: 16, left: 16, right: 16, zIndex: 100, padding: 16, gap: 9, borderRadius: 8, borderWidth: 1, borderLeftWidth: 4, borderColor: theme.border, borderLeftColor: theme.danger, backgroundColor: theme.surface, elevation: 8 }}>
    <Text style={{ color: theme.danger, fontSize: 16, fontWeight: '700' }}>{item.title}</Text>
    <Text style={{ color: theme.text, fontSize: 14, lineHeight: 20 }}>{item.message}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><AppButton title="View task" size="small" variant="secondary" onPress={() => { if (item.resourceId) router.push({ pathname: '/(student)/task/[taskId]', params: { taskId: item.resourceId } }); }} /><AppButton title="Acknowledge" size="small" variant="secondary" loading={busy} onPress={() => void acknowledge()} /></View>
  </View>;
}
