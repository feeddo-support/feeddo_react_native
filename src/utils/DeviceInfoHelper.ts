import { Platform } from 'react-native';
import { getFeeddoNativeModule } from '../native/FeeddoNative';

export interface DeviceInfo {
  platform: 'ios' | 'android' | 'web' | 'desktop' | 'other';
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  appBuildNumber?: string;
  packageName?: string;
  locale?: string;
  countryCode?: string;
}

export class DeviceInfoHelper {
  private static cachedDeviceInfo?: DeviceInfo;
  private static loadPromise: Promise<DeviceInfo> | null = null;

  /**
   * Synchronously returns the best available device info (using cached native info if loaded).
   */
  public static getDeviceInfo(): DeviceInfo {
    if (this.cachedDeviceInfo) {
      return this.cachedDeviceInfo;
    }

    const fallback = this.getFallbackDeviceInfo();
    this.cachedDeviceInfo = fallback;
    return fallback;
  }

  /**
   * Asynchronously collects full native device & app metadata (model, OS version, app version),
   * matching `device_info_plus` + `package_info_plus` in `feeddo_flutter`.
   */
  public static async loadDeviceInfo(): Promise<DeviceInfo> {
    if (this.cachedDeviceInfo && this.cachedDeviceInfo.appVersion) {
      return this.cachedDeviceInfo;
    }
    if (this.loadPromise) {
      return await this.loadPromise;
    }

    this.loadPromise = this.collectNativeDeviceInfo();
    try {
      const info = await this.loadPromise;
      this.cachedDeviceInfo = info;
      return info;
    } finally {
      this.loadPromise = null;
    }
  }

  private static async collectNativeDeviceInfo(): Promise<DeviceInfo> {
    const base = this.getFallbackDeviceInfo();

    // 1. Built-in native iOS / Android bridge
    const nativeMod = getFeeddoNativeModule();
    if (nativeMod && typeof nativeMod.getDeviceInfo === 'function') {
      try {
        const nativeInfo = await nativeMod.getDeviceInfo();
        if (nativeInfo && typeof nativeInfo === 'object') {
          return {
            ...base,
            ...nativeInfo,
            platform: (nativeInfo.platform as DeviceInfo['platform']) || base.platform,
          };
        }
      } catch (_) { }
    }

    // 2. Optional `react-native-device-info` fallback (if installed without our native module)
    try {
      const DeviceInfoPkg = require('react-native-device-info');
      const di = DeviceInfoPkg.default || DeviceInfoPkg;
      if (di) {
        const brand = typeof di.getBrand === 'function' ? di.getBrand() : '';
        const model = typeof di.getModel === 'function' ? di.getModel() : '';
        const systemName = typeof di.getSystemName === 'function' ? di.getSystemName() : '';
        const systemVersion = typeof di.getSystemVersion === 'function' ? di.getSystemVersion() : '';
        const appVersion = typeof di.getVersion === 'function' ? di.getVersion() : undefined;
        const appBuildNumber =
          typeof di.getBuildNumber === 'function' ? String(di.getBuildNumber()) : undefined;
        const packageName = typeof di.getBundleId === 'function' ? di.getBundleId() : undefined;

        return {
          ...base,
          deviceModel: [brand, model].filter(Boolean).join(' ').trim() || base.deviceModel,
          osVersion:
            systemName && systemVersion
              ? `${systemName} ${systemVersion}`
              : base.osVersion,
          appVersion: appVersion || base.appVersion,
          appBuildNumber: appBuildNumber || base.appBuildNumber,
          packageName: packageName || base.packageName,
        };
      }
    } catch (_) { }

    // 3. Optional Expo (`expo-device` + `expo-application` + `expo-constants`) fallback
    try {
      let deviceModel = base.deviceModel;
      let osVersion = base.osVersion;
      let appVersion = base.appVersion;
      let appBuildNumber = base.appBuildNumber;
      let packageName = base.packageName;

      try {
        const ExpoDevice = require('expo-device');
        if (ExpoDevice) {
          const modelStr =
            [ExpoDevice.manufacturer, ExpoDevice.modelName].filter(Boolean).join(' ').trim() ||
            ExpoDevice.modelName;
          if (modelStr) deviceModel = modelStr;
          if (ExpoDevice.osName && ExpoDevice.osVersion) {
            osVersion = `${ExpoDevice.osName} ${ExpoDevice.osVersion}`;
          }
        }
      } catch (_) { }

      try {
        const ExpoApp = require('expo-application');
        if (ExpoApp) {
          if (ExpoApp.nativeApplicationVersion) appVersion = ExpoApp.nativeApplicationVersion;
          if (ExpoApp.nativeBuildVersion) appBuildNumber = ExpoApp.nativeBuildVersion;
          if (ExpoApp.applicationId) packageName = ExpoApp.applicationId;
        }
      } catch (_) { }

      return {
        ...base,
        deviceModel,
        osVersion,
        appVersion,
        appBuildNumber,
        packageName,
      };
    } catch (_) { }

    return base;
  }

  private static getFallbackDeviceInfo(): DeviceInfo {
    let platform: DeviceInfo['platform'] = 'other';
    let osVersion: string | undefined;

    if (Platform.OS === 'ios') {
      platform = 'ios';
      osVersion = `iOS ${Platform.Version}`;
    } else if (Platform.OS === 'android') {
      platform = 'android';
      osVersion = `Android ${Platform.Version}`;
    } else if (Platform.OS === 'web') {
      platform = 'web';
      if (typeof navigator !== 'undefined') {
        osVersion = navigator.userAgent;
      }
    } else if (Platform.OS === 'macos' || Platform.OS === 'windows') {
      platform = 'desktop';
      osVersion = `${Platform.OS} ${Platform.Version}`;
    }

    return {
      platform,
      osVersion,
      deviceModel: Platform.select({
        ios: 'iPhone',
        android: 'Android',
        web: 'Web Browser',
        default: 'Device',
      }),
      locale: this.getLocale(),
      countryCode: this.getCountryCode(),
    };
  }

  public static setDeviceInfo(info: Partial<DeviceInfo>): void {
    const current = this.getDeviceInfo();
    this.cachedDeviceInfo = {
      ...current,
      ...info,
    };
  }

  public static getLocale(): string | undefined {
    if (this.cachedDeviceInfo?.locale) {
      return this.cachedDeviceInfo.locale;
    }
    try {
      if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
        return Intl.DateTimeFormat().resolvedOptions().locale;
      }
    } catch (_) { }
    return undefined;
  }

  public static getCountryCode(): string | undefined {
    if (this.cachedDeviceInfo?.countryCode) {
      return this.cachedDeviceInfo.countryCode;
    }
    const locale = this.getLocale();
    if (!locale) return undefined;
    const parts = locale.split(/[-_]/);
    if (parts.length > 1) {
      return parts[1].toUpperCase();
    }
    return undefined;
  }
}
