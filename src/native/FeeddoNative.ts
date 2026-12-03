import { NativeModules, Platform } from 'react-native';

export interface NativeDeviceInfo {
  platform?: 'ios' | 'android' | 'web' | 'desktop' | 'other';
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  appBuildNumber?: string;
  packageName?: string;
  locale?: string;
  countryCode?: string;
}

export interface PickedMediaFile {
  uri: string;
  name?: string;
  type?: string;
}

export interface FeeddoReactNativeSpec {
  getDeviceInfo(): Promise<NativeDeviceInfo>;
  pickImage(): Promise<PickedMediaFile | null>;
  openVideoPlayer(url: string, headers?: Record<string, string>): Promise<boolean>;
  createNotificationChannel(
    channelId: string,
    channelName: string,
    description: string
  ): Promise<boolean>;
  getInitialNotification?(): Promise<Record<string, any> | null>;
}

export interface FeeddoReactNativeApnsSpec {
  initialize(autoRegister: boolean): Promise<{
    token?: string;
    initialNotification?: Record<string, any>;
  }>;
  requestNotificationPermissions(options: {
    alert?: boolean;
    badge?: boolean;
    sound?: boolean;
    provisional?: boolean;
    criticalAlert?: boolean;
  }): Promise<{ granted: boolean; error?: string | null }>;
  getNotificationSettings(): Promise<{
    authorizationStatus: string;
    soundEnabled: boolean;
    badgeEnabled: boolean;
    alertEnabled: boolean;
  }>;
  getDeviceToken(): Promise<string | null>;
  getInitialNotification(): Promise<Record<string, any> | null>;
  registerForRemoteNotifications(): Promise<string | null>;
  unregisterForRemoteNotifications(): Promise<boolean>;
  setForegroundNotificationPresentationOptions(options: {
    alert?: boolean;
    badge?: boolean;
    sound?: boolean;
  }): Promise<boolean>;
  addListener?(eventName: string): void;
  removeListeners?(count: number): void;
}

export function getFeeddoNativeModule(): FeeddoReactNativeSpec | null {
  try {
    const mod = NativeModules?.FeeddoReactNative;
    return mod ?? null;
  } catch (_) {
    return null;
  }
}

export function getFeeddoApnsNativeModule(): FeeddoReactNativeApnsSpec | null {
  if (Platform.OS !== 'ios') return null;
  try {
    const mod = NativeModules?.FeeddoReactNativeApns;
    return mod ?? null;
  } catch (_) {
    return null;
  }
}
