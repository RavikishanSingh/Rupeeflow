import React, { createContext, useContext } from 'react';
import { ThemeMode } from '../domain/types';

export interface ColorPalette {
  mode: ThemeMode;
  canvas: string;
  bgBase: string;
  orbA: string;
  orbB: string;
  orbC: string;
  orbD: string;
  surface: string;
  glassFill: string;
  glassStrong: string;
  glassSubtle: string;
  glassBorder: string;
  glassBorderInner: string;
  glassSheen: string;
  glassShadow: string;
  surfaceAlt: string;
  surfaceOverlay: string;
  primary: string;
  primaryMid: string;
  primarySoft: string;
  primaryGlow: string;
  primaryText: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  positive: string;
  positiveBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  infoBg: string;
  tabBar: string;
  tabDockBorder: string;
  tabPillActive: string;
  heroBg: string;
  heroGlass: string;
  heroSubtext: string;
  heroPillBg: string;
  heroPillText: string;
  sheetBg: string;
}

export const LIGHT_PALETTE: ColorPalette = {
  mode: 'light',
  canvas: '#EDF3F0',
  bgBase: '#EDF3F0',
  orbA: '#8FE3B8',
  orbB: '#B2E2F8',
  orbC: '#FFE0B2',
  orbD: '#C7E8D8',
  surface: 'rgba(255, 255, 255, 0.84)',
  glassFill: 'rgba(255, 255, 255, 0.78)',
  glassStrong: 'rgba(255, 255, 255, 0.92)',
  glassSubtle: 'rgba(255, 255, 255, 0.56)',
  glassBorder: 'rgba(255, 255, 255, 0.94)',
  glassBorderInner: 'rgba(18, 56, 41, 0.08)',
  glassSheen: 'rgba(255, 255, 255, 1)',
  glassShadow: '#0F2E22',
  surfaceAlt: 'rgba(255, 255, 255, 0.64)',
  surfaceOverlay: 'rgba(10, 26, 19, 0.42)',
  primary: '#144231',
  primaryMid: '#236B4F',
  primarySoft: 'rgba(28, 128, 88, 0.13)',
  primaryGlow: 'rgba(46, 168, 118, 0.28)',
  primaryText: '#FFFFFF',
  text: '#0F1F18',
  textSecondary: '#3C5248',
  textMuted: '#657A70',
  border: 'rgba(20, 66, 49, 0.09)',
  borderStrong: 'rgba(20, 66, 49, 0.18)',
  positive: '#0E6B46',
  positiveBg: 'rgba(22, 152, 100, 0.13)',
  warning: '#9A4E04',
  warningBg: 'rgba(245, 158, 11, 0.15)',
  danger: '#B42318',
  dangerBg: 'rgba(220, 38, 38, 0.11)',
  info: '#1D4ED8',
  infoBg: 'rgba(37, 99, 235, 0.11)',
  tabBar: 'rgba(255, 255, 255, 0.90)',
  tabDockBorder: 'rgba(255, 255, 255, 0.96)',
  tabPillActive: 'rgba(20, 66, 49, 0.11)',
  heroBg: '#123D2D',
  heroGlass: 'rgba(255, 255, 255, 0.14)',
  heroSubtext: '#C6EBDA',
  heroPillBg: 'rgba(255, 255, 255, 0.18)',
  heroPillText: '#FFFFFF',
  sheetBg: '#F3F7F5',
};

export const DARK_PALETTE: ColorPalette = {
  mode: 'dark',
  canvas: '#07110D',
  bgBase: '#060F0B',
  orbA: '#136043',
  orbB: '#0D4B5E',
  orbC: '#3B4220',
  orbD: '#0B3B2A',
  surface: 'rgba(21, 37, 30, 0.82)',
  glassFill: 'rgba(20, 36, 29, 0.78)',
  glassStrong: 'rgba(25, 45, 36, 0.92)',
  glassSubtle: 'rgba(255, 255, 255, 0.08)',
  glassBorder: 'rgba(255, 255, 255, 0.16)',
  glassBorderInner: 'rgba(255, 255, 255, 0.08)',
  glassSheen: 'rgba(255, 255, 255, 0.24)',
  glassShadow: '#000000',
  surfaceAlt: 'rgba(255, 255, 255, 0.09)',
  surfaceOverlay: 'rgba(0, 0, 0, 0.64)',
  primary: '#56CF96',
  primaryMid: '#37A876',
  primarySoft: 'rgba(86, 207, 150, 0.17)',
  primaryGlow: 'rgba(86, 207, 150, 0.28)',
  primaryText: '#061A12',
  text: '#EFF7F2',
  textSecondary: '#B3C9BD',
  textMuted: '#7C9688',
  border: 'rgba(255, 255, 255, 0.12)',
  borderStrong: 'rgba(255, 255, 255, 0.22)',
  positive: '#6CE3AA',
  positiveBg: 'rgba(86, 207, 150, 0.15)',
  warning: '#F7C466',
  warningBg: 'rgba(245, 179, 66, 0.15)',
  danger: '#FB7D73',
  dangerBg: 'rgba(249, 112, 102, 0.15)',
  info: '#88AEFF',
  infoBg: 'rgba(99, 149, 255, 0.15)',
  tabBar: 'rgba(18, 34, 27, 0.92)',
  tabDockBorder: 'rgba(255, 255, 255, 0.18)',
  tabPillActive: 'rgba(86, 207, 150, 0.20)',
  heroBg: '#0E3325',
  heroGlass: 'rgba(255, 255, 255, 0.09)',
  heroSubtext: '#BEE6D3',
  heroPillBg: 'rgba(255, 255, 255, 0.14)',
  heroPillText: '#F0F9F4',
  sheetBg: '#0D1914',
};

const ThemeContext = createContext<ColorPalette>(LIGHT_PALETTE);

export function ThemeProvider({
  mode,
  children,
}: {
  mode: ThemeMode;
  children: React.ReactNode;
}) {
  return (
    <ThemeContext.Provider value={mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ColorPalette {
  return useContext(ThemeContext);
}
