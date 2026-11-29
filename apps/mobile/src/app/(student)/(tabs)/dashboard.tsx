import { useRouter } from 'expo-router';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ArrowRight, Bell, CheckCircle2, Compass, Handshake, ShieldCheck, Sparkles } from 'lucide-react-native';
import { AppButton, Card, Screen } from '@/components/ui';
import { Wordmark } from '@/components/brand';
import { useTheme } from '@/theme';

const steps = [
  { number: '01', title: 'Discover', detail: 'Find local work that fits your skills and schedule.', icon: Compass },
  { number: '02', title: 'Apply', detail: 'Introduce yourself to a Task Poster.', icon: Handshake },
  { number: '03', title: 'Complete', detail: 'Coordinate the work and confirm completion.', icon: CheckCircle2 },
];

export default function StudentDashboard() {
  const theme = useTheme();
  const router = useRouter();
  return <Screen floatingTabs>
    <View style={{ alignItems: 'flex-end' }}><AppButton title="Notifications" size="small" variant="secondary" icon={Bell} onPress={() => router.push('/(student)/notifications')} /></View>
    <ImageBackground source={require('../../../../assets/images/hero.png')} imageStyle={styles.heroImage} style={styles.hero} resizeMode="cover">
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%"><Defs><LinearGradient id="heroShade" x1="0%" y1="0%" x2="0%" y2="100%"><Stop offset="0" stopColor="#101421" stopOpacity="0.12" /><Stop offset="0.48" stopColor="#101421" stopOpacity="0.62" /><Stop offset="1" stopColor="#101421" stopOpacity="0.96" /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#heroShade)" /></Svg>
      <View style={styles.heroContent}><Wordmark inverse /><View style={styles.heroCopyBlock}><Text style={styles.heroEyebrow}>LOCAL WORK · REAL POSSIBILITIES</Text><Text style={styles.heroTitle}>Make your next move count.</Text><Text style={styles.heroCopy}>Find flexible tasks nearby and turn your everyday skills into opportunity.</Text></View><AppButton title="Explore marketplace" icon={ArrowRight} onPress={() => router.push('/(student)/(tabs)/marketplace')} /></View>
    </ImageBackground>
    <View style={styles.sectionHeading}><View><Text style={[styles.eyebrow, { color: theme.accent }]}>YOUR JOURNEY</Text><Text style={[styles.title, { color: theme.text }]}>Three simple steps</Text></View><Sparkles size={21} color={theme.accent} /></View>
    <Card style={{ paddingVertical: 4 }}>{steps.map(({ number, title, detail, icon: Icon }, index) => <View key={number} style={[styles.step, index < steps.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }]}><View style={[styles.iconBox, { backgroundColor: theme.subtle }]}><Icon size={19} color={index === 0 ? theme.info : index === 1 ? theme.warning : theme.success} /></View><View style={styles.flex}><Text style={[styles.stepTitle, { color: theme.text }]}>{title} <Text style={{ color: theme.muted, fontWeight: '500' }}>/ {number}</Text></Text><Text style={[styles.stepDetail, { color: theme.muted }]}>{detail}</Text></View></View>)}</Card>
    <Card style={{ backgroundColor: theme.surface, borderColor: theme.border }}><View style={styles.safetyRow}><ShieldCheck size={22} color={theme.info} /><View style={styles.flex}><Text style={[styles.safetyTitle, { color: theme.text }]}>Stay clear and connected</Text><Text style={[styles.safetyCopy, { color: theme.muted }]}>Confirm task details, use the start code in person, and share a SafeTask guardian link when you choose.</Text></View></View></Card>
    <Text style={[styles.paymentNote, { color: theme.muted }]}>Payments are arranged directly with Task Posters. UniWork does not handle or protect them.</Text>
  </Screen>;
}

const styles = StyleSheet.create({
  hero: { minHeight: 338, justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 20 },
  heroImage: { borderRadius: 20 },
  heroContent: { minHeight: 338, justifyContent: 'space-between', padding: 22, gap: 19 },
  heroCopyBlock: { gap: 9 },
  heroEyebrow: { color: '#D9D4FF', fontSize: 10, letterSpacing: 1.5, fontWeight: '800' },
  heroTitle: { color: '#FFFFFF', fontSize: 34, lineHeight: 37, fontWeight: '800', letterSpacing: -1.3, maxWidth: 300 },
  heroCopy: { color: '#F1F1F5', fontSize: 14, lineHeight: 20, maxWidth: 310 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 5 },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '700', letterSpacing: -0.6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  iconBox: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  stepTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  stepDetail: { fontSize: 12, lineHeight: 18 },
  safetyRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  safetyTitle: { fontSize: 15, fontWeight: '700', marginBottom: 5 },
  safetyCopy: { fontSize: 12, lineHeight: 18 },
  paymentNote: { fontSize: 11, lineHeight: 17, paddingHorizontal: 3 },
});
