import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

export const statusColors = {
  atrasada: '#EF4444',
  proxima: '#F59E0B',
  emDia: '#10B981',
  overdue: '#EF4444',
  upcoming: '#F59E0B',
  upToDate: '#10B981',
} as const;

export const colors = {
  primary: '#0D9488',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  error: '#EF4444',
  warning: '#F59E0B',
  success: '#10B981',
  status: statusColors,
} as const;

export type AppTheme = MD3Theme & {
  colors: MD3Theme['colors'] & {
    atrasada: string;
    proxima: string;
    emDia: string;
    overdue: string;
    upcoming: string;
    upToDate: string;
    warning: string;
    success: string;
    status: typeof statusColors;
  };
  status: typeof statusColors;
};

export const theme: AppTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: '#FFFFFF',
    primaryContainer: '#CCFBF1',
    onPrimaryContainer: '#134E4A',
    secondary: '#0F766E',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#99F6E4',
    onSecondaryContainer: '#134E4A',
    background: colors.background,
    onBackground: '#0F172A',
    surface: colors.surface,
    onSurface: '#0F172A',
    surfaceVariant: '#F1F5F9',
    onSurfaceVariant: '#475569',
    outline: '#CBD5E1',
    error: statusColors.atrasada,
    onError: '#FFFFFF',
    atrasada: statusColors.atrasada,
    proxima: statusColors.proxima,
    emDia: statusColors.emDia,
    overdue: statusColors.overdue,
    upcoming: statusColors.upcoming,
    upToDate: statusColors.upToDate,
    warning: colors.warning,
    success: colors.success,
    status: statusColors,
  },
  status: statusColors,
};

export default theme;
