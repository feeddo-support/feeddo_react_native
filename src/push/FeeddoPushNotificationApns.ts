import { NativeEventEmitter, Platform } from 'react-native';
import { getFeeddoApnsNativeModule } from '../native/FeeddoNative';
import { normalizeNotificationPayload } from '../utils/NotificationSupport';

export interface ApnsInitResult {
  token?: string;
  initialNotification?: Record<string, any>;
}

export interface ApnsNotificationSettings {
  authorizationStatus:
    | 'authorized'
    | 'denied'
    | 'notDetermined'
    | 'provisional'
    | 'ephemeral'
    | 'unknown'
    | string;
  isAuthorized: boolean;
  soundEnabled: boolean;
  badgeEnabled: boolean;
  alertEnabled: boolean;
}

export interface FeeddoApnsSubscription {
  cancel(): void;
}

export interface AttachToFeeddoOptions {
  onToken?: (token: string) => void | Promise<void>;
  onNotificationTap?: (payload: Record<string, any>) => void | Promise<void>;
  onForegroundNotification?: (payload: Record<string, any>) => void | Promise<void>;
}

/**
 * Direct Apple Push Notification service (APNs) bridge for React Native iOS applications,
 * matching `feeddo_push_notification_apns` for Flutter.
 *
 * On Android / non-iOS platforms, all methods safely no-op.
 */
export class FeeddoPushNotificationApns {
  public static readonly instance = new FeeddoPushNotificationApns();

  private _cachedToken: string | null = null;
  private _lastSyncedFeeddoToken: string | null = null;
  private _pendingInitialNotification: Record<string, any> | null = null;
  private _initialized = false;

  private emitter: NativeEventEmitter | null = null;
  private nativeSubs: Array<{ remove(): void }> = [];
  private tokenListeners = new Set<(token: string) => void>();
  private errorListeners = new Set<(error: string) => void>();
  private openListeners = new Set<(payload: Record<string, any>) => void>();
  private foregroundListeners = new Set<(payload: Record<string, any>) => void>();

  private constructor() {}

  public get token(): string | null {
    return this._cachedToken;
  }

  public get isInitialized(): boolean {
    return this._initialized;
  }

  private ensureEmitter(): void {
    if (this.emitter || Platform.OS !== 'ios') return;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return;

    this.emitter = new NativeEventEmitter(mod as any);
    this.nativeSubs.push(
      this.emitter.addListener('FeeddoApnsToken', (token: string) => {
        if (typeof token === 'string' && token.length > 0) {
          this._cachedToken = token;
          this.tokenListeners.forEach((l) => {
            try {
              l(token);
            } catch (_) {}
          });
        }
      }),
      this.emitter.addListener('FeeddoApnsError', (err: string) => {
        this.errorListeners.forEach((l) => {
          try {
            l(err);
          } catch (_) {}
        });
      }),
      this.emitter.addListener('FeeddoApnsNotificationOpened', (payload: Record<string, any>) => {
        const normalized = normalizeNotificationPayload(payload);
        this.openListeners.forEach((l) => {
          try {
            l(normalized);
          } catch (_) {}
        });
      }),
      this.emitter.addListener(
        'FeeddoApnsForegroundNotification',
        (payload: Record<string, any>) => {
          const normalized = normalizeNotificationPayload(payload);
          this.foregroundListeners.forEach((l) => {
            try {
              l(normalized);
            } catch (_) {}
          });
        }
      )
    );
  }

  public onToken(listener: (token: string) => void): () => void {
    this.ensureEmitter();
    this.tokenListeners.add(listener);
    return () => {
      this.tokenListeners.delete(listener);
    };
  }

  public onError(listener: (error: string) => void): () => void {
    this.ensureEmitter();
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  public onNotificationOpened(listener: (payload: Record<string, any>) => void): () => void {
    this.ensureEmitter();
    this.openListeners.add(listener);
    return () => {
      this.openListeners.delete(listener);
    };
  }

  public onForegroundNotification(listener: (payload: Record<string, any>) => void): () => void {
    this.ensureEmitter();
    this.foregroundListeners.add(listener);
    return () => {
      this.foregroundListeners.delete(listener);
    };
  }

  public async initialize(options?: { autoRegister?: boolean }): Promise<ApnsInitResult> {
    if (Platform.OS !== 'ios') {
      this._initialized = true;
      return {};
    }

    const mod = getFeeddoApnsNativeModule();
    if (!mod) {
      this._initialized = true;
      return {};
    }

    this.ensureEmitter();
    const autoRegister = options?.autoRegister ?? true;
    const result = await mod.initialize(autoRegister);

    if (result?.token) {
      this._cachedToken = result.token;
      this.tokenListeners.forEach((l) => {
        try {
          l(result.token!);
        } catch (_) {}
      });
    }
    if (result?.initialNotification) {
      const normalizedInitial = normalizeNotificationPayload(result.initialNotification);
      if (this.openListeners.size > 0) {
        this.openListeners.forEach((l) => {
          try {
            l(normalizedInitial);
          } catch (_) {}
        });
      } else {
        this._pendingInitialNotification = normalizedInitial;
      }
    }

    this._initialized = true;
    return result ?? {};
  }

  public async requestNotificationPermissions(options?: {
    alert?: boolean;
    badge?: boolean;
    sound?: boolean;
    provisional?: boolean;
    criticalAlert?: boolean;
  }): Promise<boolean> {
    if (Platform.OS !== 'ios') return false;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return false;

    const res = await mod.requestNotificationPermissions({
      alert: options?.alert ?? true,
      badge: options?.badge ?? true,
      sound: options?.sound ?? true,
      provisional: options?.provisional ?? false,
      criticalAlert: options?.criticalAlert ?? false,
    });
    return Boolean(res?.granted);
  }

  public async getNotificationSettings(): Promise<ApnsNotificationSettings> {
    if (Platform.OS !== 'ios') {
      return {
        authorizationStatus: 'notDetermined',
        isAuthorized: false,
        soundEnabled: false,
        badgeEnabled: false,
        alertEnabled: false,
      };
    }

    const mod = getFeeddoApnsNativeModule();
    if (!mod) {
      return {
        authorizationStatus: 'unknown',
        isAuthorized: false,
        soundEnabled: false,
        badgeEnabled: false,
        alertEnabled: false,
      };
    }

    const res = await mod.getNotificationSettings();
    const status = res?.authorizationStatus ?? 'notDetermined';
    return {
      authorizationStatus: status,
      isAuthorized: status === 'authorized' || status === 'provisional' || status === 'ephemeral',
      soundEnabled: Boolean(res?.soundEnabled),
      badgeEnabled: Boolean(res?.badgeEnabled),
      alertEnabled: Boolean(res?.alertEnabled),
    };
  }

  public async getDeviceToken(): Promise<string | null> {
    if (Platform.OS !== 'ios') return null;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return this._cachedToken;

    const token = await mod.getDeviceToken();
    if (token && token.length > 0) {
      this._cachedToken = token;
    }
    return this._cachedToken;
  }

  public async getInitialNotification(): Promise<Record<string, any> | null> {
    if (this._pendingInitialNotification) {
      const initial = this._pendingInitialNotification;
      this._pendingInitialNotification = null;
      return initial;
    }
    if (Platform.OS !== 'ios') return null;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return null;
    return await mod.getInitialNotification();
  }

  public async registerForRemoteNotifications(): Promise<string | null> {
    if (Platform.OS !== 'ios') return null;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return null;

    const token = await mod.registerForRemoteNotifications();
    if (token && token.length > 0) {
      this._cachedToken = token;
    }
    return this._cachedToken;
  }

  public async unregisterForRemoteNotifications(): Promise<boolean> {
    this._cachedToken = null;
    if (Platform.OS !== 'ios') return false;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return false;
    return await mod.unregisterForRemoteNotifications();
  }

  public async setForegroundNotificationPresentationOptions(options?: {
    alert?: boolean;
    badge?: boolean;
    sound?: boolean;
  }): Promise<boolean> {
    if (Platform.OS !== 'ios') return false;
    const mod = getFeeddoApnsNativeModule();
    if (!mod) return false;
    return await mod.setForegroundNotificationPresentationOptions({
      alert: options?.alert ?? false,
      badge: options?.badge ?? true,
      sound: options?.sound ?? false,
    });
  }

  /**
   * Connects this APNs bridge directly with Feeddo SDK callbacks,
   * matching `FeeddoPushNotificationApns.instance.attachToFeeddo` in Flutter.
   */
  public attachToFeeddo(options: AttachToFeeddoOptions): FeeddoApnsSubscription {
    this.ensureEmitter();

    const currentToken = this._cachedToken;
    if (currentToken && currentToken.length > 0 && this._lastSyncedFeeddoToken !== currentToken) {
      this._lastSyncedFeeddoToken = currentToken;
      if (options.onToken) {
        Promise.resolve().then(() => options.onToken!(currentToken));
      }
    }

    if (this._pendingInitialNotification && options.onNotificationTap) {
      const initial = this._pendingInitialNotification;
      this._pendingInitialNotification = null;
      Promise.resolve().then(() => options.onNotificationTap!(initial));
    }

    const unsubToken = this.onToken((token) => {
      if (token.length > 0 && this._lastSyncedFeeddoToken !== token) {
        this._lastSyncedFeeddoToken = token;
        options.onToken?.(token);
      }
    });

    const unsubOpen = this.onNotificationOpened((payload) => {
      options.onNotificationTap?.(payload);
    });

    const unsubForeground = options.onForegroundNotification
      ? this.onForegroundNotification((payload) => {
          options.onForegroundNotification?.(payload);
        })
      : () => {};

    return {
      cancel: () => {
        unsubToken();
        unsubOpen();
        unsubForeground();
      },
    };
  }

  public dispose(): void {
    for (const sub of this.nativeSubs) {
      try {
        sub.remove();
      } catch (_) {}
    }
    this.nativeSubs = [];
    this.emitter = null;
    this.tokenListeners.clear();
    this.errorListeners.clear();
    this.openListeners.clear();
    this.foregroundListeners.clear();
    this._cachedToken = null;
    this._lastSyncedFeeddoToken = null;
    this._pendingInitialNotification = null;
    this._initialized = false;
  }
}
