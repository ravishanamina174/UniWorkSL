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
  action: '#244F4B',
  onAction: '#FFFFFF',
  onAccent: '#FFFFFF',
  floatingBar: 'rgba(255,255,255,0.91)',
};

const dark: typeof light = {
  background: '#101010',
  surface: '#1C1C1C',
  subtle: '#262626',
  text: '#F5F5F5',
  muted: '#B2B2B2',
  border: '#353535',
  borderStrong: '#505050',
  accent: '#BBB0FF',
  accentSoft: '#302D38',
  success: '#9BC89A',
  successSoft: '#253527',
  warning: '#E4C47A',
  warningSoft: '#3A3321',
  danger: '#E8A09A',
  dangerSoft: '#3B2928',
  info: '#A9B9E3',
  infoSoft: '#252D2C',
  action: '#A7D2C7',
  onAction: '#102622',
  onAccent: '#19152B',
  floatingBar: 'rgba(30,30,30,0.94)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 22, xl: 28, xxl: 40 } as const;
export const radius = { small: 11, dialog: 16 } as const;
