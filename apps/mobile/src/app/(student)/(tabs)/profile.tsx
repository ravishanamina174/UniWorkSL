import {MyReliability} from '@/components/reliability';
import { useAuth } from '@clerk/expo';
import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Award, CheckCircle2, ChevronDown, UserRound } from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import { STUDENT_CATEGORIES, type Achievement, type Availability, type Gender, type ProfessionalLanguage, type StudentProfessionalProfile, type StudentProfile } from '@uniwork/api-contracts';
import { AppButton, Card, ErrorState, LoadingState, Screen, ScreenHeader, SelectOption, TextField } from '@/components/ui';
import { useUniWorkApi } from '@/lib/use-api';
import { IdentitySection } from '@/components/identity-section';
import { PlatformFeedback } from '@/components/platform-feedback';
import { useTheme } from '@/theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const { api, error: configError } = useUniWorkApi();
  const { signOut } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [professional, setProfessional] = useState<StudentProfessionalProfile | null>(null);
  const [achievement, setAchievement] = useState<Achievement | null>(null);
  const [professionalOpen, setProfessionalOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(configError || '');
  const load = useCallback(async () => {
    if (!api) { setError(configError || 'API is not configured.'); setLoading(false); return; }
    try { setError(''); const [base, worker, earned] = await Promise.all([api.getProfile(), api.getProfessionalProfile(), api.getAchievement()]); setProfile(base); setProfessional(worker); setAchievement(earned); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load your profile.'); }
    finally { setLoading(false); }
  }, [api, configError]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  if (loading) return <LoadingState label="Loading your profile…" />;
  if (!profile) return <Screen floatingTabs keyboardAware><ScreenHeader title="Your profile" /><ErrorState message={error} onRetry={load} /></Screen>;
  const edit = (key: keyof StudentProfile, label: string, keyboardType?: 'default' | 'phone-pad' | 'numeric') => <TextField key={key} label={label} defaultValue={String(profile[key] ?? '')} keyboardType={keyboardType} onChangeText={(value) => setProfile((old) => old ? { ...old, [key]: key === 'age' ? Number(value) : value } : old)} />;
  const genders: { value: Gender; label: string }[] = [{ value: 'FEMALE', label: 'Female' }, { value: 'MALE', label: 'Male' }, { value: 'OTHER', label: 'Other' }, { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' }];
  async function save() {
    if (!api) return;
    setSaving(true);
    try { setProfile(await api.saveProfile({ fullName: profile!.fullName, age: profile!.age, gender: profile!.gender, address: profile!.address, phoneNumber: profile!.phoneNumber, nic: profile!.nic, university: profile!.university, faculty: profile!.faculty, primaryCategory: profile!.primaryCategory })); if (professional) await api.saveProfessionalProfile(professional); Alert.alert('Profile saved', 'Your Student profile was updated.'); }
    catch (cause) { Alert.alert('Could not save profile', cause instanceof Error ? cause.message : 'Try again.'); }
    finally { setSaving(false); }
  }
  async function choosePhoto() {
    if (!api) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.82, exif: false, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 5_000_000) { Alert.alert('Image is too large', 'Choose a profile picture under 5 MB.'); return; }
    try { await api.uploadProfileImage({ uri: asset.uri, fileName: asset.fileName, mimeType: asset.mimeType }); await load(); }
    catch (cause) { Alert.alert('Could not update picture', cause instanceof Error ? cause.message : 'Try again.'); }
  }
  async function removePhoto() { if (!api || !profile?.profileImageUrl) return; try { await api.removeProfileImage(); await load(); } catch (cause) { Alert.alert('Could not remove picture', cause instanceof Error ? cause.message : 'Try again.'); } }
  return <Screen floatingTabs keyboardAware><ScreenHeader title="Your profile" subtitle="Keep your Student details up to date." />
    <MyReliability/><Card style={{ gap: 10 }}><Text style={{ color: theme.text, fontSize: 16, fontWeight: '700' }}>Your achievements</Text><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Award size={18} color={achievement?.achievement === 'New Member' ? theme.muted : theme.warning} /><Text style={{ color: achievement?.achievement === 'New Member' ? theme.muted : theme.warning, fontWeight: '700' }}>{achievement?.completedTasks ?? 0} completed tasks · {achievement?.achievement ?? 'New Member'}</Text></View><AppButton title="Open Task Calendar" variant="secondary" onPress={() => router.push('../calendar')} /></Card>
    <Card style={{ backgroundColor: theme.subtle, borderColor: theme.border }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}><View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{profile.profileImageUrl ? <Image source={{ uri: profile.profileImageUrl }} style={{ width: 64, height: 64 }} /> : <UserRound size={27} color={theme.accent} />}</View><View style={{ flex: 1, gap: 3 }}><Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>{profile.fullName || 'Student profile'}</Text><Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12 }}>{profile.university || 'Add your university and skills'}</Text></View></View><View style={{ flexDirection: 'row', gap: 8 }}><AppButton title={profile.profileImageUrl ? 'Replace picture' : 'Add picture'} size="small" variant="secondary" onPress={() => void choosePhoto()} />{profile.profileImageUrl ? <AppButton title="Remove" size="small" variant="quiet" onPress={() => void removePhoto()} /> : null}</View>{profile.verificationStatus === 'VERIFIED' ? <View accessibilityRole="text" style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.successSoft, borderWidth: 1, borderColor: theme.success }}><CheckCircle2 size={17} color={theme.success} /><Text style={{ color: theme.success, fontSize: 13, fontWeight: '700' }}>NIC Verified</Text></View> : null}</Card>
    <Card><View style={{ gap: 12 }}>{edit('fullName', 'Full name')}{edit('age', 'Age', 'numeric')}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{genders.map((item) => <SelectOption key={item.value} label={item.label} value={item.value} selected={profile.gender === item.value} onSelect={(gender) => setProfile((old) => old ? { ...old, gender } : old)} />)}</View>{edit('address', 'Address')}{edit('phoneNumber', 'Phone number', 'phone-pad')}{profile.verificationStatus === 'VERIFIED' || profile.verificationStatus === 'MANUAL_REVIEW_PENDING' ? <Text style={{ color: theme.text }}>{profile.verificationStatus === 'VERIFIED' ? 'NIC Reviewed' : 'NIC review pending'} · ••••••••{profile.nic.slice(-4)}. This number is locked.</Text> : edit('nic', 'National identity number')}{edit('university', 'University')}{edit('faculty', 'Faculty')}<View style={{ gap: 8 }}><Pressable accessibilityRole="button" accessibilityLabel="Choose primary category" accessibilityState={{ expanded: categoriesOpen }} onPress={() => setCategoriesOpen((open) => !open)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 }}><View style={{ flex: 1 }}><Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>Primary category</Text><Text style={{ color: theme.muted, fontSize: 12, lineHeight: 18 }}>{STUDENT_CATEGORIES.find((item) => item.value === profile.primaryCategory)?.label || 'Choose a category'} · visible to Task Posters</Text></View><ChevronDown size={19} color={theme.accent} style={{ transform: [{ rotate: categoriesOpen ? '180deg' : '0deg' }] }} /></Pressable>{categoriesOpen ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{STUDENT_CATEGORIES.map((item) => <SelectOption key={item.value} label={item.label} value={item.value} selected={profile.primaryCategory === item.value} onSelect={(value) => { setProfile((old) => old ? { ...old, primaryCategory: value } : old); setCategoriesOpen(false); }} />)}</View> : null}</View></View>
      <AppButton title="Save profile" loading={saving} onPress={() => void save()} /></Card>
    {api ? <IdentitySection api={api} initialStatus={profile.verificationStatus} onReviewed={() => void load()} /> : null}
    {professional ? <Card><Pressable accessibilityRole="button" accessibilityState={{ expanded: professionalOpen }} onPress={() => setProfessionalOpen((open) => !open)}><Text style={{ color: theme.text, fontSize: 17, fontWeight: '600' }}>{professionalOpen ? '⌄' : '›'} Professional Worker Profile</Text></Pressable>{professionalOpen ? <View style={{ gap: 12, marginTop: 12 }}><Text style={{ color: theme.muted, fontSize: 13 }}>Optional professional details help Task Posters discover you. Your home address, phone, NIC, age, and gender are never shared.</Text><TextField label="Professional summary" multiline maxLength={1200} value={professional.professionalSummary ?? ''} helper={`${wordCount(professional.professionalSummary ?? '')}/120 words`} onChangeText={(value) => setProfessional({ ...professional, professionalSummary: value })} /><TextField label="Primary location" value={professional.primaryLocation ?? ''} onChangeText={(value) => setProfessional({ ...professional, primaryLocation: value })} /><TextField label="Secondary location" value={professional.secondaryLocation ?? ''} onChangeText={(value) => setProfessional({ ...professional, secondaryLocation: value })} /><TextField label="Skills (one per line)" multiline value={professional.skills.join('\n')} onChangeText={(value) => setProfessional({ ...professional, skills: value.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 20) })} /><Text style={{ color: theme.text, fontSize: 14, fontWeight: '600' }}>Availability</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{availabilityOptions.map((value) => <SelectOption key={value} label={format(value)} value={value} selected={professional.availability.includes(value)} onSelect={() => setProfessional({ ...professional, availability: toggle(professional.availability, value) })} />)}</View><Text style={{ color: theme.text, fontSize: 14, fontWeight: '600' }}>Languages spoken</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{languageOptions.map((value) => <SelectOption key={value} label={format(value)} value={value} selected={professional.languages.includes(value)} onSelect={() => setProfessional({ ...professional, languages: toggle(professional.languages, value) })} />)}</View><Text style={{ color: theme.text, fontSize: 14, fontWeight: '600' }}>Allow Task Posters to find my professional profile in Student Categories.</Text><SelectOption label={professional.discoverable ? 'Discoverable: On' : 'Discoverable: Off'} value="discoverable" selected={professional.discoverable} onSelect={() => setProfessional({ ...professional, discoverable: !professional.discoverable })} /><AppButton title="Save profile changes" loading={saving} onPress={() => void save()} /></View> : null}</Card> : null}
    <Card><ScreenHeader compact title="Privacy" subtitle="Your profile details are sent to the UniWork API and are not stored as a local app profile." /></Card>
    {api ? <PlatformFeedback onSubmit={(input) => api.submitFeedback(input)} /> : null}
    <AppButton title="Sign out" variant="secondary" onPress={() => Alert.alert('Sign out?', 'You can sign in again anytime.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: async () => { await signOut(); router.replace('/sign-in'); } }])} />
  </Screen>;
}

const availabilityOptions: Availability[] = ['WEEKENDS', 'WEEKDAYS', 'EVERY_DAY', 'AFTER_5_PM', 'HOLIDAY_FULL_TIME'];
const languageOptions: ProfessionalLanguage[] = ['SINHALA', 'ENGLISH', 'TAMIL'];
function toggle<T>(values: T[], value: T) { return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]; }
function format(value: string) { return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase()); }
function wordCount(value: string) { return value.trim() ? value.trim().split(/\s+/).length : 0; }
