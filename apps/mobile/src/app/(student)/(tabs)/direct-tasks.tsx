import {Reliability,usePosters} from '@/components/reliability';
import { useCallback, useState } from 'react';
import { Alert, AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarDays, MapPin } from 'lucide-react-native';
import { AppButton, Card, EmptyState, ErrorState, LoadingState, Screen, ScreenHeader, SectionTitle, StatusPill, TextField, formatDate } from '@/components/ui';
import { useUniWorkApi } from '@/lib/use-api';
import type { DirectTask } from '@/lib/api';
import { useTheme } from '@/theme';
import { fetchHistoryWindow } from '@/lib/history-pagination';

export default function DirectTasksScreen() {
  const { api, error: configError } = useUniWorkApi();
  const theme = useTheme();
  const router = useRouter();
  const [items, setItems] = useState<DirectTask[]>([]);
  const [historyItems, setHistoryItems] = useState<DirectTask[]>([]);
  const scores=usePosters('OFFER',items.map(item=>item.directTaskId));
  const [historyLimit, setHistoryLimit] = useState(3);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(configError || '');
  const [counter, setCounter] = useState<Record<string, string>>({});
  const [counterOpen, setCounterOpen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    if (!api) { setLoading(false); setError(configError || 'API is not configured.'); return; }
    setLoading(true);
    try { const [active, history] = await Promise.all([fetchAllPages((page,size)=>api.listDirectTaskPage(page,size,false)),fetchHistoryWindow((page,size)=>api.listDirectTaskPage(page,size,true),historyLimit)]); setItems(active); setHistoryItems(history.content); setHasMoreHistory(history.totalElements>history.content.length); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load direct tasks.'); }
    finally { setLoading(false); }
  }, [api, configError, historyLimit]);
  useFocusEffect(useCallback(() => { void load(); const timer=setInterval(()=>{if(AppState.currentState==='active')void load();},30000); const sub=AppState.addEventListener('change',state=>{if(state==='active')void load();}); return()=>{clearInterval(timer);sub.remove();}; }, [load]));

  async function act(item: DirectTask, action: 'ACCEPT' | 'DECLINE' | 'COUNTER') {
    if (!api || busy) return;
    const amount = action === 'COUNTER' ? Number(counter[item.directTaskId]) : undefined;
    if (action === 'COUNTER' && (!Number.isFinite(amount) || !amount || amount <= 0)) {
      Alert.alert('Enter a valid amount', 'Use a positive LKR amount for your counteroffer.'); return;
    }
    setBusy(item.directTaskId);
    try {
      const updated = await api.actOnDirectTask(item.directTaskId, action, amount);
      if (updated.status === 'DECLINED' || updated.status === 'COUNTER_REJECTED') await load();
      else setItems((all) => all.map((value) => value.directTaskId === item.directTaskId ? updated : value));
    } catch (cause) { Alert.alert('Could not update offer', cause instanceof Error ? cause.message : 'Please try again.'); }
    finally { setBusy(''); }
  }

  return <Screen floatingTabs keyboardAware refreshing={loading} onRefresh={() => void load()}>
    <ScreenHeader title="Direct Tasks" subtitle="Private task offers sent to you by Task Posters." />
    {loading ? <LoadingState label="Loading offers…" /> : error ? <ErrorState message={error} onRetry={() => void load()} /> : items.length + historyItems.length === 0 ? <EmptyState title="No direct offers yet" detail="When a Task Poster sends you an offer, it will appear here with the budget, location and next steps." /> : <>{[...items, ...historyItems].map((item, index) =>
      <View key={item.directTaskId}>{index === 0 && items.length ? <SectionTitle>Pending, accepted &amp; ongoing ({items.length})</SectionTitle> : null}{index === items.length && historyItems.length ? <SectionTitle>History ({historyItems.length})</SectionTitle> : null}<Card style={{ gap: 11 }}>
        <View style={styles.heading}><View style={styles.headingCopy}><Text style={[styles.eyebrow, { color: theme.muted }]}>FROM {item.posterName}</Text><Text style={[styles.title, { color: theme.text }]}>Direct offer</Text></View><StatusPill status={item.status} /></View>
        {index<items.length&&<Reliability value={scores[item.directTaskId]} expanded/>}<Text style={[styles.description, { color: theme.text }]}>{item.description}</Text>
        <Text style={[styles.amount, { color: theme.success }]}>LKR {Number(item.amountLkr).toLocaleString('en-LK')}</Text>
        <View style={[styles.details, { borderColor: theme.border, backgroundColor: theme.subtle }]}>
          <View style={styles.detailRow}><CalendarDays size={16} color={theme.muted} /><Text style={[styles.detailText, { color: theme.muted }]}>{formatDate(item.scheduledAt)}</Text></View>
          <View style={styles.detailRow}><MapPin size={16} color={theme.muted} /><Text style={[styles.detailText, { color: theme.muted }]}>{item.locationAddress}</Text></View>
        </View>
        {item.status === 'SENT' ? <View style={styles.actions}>
          <Text style={[styles.helper, { color: theme.muted }]}>Review the work, time, location and budget before accepting.</Text>
          <AppButton title="Accept offer" loading={busy === item.directTaskId} disabled={Boolean(busy)} onPress={() => void act(item, 'ACCEPT')} />
          <AppButton title="Decline offer" variant="secondary" size="small" disabled={Boolean(busy)} onPress={() => void act(item, 'DECLINE')} />
          <View style={[styles.counter, { borderColor: theme.border }]}><AppButton title={counterOpen[item.directTaskId] ? 'Hide budget proposal' : 'Propose a different budget'} variant="quiet" size="small" onPress={() => setCounterOpen((all) => ({ ...all, [item.directTaskId]: !all[item.directTaskId] }))} />{counterOpen[item.directTaskId] ? <><TextField label="Your proposed amount (LKR)" keyboardType="decimal-pad" returnKeyType="done" value={counter[item.directTaskId] || ''} onChangeText={(value) => setCounter((all) => ({ ...all, [item.directTaskId]: value }))} /><AppButton title="Send counteroffer" variant="secondary" disabled={Boolean(busy)} onPress={() => void act(item, 'COUNTER')} /></> : null}</View>
        </View> : item.status === 'COUNTEROFFERED' ? <Text style={[styles.helper, { color: theme.muted }]}>Your proposal of LKR {Number(item.counterAmountLkr).toLocaleString('en-LK')} is waiting for the Task Poster.</Text> : item.status === 'ACCEPTED' ? <View style={styles.actions}><Text style={[styles.helper, { color: theme.muted }]}>Offer accepted. Open the task to see the next steps.</Text>{item.taskId ? <AppButton title="Open task details" onPress={() => router.push({ pathname: '/(student)/task/[taskId]', params: { taskId: item.taskId! } })} /> : null}</View> : <Text style={[styles.helper, { color: theme.muted }]}>This offer is closed. No further action is needed.</Text>}
      </Card></View>)}{hasMoreHistory ? <AppButton title="Show 10 more" variant="secondary" onPress={() => setHistoryLimit((value) => value + 10)} /> : null}</>}
  </Screen>;
}

async function fetchAllPages<T>(fetchPage:(page:number,size:number)=>Promise<{content:T[];totalPages:number}>):Promise<T[]>{const first=await fetchPage(0,50);const values=[...first.content];for(let page=1;page<first.totalPages;page+=1)values.push(...(await fetchPage(page,50)).content);return values;}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  headingCopy: { flex: 1, gap: 4 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  description: { fontSize: 14, lineHeight: 21 },
  amount: { fontSize: 21, fontWeight: '800' },
  details: { gap: 8, padding: 11, borderWidth: 1, borderRadius: 11 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  detailText: { flex: 1, fontSize: 13, lineHeight: 19 },
  helper: { fontSize: 13, lineHeight: 19 },
  actions: { gap: 9 },
  counter: { gap: 10, marginTop: 5, padding: 14, borderTopWidth: 1 },
});
