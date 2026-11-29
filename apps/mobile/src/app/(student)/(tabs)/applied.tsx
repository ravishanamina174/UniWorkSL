import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { StudentTaskApplication, StudentTaskExecution } from '@uniwork/api-contracts';
import { AppButton, Card, EmptyState, ErrorState, LoadingState, Screen, ScreenHeader, SectionTitle, StatusPill, formatDate } from '@/components/ui';
import { useUniWorkApi } from '@/lib/use-api';
import { useTheme } from '@/theme';
import { groupRows, type AppliedRow } from '@/lib/applied-task-organization';
import { fetchHistoryWindow } from '@/lib/history-pagination';

const statusFilters = ['ALL', 'PENDING', 'ACCEPTED', 'STARTED', 'COMPLETED', 'REJECTED', 'WITHDRAWN'] as const;
type FilterStatus = typeof statusFilters[number];

export default function AppliedTasksScreen() {
  const { api, error: configError } = useUniWorkApi();
  const router = useRouter();
  const theme = useTheme();
  const [applications, setApplications] = useState<StudentTaskApplication[]>([]);
  const [active, setActive] = useState<StudentTaskExecution[]>([]);
  const [history, setHistory] = useState<StudentTaskExecution[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(configError || '');
  const [historyLimit, setHistoryLimit] = useState(3);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);

  const load = useCallback(async () => {
    if (!api) { setError(configError || 'The UniWork API is not configured.'); setLoading(false); setRefreshing(false); return; }
    setError('');
    try {
      const [pending, rejected, withdrawn, ongoing, completed] = await Promise.all([
        fetchAll((page) => api.listApplications(page, 50, 'PENDING')),
        fetchHistoryWindow((page,size) => api.listApplications(page,size,'REJECTED'),historyLimit),
        fetchHistoryWindow((page,size) => api.listApplications(page,size,'WITHDRAWN'),historyLimit),
        fetchAll((page) => api.listAcceptedTasks(page)),
        fetchHistoryWindow((page,size) => api.listHistory(page,size),historyLimit),
      ]);
      setApplications([...pending, ...rejected.content, ...withdrawn.content]);
      setActive(ongoing);
      setHistory(completed.content);
      setHasMoreHistory(rejected.totalElements + withdrawn.totalElements + completed.totalElements > rejected.content.length + withdrawn.content.length + completed.content.length);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load your applications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, configError, historyLimit]);

  useEffect(() => { void load(); const timer=setInterval(()=>{if(AppState.currentState==='active')void load();},30000); const sub=AppState.addEventListener('change',state=>{if(state==='active')void load();}); return()=>{clearInterval(timer);sub.remove();}; }, [load]);

  const rows = useMemo(() => makeRows(applications, active, history), [applications, active, history]);
  const visibleRows = filter === 'ALL' ? rows : rows.filter((row) => row.status === filter);
  const groups = groupRows(visibleRows);
  const activeRows = groups.active;
  const historyRows = groups.history.slice(0, historyLimit);

  function withdraw(applicationId: string, title: string) {
    Alert.alert('Withdraw application?', `Withdraw your application for “${title}”?`, [
      { text: 'Keep application', style: 'cancel' },
      { text: 'Withdraw', style: 'destructive', onPress: async () => {
        if (!api) return;
        try { await api.withdrawApplication(applicationId); await load(); }
        catch (cause) { Alert.alert('Could not withdraw', cause instanceof Error ? cause.message : 'Try again.'); }
      } },
    ]);
  }
  function renderRow(row: AppliedRow) { return <Card key={`${row.source}-${row.id}`} style={{ gap: 9 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}><Text style={{ flex: 1, color: theme.text, fontSize: 16, lineHeight: 21, fontWeight: '700' }}>{row.title}</Text><StatusPill status={row.status} /></View><Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>{row.detail}</Text>{row.date ? <Text style={{ color: theme.muted, fontSize: 12 }}>{formatDate(row.date)}</Text> : null}{row.status === 'ACCEPTED' ? <AppButton title="Start task" onPress={() => router.push({ pathname: '/(student)/tasks/[taskId]/start', params: { taskId: row.taskId } })} /> : null}{row.status === 'STARTED' ? <AppButton title="Report completion" onPress={() => router.push({ pathname: '/(student)/tasks/[taskId]/complete', params: { taskId: row.taskId } })} /> : null}<AppButton title="View task details" size="small" variant="secondary" onPress={() => router.push({ pathname: '/(student)/task/[taskId]', params: { taskId: row.taskId } })} />{row.source === 'application' && row.status === 'PENDING' ? <AppButton title="Withdraw application" size="small" variant="quiet" onPress={() => withdraw(row.id, row.title)} /> : null}{row.status === 'COMPLETED' ? <AppButton title="Review task" size="small" variant="secondary" onPress={() => router.push({ pathname: '/(student)/tasks/[taskId]/review', params: { taskId: row.taskId } })} /> : null}{row.status === 'COMPLETED' ? <AppButton title="Safety sharing status" size="small" variant="quiet" onPress={() => router.push({ pathname: '/(student)/tasks/[taskId]/complete', params: { taskId: row.taskId } })} /> : null}{row.status === 'COMPLETED' ? <AppButton title="Report a safety or payment issue" size="small" variant="quiet" onPress={() => router.push({ pathname: '/(student)/tasks/[taskId]/report', params: { taskId: row.taskId } })} /> : null}{row.status === 'COMPLETED' ? <AppButton title="Report a payment issue" size="small" variant="quiet" onPress={() => router.push({ pathname: '/(student)/tasks/[taskId]/payment-dispute', params: { taskId: row.taskId } })} /> : null}</Card>; }

  return (
    <Screen floatingTabs refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }}>
      <ScreenHeader title="Applied tasks" subtitle="Track applications and accepted work in one place." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16, paddingVertical: 2 }}>
        {statusFilters.map((status) => (
          <Pressable key={status} accessibilityRole="radio" accessibilityState={{ checked: filter === status }} onPress={() => setFilter(status)} style={{ minHeight: 38, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: filter === status ? theme.accent : theme.border, backgroundColor: filter === status ? theme.accentSoft : theme.surface }}>
            <Text style={{ color: filter === status ? theme.accent : theme.muted, fontSize: 12, fontWeight: '600' }}>{status === 'ALL' ? 'All' : titleCase(status)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading ? <LoadingState label="Loading your tasks…" /> : error ? <ErrorState message={error} onRetry={load} /> : <>{activeRows.length ? <><SectionTitle>Active tasks &amp; offers ({activeRows.length})</SectionTitle>{activeRows.map(renderRow)}</> : <EmptyState title="No active tasks or offers" detail="Pending applications and ongoing tasks will appear here." />}{historyRows.length ? <><SectionTitle>History ({historyRows.length})</SectionTitle>{historyRows.map(renderRow)}{hasMoreHistory ? <AppButton title="Show 10 more" variant="secondary" onPress={() => setHistoryLimit((value) => value + 10)} /> : null}</> : null}</>}
    </Screen>
  );
}

async function fetchAll<T>(fetchPage: (page: number) => Promise<{ content: T[]; totalPages: number }>): Promise<T[]> {
  const first = await fetchPage(0);
  const items = [...first.content];
  for (let page = 1; page < first.totalPages; page += 1) {
    const result = await fetchPage(page);
    items.push(...result.content);
  }
  return items;
}

function makeRows(applications: StudentTaskApplication[], active: StudentTaskExecution[], history: StudentTaskExecution[]): AppliedRow[] {
  const executionRows = [...active, ...history].map((execution) => ({
    id: execution.taskId,
    taskId: execution.taskId,
    title: execution.title,
    status: execution.status === 'ONGOING' ? 'STARTED' : execution.status,
    date: execution.completedAt || execution.startedAt || execution.startRequestedAt || '',
    detail: execution.paymentReceived === false ? 'Completed; payment is still unresolved.' : 'Accepted task progress',
    source: 'execution' as const,
  }));
  const executionIds = new Set(executionRows.map((row) => row.taskId));
  const applicationRows = applications.filter((application) => !(application.status === 'ACCEPTED' && executionIds.has(application.taskId))).map((application) => ({
    id: application.applicationId,
    taskId: application.taskId,
    title: application.taskTitle,
    status: application.status,
    date: application.submittedAt,
    detail: application.status === 'PENDING' ? 'Waiting for the Task Poster to review your application.' : `Application ${application.status.toLowerCase()}.`,
    source: 'application' as const,
  }));
  return [...executionRows, ...applicationRows].sort((left, right) => right.date.localeCompare(left.date));
}

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

