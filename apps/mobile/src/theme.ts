import { useColorScheme } from 'react-native';

const light = {
  background: '#F6F7FA',
  surface: '#FFFFFF',
  subtle: '#F0F2F7',
  text: '#191B29',
  muted: '#697184',
  border: '#E2E6EF',
  borderStrong: '#CBD1DF',
  accent: '#6258B4',
  accentSoft: '#EEECFB',
  success: '#32683B',
  successSoft: '#E8F1E8',
  warning: '#805A19',
  warningSoft: '#F7F0DD',
  danger: '#A3413B',
  dangerSoft: '#F6E9E7',
  info: '#425B9A',
  infoSoft: '#E9EDF6',
  onAccent: '#FFFFFF',
  floatingBar: 'rgba(255,255,255,0.91)',
};

const dark: typeof light = {
  background: '#10121A',
  surface: '#1A1D27',
  subtle: '#232633',
  text: '#F5F5F5',
  muted: '#A9B0C0',
  border: '#303542',
  borderStrong: '#474D5D',
  accent: '#BBB0FF',
  accentSoft: '#34304E',
  success: '#9BC89A',
  successSoft: '#253527',
  warning: '#E4C47A',
  warningSoft: '#3A3321',
  danger: '#E8A09A',
  dangerSoft: '#3B2928',
  info: '#A9B9E3',
  infoSoft: '#293247',
  onAccent: '#19152B',
  floatingBar: 'rgba(26,29,39,0.92)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 22, xl: 28, xxl: 40 } as const;
export const radius = { small: 11, dialog: 16 } as const;
