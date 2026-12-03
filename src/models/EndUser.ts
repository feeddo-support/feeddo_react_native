import { FeeddoPushProviderType } from './PushProvider';

/**
 * Model representing an end user in the Feeddo system
 */
export interface EndUser {
  /** Unique identifier for the user (auto-generated if not provided) */
  userId?: string;

  /** Your application's user ID */
  externalUserId?: string;

  /** User's display name */
  userName?: string;

  /** User's email address */
  email?: string;

  /** Country code (e.g. "US") */
  country?: string;

  /** Locale code (e.g. "en-US") */
  locale?: string;

  /** Version of your app the user is using */
  appVersion?: string;

  /** Platform: ios, android, web, desktop, other */
  platform?: string;

  /** Device model (e.g., "iPhone 15", "Pixel 8") */
  deviceModel?: string;

  /** Operating system version */
  osVersion?: string;

  /** Custom user segment/category */
  userSegment?: string;

  /** Subscription status (e.g., "premium", "free") */
  subscriptionStatus?: string;

  /** Custom key-value pairs for additional data */
  customAttributes?: Record<string, any>;

  /** Push notification token */
  pushToken?: string;

  /** Push notification provider (fcm, apns, onesignal) */
  pushProvider?: FeeddoPushProviderType;

  /** Timestamp when user opened the app for the 1st time */
  firstSeenAt?: number;
}

/**
 * Response from upsert end user API
 */
export interface UpsertEndUserResponse {
  success: boolean;
  userId: string;
  externalUserId?: string;
  action: 'created' | 'updated';
  recentConversation?: Record<string, any>;
}
