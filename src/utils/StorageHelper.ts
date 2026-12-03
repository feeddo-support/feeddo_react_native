export interface StorageAdapter {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
  removeItem(key: string): Promise<void> | void;
}

class MemoryStorage implements StorageAdapter {
  private store: Map<string, string> = new Map();

  async getItem(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async removeItem(key: string): Promise<void> {
    this.store.delete(key);
  }
}

/**
 * StorageHelper for managing local persistence
 */
export class StorageHelper {
  private static readonly KEY_USER_ID = 'feeddo_user_id';
  private static readonly KEY_EXTERNAL_USER_ID = 'feeddo_external_user_id';
  private static readonly KEY_USER_NAME = 'feeddo_user_name';
  private static readonly KEY_EMAIL = 'feeddo_email';
  private static readonly KEY_USER_SEGMENT = 'feeddo_user_segment';
  private static readonly KEY_SUBSCRIPTION_STATUS = 'feeddo_subscription_status';
  private static readonly KEY_CUSTOM_ATTRIBUTES = 'feeddo_custom_attributes';
  private static readonly KEY_FIRST_APP_OPEN_AT = 'feeddo_first_app_open_at';
  private static readonly KEY_IS_SYNCED_WITH_BACKEND = 'feeddo_is_synced_with_backend';
  private static readonly KEY_PENDING_PUSH_TOKEN = 'feeddo_pending_push_token';
  private static readonly KEY_PENDING_PUSH_PROVIDER = 'feeddo_pending_push_provider';
  private static readonly KEY_HAS_ACTIVE_CONVERSATION = 'feeddo_has_active_conversation';

  private static customAdapter: StorageAdapter | null = null;
  private static autoDetectedStorage: StorageAdapter | null = null;

  public static setStorageAdapter(adapter: StorageAdapter | null) {
    this.customAdapter = adapter;
  }

  private static getStorage(): StorageAdapter {
    if (this.customAdapter) {
      return this.customAdapter;
    }

    if (!this.autoDetectedStorage) {
      try {
        // Try to safely load @react-native-async-storage/async-storage
        const AsyncStoragePkg = require('@react-native-async-storage/async-storage');
        const AsyncStorage = AsyncStoragePkg.default || AsyncStoragePkg;
        if (AsyncStorage && typeof AsyncStorage.getItem === 'function') {
          this.autoDetectedStorage = AsyncStorage;
        }
      } catch (_) {
        // If not available, fallback to in-memory storage
      }

      if (!this.autoDetectedStorage) {
        this.autoDetectedStorage = new MemoryStorage();
      }
    }

    return this.autoDetectedStorage;
  }

  /**
   * Generate UUID v4 (crypto-backed when available)
   */
  public static generateUuidV4(): string {
    try {
      const cryptoObj = (globalThis as any)?.crypto;
      if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
        const bytes = new Uint8Array(16);
        cryptoObj.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
      }
    } catch (_) { }

    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  public static async getOrCreateLocalUserId(): Promise<string> {
    const storage = this.getStorage();
    const existing = await storage.getItem(this.KEY_USER_ID);
    if (existing && existing.length > 0) {
      return existing;
    }
    const newId = this.generateUuidV4();
    await storage.setItem(this.KEY_USER_ID, newId);
    return newId;
  }

  public static async recordFirstAppOpenAt(): Promise<number> {
    const storage = this.getStorage();
    const existing = await storage.getItem(this.KEY_FIRST_APP_OPEN_AT);
    if (existing) {
      const val = parseInt(existing, 10);
      if (!isNaN(val)) return val;
    }
    const now = Date.now();
    await storage.setItem(this.KEY_FIRST_APP_OPEN_AT, now.toString());
    return now;
  }

  public static async getFirstAppOpenAt(): Promise<number | null> {
    const storage = this.getStorage();
    const existing = await storage.getItem(this.KEY_FIRST_APP_OPEN_AT);
    if (existing) {
      const val = parseInt(existing, 10);
      return isNaN(val) ? null : val;
    }
    return null;
  }

  public static async hasActiveConversation(): Promise<boolean> {
    const storage = this.getStorage();
    const val = await storage.getItem(this.KEY_HAS_ACTIVE_CONVERSATION);
    return val === 'true';
  }

  public static async setHasActiveConversation(hasActive: boolean): Promise<void> {
    const storage = this.getStorage();
    await storage.setItem(this.KEY_HAS_ACTIVE_CONVERSATION, hasActive ? 'true' : 'false');
  }

  public static async isSyncedWithBackend(): Promise<boolean> {
    const storage = this.getStorage();
    const val = await storage.getItem(this.KEY_IS_SYNCED_WITH_BACKEND);
    return val === 'true';
  }

  public static async setSyncedWithBackend(synced: boolean): Promise<void> {
    const storage = this.getStorage();
    await storage.setItem(this.KEY_IS_SYNCED_WITH_BACKEND, synced ? 'true' : 'false');
  }

  public static async savePendingPushToken(pushToken?: string, pushProvider?: string): Promise<void> {
    const storage = this.getStorage();
    if (pushToken) {
      await storage.setItem(this.KEY_PENDING_PUSH_TOKEN, pushToken);
    } else {
      await storage.removeItem(this.KEY_PENDING_PUSH_TOKEN);
    }
    if (pushProvider) {
      await storage.setItem(this.KEY_PENDING_PUSH_PROVIDER, pushProvider);
    } else {
      await storage.removeItem(this.KEY_PENDING_PUSH_PROVIDER);
    }
  }

  public static async getPendingPushToken(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_PENDING_PUSH_TOKEN);
  }

  public static async getPendingPushProvider(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_PENDING_PUSH_PROVIDER);
  }

  public static async getUserId(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_USER_ID);
  }

  public static async saveUserId(userId: string): Promise<void> {
    await this.getStorage().setItem(this.KEY_USER_ID, userId);
  }

  public static async getExternalUserId(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_EXTERNAL_USER_ID);
  }

  public static async saveExternalUserId(externalUserId?: string): Promise<void> {
    const storage = this.getStorage();
    if (externalUserId) {
      await storage.setItem(this.KEY_EXTERNAL_USER_ID, externalUserId);
    } else {
      await storage.removeItem(this.KEY_EXTERNAL_USER_ID);
    }
  }

  public static async getUserName(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_USER_NAME);
  }

  public static async saveUserName(userName?: string): Promise<void> {
    const storage = this.getStorage();
    if (userName) {
      await storage.setItem(this.KEY_USER_NAME, userName);
    } else {
      await storage.removeItem(this.KEY_USER_NAME);
    }
  }

  public static async getEmail(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_EMAIL);
  }

  public static async saveEmail(email?: string): Promise<void> {
    const storage = this.getStorage();
    if (email) {
      await storage.setItem(this.KEY_EMAIL, email);
    } else {
      await storage.removeItem(this.KEY_EMAIL);
    }
  }

  public static async getUserSegment(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_USER_SEGMENT);
  }

  public static async saveUserSegment(userSegment?: string): Promise<void> {
    const storage = this.getStorage();
    if (userSegment) {
      await storage.setItem(this.KEY_USER_SEGMENT, userSegment);
    } else {
      await storage.removeItem(this.KEY_USER_SEGMENT);
    }
  }

  public static async getSubscriptionStatus(): Promise<string | null> {
    return await this.getStorage().getItem(this.KEY_SUBSCRIPTION_STATUS);
  }

  public static async saveSubscriptionStatus(subscriptionStatus?: string): Promise<void> {
    const storage = this.getStorage();
    if (subscriptionStatus) {
      await storage.setItem(this.KEY_SUBSCRIPTION_STATUS, subscriptionStatus);
    } else {
      await storage.removeItem(this.KEY_SUBSCRIPTION_STATUS);
    }
  }

  public static async getCustomAttributes(): Promise<Record<string, any> | null> {
    const storage = this.getStorage();
    const str = await storage.getItem(this.KEY_CUSTOM_ATTRIBUTES);
    if (str) {
      try {
        return JSON.parse(str);
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  public static async saveCustomAttributes(customAttributes?: Record<string, any>): Promise<void> {
    const storage = this.getStorage();
    if (customAttributes) {
      await storage.setItem(this.KEY_CUSTOM_ATTRIBUTES, JSON.stringify(customAttributes));
    } else {
      await storage.removeItem(this.KEY_CUSTOM_ATTRIBUTES);
    }
  }

  public static async saveUserData(data: {
    userId?: string;
    externalUserId?: string;
    userName?: string;
    email?: string;
    userSegment?: string;
    subscriptionStatus?: string;
    customAttributes?: Record<string, any>;
  }): Promise<void> {
    const promises: Promise<any>[] = [];
    if (data.userId !== undefined) promises.push(this.saveUserId(data.userId));
    if (data.externalUserId !== undefined) promises.push(this.saveExternalUserId(data.externalUserId));
    if (data.userName !== undefined) promises.push(this.saveUserName(data.userName));
    if (data.email !== undefined) promises.push(this.saveEmail(data.email));
    if (data.userSegment !== undefined) promises.push(this.saveUserSegment(data.userSegment));
    if (data.subscriptionStatus !== undefined)
      promises.push(this.saveSubscriptionStatus(data.subscriptionStatus));
    if (data.customAttributes !== undefined)
      promises.push(this.saveCustomAttributes(data.customAttributes));
    await Promise.all(promises);
  }

  public static async clearUserData(): Promise<void> {
    const storage = this.getStorage();
    await Promise.all([
      storage.removeItem(this.KEY_USER_ID),
      storage.removeItem(this.KEY_EXTERNAL_USER_ID),
      storage.removeItem(this.KEY_USER_NAME),
      storage.removeItem(this.KEY_EMAIL),
      storage.removeItem(this.KEY_USER_SEGMENT),
      storage.removeItem(this.KEY_SUBSCRIPTION_STATUS),
      storage.removeItem(this.KEY_CUSTOM_ATTRIBUTES),
      storage.removeItem(this.KEY_IS_SYNCED_WITH_BACKEND),
      storage.removeItem(this.KEY_PENDING_PUSH_TOKEN),
      storage.removeItem(this.KEY_PENDING_PUSH_PROVIDER),
      storage.removeItem(this.KEY_HAS_ACTIVE_CONVERSATION),
    ]);
  }
}
