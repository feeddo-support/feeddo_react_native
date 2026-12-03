export interface FeeddoColors {
  background: string;
  backgroundGradient?: string[];
  backgroundGradientStops?: number[];
  textPrimary: string;
  textSecondary: string;
  cardBackground: string;
  cardText: string;
  iconColor: string;
  closeButtonColor: string;
  primary: string;
  surface: string;
  success: string;
  error: string;
  border: string;
  divider: string;
  appBarBackground: string;
}

export class FeeddoTheme {
  public colors: FeeddoColors;
  public isDark: boolean;

  constructor(options: { colors: Partial<FeeddoColors>; isDark?: boolean }) {
    const isDark = options.isDark ?? true;
    const baseColors = isDark ? FeeddoTheme.darkColors() : FeeddoTheme.lightColors();
    this.isDark = isDark;
    this.colors = {
      ...baseColors,
      ...options.colors,
    };
  }

  public static darkColors(): FeeddoColors {
    return {
      background: '#09090B',
      textPrimary: '#FAFAFA',
      textSecondary: '#A1A1AA',
      cardBackground: '#18181B',
      cardText: '#FAFAFA',
      iconColor: '#A1A1AA',
      closeButtonColor: '#FAFAFA',
      primary: '#FFFFFF',
      surface: '#18181B',
      success: '#22C55E',
      error: '#EF4444',
      border: '#27272A',
      divider: '#1A1A1A',
      appBarBackground: '#000000',
    };
  }

  public static lightColors(): FeeddoColors {
    return {
      background: '#FBFBFB',
      textPrimary: '#111827',
      textSecondary: '#4B5563',
      cardBackground: '#FFFFFF',
      cardText: '#111827',
      iconColor: '#4B5563',
      closeButtonColor: '#111827',
      primary: '#000000',
      surface: '#FFFFFF',
      success: '#10B981',
      error: '#EF4444',
      border: '#E5E7EB',
      divider: '#E5E7EB',
      appBarBackground: '#FFFFFF',
    };
  }

  public static dark(customColors?: Partial<FeeddoColors>): FeeddoTheme {
    return new FeeddoTheme({
      isDark: true,
      colors: customColors ?? {},
    });
  }

  public static light(customColors?: Partial<FeeddoColors>): FeeddoTheme {
    return new FeeddoTheme({
      isDark: false,
      colors: customColors ?? {},
    });
  }
}
