import { useRef, useState } from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';
import { CheckCircle2, ChevronDown, MessageSquare } from 'lucide-react-native';
import { FEEDBACK_AREAS, type FeedbackArea, type FeedbackInput } from '@uniwork/api-contracts';
import { AppButton, Card, TextField } from '@/components/ui';
import { useTheme } from '@/theme';

export function feedbackWordCount(value: string) {
  return value.trim() ? value.trim().split(/\s+/u).length : 0;
}

export function PlatformFeedback({ onSubmit }: { onSubmit: (input: FeedbackInput) => Promise<void> }) {
  const theme = useTheme();
  const pending = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [areas, setAreas] = useState<FeedbackArea[]>([]);
  const [thoughts, setThoughts] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const tones = [theme.info, theme.warning, theme.success, theme.danger, theme.accent];
  const softTones = [theme.infoSoft, theme.warningSoft, theme.successSoft, theme.dangerSoft, theme.accentSoft];

  function toggleExpanded() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((value) => !value);
  }

  function toggleArea(value: FeedbackArea) {
    setAreas((current) => current.includes(value) ? current.filter((area) => area !== value) : [...current, value]);
    setError('');
    setSuccess(false);
  }

  function updateThoughts(value: string) {
    if (value.length > 4000 || feedbackWordCount(value) > 200) {
      setError('Your thoughts are limited to 200 words and 4,000 characters.');
      return;
    }
    setThoughts(value);
    setError('');
    setSuccess(false);
  }

  async function send() {
    if (pending.current) return;
    const clean = thoughts.trim();
    if (!areas.length && !clean) { setError('Select an improvement area or write your thoughts.'); return; }
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await onSubmit({ areas, thoughts: clean || null });
      setAreas([]);
      setThoughts('');
      setSuccess(true);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setExpanded(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Feedback could not be sent. Please try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <Card style={{ gap: 13 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse feedback form' : 'Expand feedback form'} accessibilityState={{ expanded }} onPress={toggleExpanded} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: theme.infoSoft, alignItems: 'center', justifyContent: 'center' }}><MessageSquare size={19} color={theme.info} /></View>
      <View style={{ flex: 1, gap: 3 }}><Text style={{ color: theme.text, fontSize: 16, fontWeight: '700' }}>Help Us Improve UniWorkSL</Text><Text style={{ color: theme.muted, fontSize: 12, lineHeight: 18 }}>Tell us what would make your experience better.</Text></View>
      <ChevronDown size={18} color={theme.muted} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
    </Pressable>
    {success ? <View accessibilityRole="text" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><CheckCircle2 size={17} color={theme.success} /><Text style={{ flex: 1, color: theme.success, fontSize: 12, fontWeight: '600' }}>Thank you! Your feedback helps us improve UniWorkSL.</Text></View> : null}
    {expanded ? <View style={{ gap: 15, paddingTop: 13, borderTopWidth: 1, borderTopColor: theme.border }}>
      <View style={{ gap: 9 }}><Text style={{ color: theme.text, fontSize: 13, fontWeight: '700' }}>What should we improve?</Text><Text style={{ color: theme.muted, fontSize: 12 }}>Select any that apply.</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FEEDBACK_AREAS.map((area, index) => {
        const selected = areas.includes(area.value);
        return <Pressable key={area.value} accessibilityRole="checkbox" accessibilityLabel={area.label} accessibilityState={{ checked: selected }} onPress={() => toggleArea(area.value)} style={{ minHeight: 37, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderRadius: 20, borderColor: selected ? tones[index % 5] : theme.border, backgroundColor: selected ? softTones[index % 5] : theme.surface }}><Text style={{ color: selected ? tones[index % 5] : theme.text, fontSize: 12, fontWeight: selected ? '700' : '500' }}>{area.label}</Text></Pressable>;
      })}</View></View>
      <TextField label="Your Thoughts (optional)" multiline maxLength={4000} value={thoughts} onChangeText={updateThoughts} helper={`${feedbackWordCount(thoughts)} / 200 words${feedbackWordCount(thoughts) >= 200 ? ' · Limit reached' : ''}`} style={{ minHeight: 116 }} />
      {error ? <Text accessibilityRole="alert" style={{ color: theme.danger, fontSize: 12, lineHeight: 18 }}>{error}</Text> : null}
      <AppButton title={saving ? 'Sending…' : 'Send Feedback'} loading={saving} onPress={() => void send()} />
    </View> : null}
  </Card>;
}
