/**
 * Supported push notification providers
 */
export type FeeddoPushProviderType = 'fcm' | 'apns' | 'onesignal';

export const FeeddoPushProvider = {
  FCM: 'fcm' as FeeddoPushProviderType,
  APNS: 'apns' as FeeddoPushProviderType,
  ONESIGNAL: 'onesignal' as FeeddoPushProviderType,
  fcm: 'fcm' as FeeddoPushProviderType,
  apns: 'apns' as FeeddoPushProviderType,
  onesignal: 'onesignal' as FeeddoPushProviderType,
} as const;

export type FeeddoPushProvider = FeeddoPushProviderType;
