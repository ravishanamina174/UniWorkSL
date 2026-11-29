import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleAlert, Inbox, MapPin } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { Task, TaskStatus } from '@uniwork/api-contracts';
import { radius, spacing, useTheme } from '@/theme';

export function Screen({ children, scroll = true, refreshing, onRefresh, keyboardAware = false, floatingTabs = false }: { children: ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; keyboardAware?: boolean; floatingTabs?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const contentStyle = [styles.screenContent, floatingTabs && { paddingBottom: Math.max(insets.bottom, 12) + 96 }];
  const content = scroll ? <ScrollView style={styles.safe} contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={keyboardAware && Platform.OS === 'ios'} refreshControl={onRefresh ? <RefreshControl refreshing={refreshing || false} onRefresh={onRefresh} tintColor={theme.accent} /> : undefined}>{children}</ScrollView> : <View style={contentStyle}>{children}</View>;
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'left', 'right']}>
      {keyboardAware ? <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{content}</KeyboardAvoidingView> : content}
    </SafeAreaView>
  );
}

export function ScreenHeader({ title, subtitle, trailing, compact = false }: { title: string; subtitle?: string; trailing?: ReactNode; compact?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <Text accessibilityRole="header" style={[compact ? styles.compactHeading : styles.heading, { color: theme.text }]}>{title}</Text>
        {subtitle ? <Text style={[compact ? styles.compactSubtitle : styles.subtitle, { color: theme.muted }]}>{subtitle}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>{children}</View>;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon: Icon,
  accessibilityLabel,
  size = 'default',
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'quiet';
  disabled?: boolean;
  loading?: boolean;
  icon?: LucideIcon;
  accessibilityLabel?: string;
  size?: 'default' | 'small';
}) {
  const theme = useTheme();
  const colors = {
    primary: { backgroundColor: theme.accent, borderColor: theme.accent, color: theme.onAccent },
    secondary: { backgroundColor: theme.surface, borderColor: theme.borderStrong, color: theme.text },
    danger: { backgroundColor: theme.dangerSoft, borderColor: theme.dangerSoft, color: theme.danger },
    quiet: { backgroundColor: 'transparent', borderColor: 'transparent', color: theme.accent },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, size === 'small' && styles.buttonSmall, colors, (pressed || disabled) && styles.buttonPressed]}
    >
      {loading ? <ActivityIndicator color={colors.color} /> : Icon ? <Icon size={size === 'small' ? 16 : 18} color={colors.color} /> : null}
      <Text style={[styles.buttonText, size === 'small' && styles.buttonTextSmall, { color: colors.color }]}>{title}</Text>
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  helper,
  style,
  ...props
}: Omit<ComponentProps<typeof TextInput>, 'style'> & { label: string; error?: string; helper?: string; style?: object }) {
  const theme = useTheme();
  return (
    <View style={[styles.fieldWrap, style]}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.muted}
        selectionColor={theme.accent}
        {...props}
        style={[styles.input, { backgroundColor: theme.surface, borderColor: error ? theme.danger : theme.borderStrong, color: theme.text }, props.multiline && styles.multiline]}
      />
      {error ? <Text accessibilityRole="alert" style={[styles.helper, { color: theme.danger }]}>{error}</Text> : helper ? <Text style={[styles.helper, { color: theme.muted }]}>{helper}</Text> : null}
    </View>
  );
}

export function SelectOption<T extends string>({ label, value, selected, onSelect }: { label: string; value: T; selected: boolean; onSelect: (value: T) => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={() => onSelect(value)}
      style={[styles.option, { backgroundColor: selected ? theme.accentSoft : theme.surface, borderColor: selected ? theme.accent : theme.border }]}
    >
      <Text style={{ color: selected ? theme.accent : theme.text, fontSize: 13, fontWeight: selected ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

export function StatusPill({ status }: { status: string }) {
  const theme = useTheme();
  const palette = statusPalette(status, theme);
  return <View style={[styles.pill, { backgroundColor: palette.background, borderColor: palette.text + '44' }]}><Text style={{ color: palette.text, fontSize: 11, fontWeight: '700' }}>{formatStatus(status)}</Text></View>;
}

export function SkillBadges({ skills }: { skills: string[] }) {
  const theme = useTheme();
  if (!skills.length) return null;
  return <View style={styles.wrap}>{skills.slice(0, 4).map((skill) => <View key={skill} style={[styles.skill, { backgroundColor: theme.subtle, borderColor: theme.border }]}><Text style={{ color: theme.muted, fontSize: 12 }}>{skill}</Text></View>)}</View>;
}

export function TaskCard({ task, onPress, applied }: { task: Task; onPress: () => void; applied?: boolean }) {
  const theme = useTheme();
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const canExpand = task.description.length > 140;
  return (
    <Card style={styles.taskCard}>
        <View style={styles.taskDateRow}>
          <Text style={[styles.taskDate, { color: theme.muted }]}>{formatDate(task.taskDateTime)}</Text>
          {applied ? <StatusPill status="APPLIED" /> : null}
        </View>
        <Text style={[styles.cardTitle, styles.taskTitle, { color: theme.text }]}>{task.title}</Text>
        <Text style={[styles.amount, { color: theme.accent }]}>LKR {Number(task.amountLkr).toLocaleString('en-LK')}</Text>
        <View style={[styles.taskLocation, { backgroundColor: theme.accentSoft }]}>
          <MapPin size={14} color={theme.accent} />
          <Text numberOfLines={2} style={[styles.meta, styles.taskLocationText, { color: theme.text }]}>{task.locationAddress}</Text>
        </View>
        <Text numberOfLines={descriptionExpanded ? undefined : 3} style={[styles.body, { color: theme.muted }]}>{task.description}</Text>
        {canExpand ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: descriptionExpanded }} onPress={() => setDescriptionExpanded((expanded) => !expanded)} hitSlop={6}>
          <Text style={[styles.expandLink, { color: theme.text }]}>{descriptionExpanded ? 'See less' : 'See more'}</Text>
        </Pressable> : null}
        <SkillBadges skills={task.requiredSkills || []} />
        <Pressable accessibilityRole="button" accessibilityLabel={`View ${task.title}`} onPress={onPress} style={({ pressed }) => [styles.taskAction, { borderColor: theme.accent, backgroundColor: pressed ? theme.accent : theme.surface }]}>
          {({ pressed }) => <><Text style={[styles.link, { color: pressed ? theme.onAccent : theme.text }]}>View task details</Text><Text style={{ color: pressed ? theme.onAccent : theme.accent, fontSize: 18 }}>→</Text></>}
        </Pressable>
    </Card>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  const theme = useTheme();
  return <View accessibilityRole="progressbar" style={[styles.state, { borderColor: theme.border, backgroundColor: theme.surface }]}><ActivityIndicator size="large" color={theme.accent} /><Text style={[styles.stateText, { color: theme.muted }]}>{label}</Text></View>;
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.state, { borderColor: theme.border, backgroundColor: theme.surface }]}><View style={[styles.stateIcon, { backgroundColor: theme.accentSoft }]}><Inbox size={24} color={theme.accent} /></View><Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text><Text style={[styles.body, { color: theme.muted, textAlign: 'center' }]}>{detail}</Text>{action}</View>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const theme = useTheme();
  return <View style={[styles.state, { borderColor: theme.border, backgroundColor: theme.surface }]}><View style={[styles.stateIcon, { backgroundColor: theme.dangerSoft }]}><CircleAlert size={24} color={theme.danger} /></View><Text accessibilityRole="alert" style={[styles.body, { color: theme.danger, textAlign: 'center' }]}>{message}</Text>{onRetry ? <AppButton title="Try again" onPress={onRetry} variant="secondary" /> : null}</View>;
}

export function SectionTitle({ children }: { children: string }) {
  const theme = useTheme();
  return <Text accessibilityRole="header" style={[styles.sectionTitle, { color: theme.text }]}>{children}</Text>;
}

export function taskStatusLabel(status: TaskStatus): string {
  return formatStatus(status);
}

function statusPalette(status: string, theme: ReturnType<typeof useTheme>) {
  if (['COMPLETED', 'STARTED', 'VERIFIED'].includes(status)) return { background: theme.successSoft, text: theme.success };
  if (['REJECTED', 'CANCELLED', 'WITHDRAWN', 'FAILED'].includes(status)) return { background: theme.dangerSoft, text: theme.danger };
  if (['PENDING', 'PIN_PENDING', 'ACCEPTED', 'ONGOING'].includes(status)) return { background: theme.warningSoft, text: theme.warning };
  return { background: theme.infoSoft, text: theme.info };
}

export function formatStatus(status: string): string {
  return status.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.replace('T', ' ');
  return new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screenContent: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: spacing.xxl, gap: 16, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.xs },
  headerCopy: { flex: 1, gap: spacing.xs },
  heading: { fontSize: 29, lineHeight: 34, fontWeight: '800', letterSpacing: -0.9 },
  compactHeading: { fontSize: 17, lineHeight: 22, fontWeight: '700', letterSpacing: -0.2 },
  subtitle: { fontSize: 14, lineHeight: 21 },
  compactSubtitle: { fontSize: 12, lineHeight: 18 },
  card: { borderWidth: 1, borderRadius: radius.dialog, padding: 17, gap: 10, shadowColor: '#10132B', shadowOpacity: 0.035, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 21 },
  button: { minHeight: 48, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1, borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  buttonSmall: { minHeight: 40, paddingHorizontal: 12, paddingVertical: 7 },
  buttonText: { fontSize: 14, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  buttonTextSmall: { fontSize: 12 },
  buttonPressed: { opacity: 0.66 },
  fieldWrap: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: '600' },
  input: { minHeight: 49, borderWidth: 1, borderRadius: radius.small, paddingHorizontal: 13, paddingVertical: 11, fontSize: 16 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  helper: { fontSize: 13, lineHeight: 19 },
  option: { minHeight: 39, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 10, borderWidth: 1 },
  pill: { minHeight: 26, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 9, borderRadius: 8, borderWidth: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  skill: { borderWidth: 1, borderRadius: radius.small, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  taskCard: { gap: 11, borderRadius: radius.dialog, padding: spacing.md },
  taskDateRow: { minHeight: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  taskDate: { fontSize: 12, textAlign: 'right', flex: 1 },
  taskTitle: { fontSize: 18, lineHeight: 24 },
  taskLocation: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.small },
  taskLocationText: { flex: 1, lineHeight: 17 },
  taskAction: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginTop: 2, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radius.small },
  expandLink: { fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  amount: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, lineHeight: 18, flexShrink: 1 },
  link: { fontSize: 14, fontWeight: '600' },
  state: { minHeight: 184, alignItems: 'center', justifyContent: 'center', gap: 10, padding: spacing.lg, borderWidth: 1, borderRadius: radius.dialog },
  stateIcon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, marginBottom: 2 },
  stateText: { fontSize: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '600', marginTop: spacing.xs },
});
