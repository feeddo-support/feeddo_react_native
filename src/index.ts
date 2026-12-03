// Public Core SDK API
export { Feeddo } from './Feeddo';
export { FeeddoProvider, useFeeddo } from './FeeddoProvider';

// Direct iOS APNs Bridge (companion API matching feeddo_push_notification_apns)
export {
  FeeddoPushNotificationApns,
  ApnsInitResult,
  ApnsNotificationSettings,
  FeeddoApnsSubscription,
  AttachToFeeddoOptions,
} from './push/FeeddoPushNotificationApns';

// Notification Utilities
export {
  normalizeNotificationPayload,
  isFeeddoNotification,
  isTaskNotification,
  isConversationNotification,
} from './utils/NotificationSupport';

// Theming
export { FeeddoTheme, FeeddoColors } from './theme/FeeddoTheme';

// Recommended Drop-in Card
export { FeeddoFeedbackCard } from './ui/FeeddoFeedbackCard';

// Exceptions
export { FeeddoApiException } from './services/ApiService';

// Push Provider
export { FeeddoPushProvider, FeeddoPushProviderType } from './models/PushProvider';

// Models
export { EndUser, UpsertEndUserResponse } from './models/EndUser';
export { Conversation, GetConversationsResponse } from './models/Conversation';
export { Message } from './models/Message';
export { Ticket } from './models/Ticket';
export { Task } from './models/Task';
export { TaskComment } from './models/TaskComment';
export { HomeData } from './models/HomeData';
export { FeeddoNotification, GetNotificationsResponse } from './models/FeeddoNotification';

// Storage, DeviceInfo, & Media Adapters
export { StorageAdapter, StorageHelper } from './utils/StorageHelper';
export { DeviceInfo, DeviceInfoHelper } from './utils/DeviceInfoHelper';
export { MediaHelper, PickedMediaFile } from './utils/MediaHelper';

// UI Screens and Modals (for custom embedding if needed)
export { FeeddoModal } from './ui/FeeddoModal';
export { FeeddoHomeScreen } from './ui/screens/FeeddoHomeScreen';
export { FeeddoChatScreen } from './ui/screens/FeeddoChatScreen';
export { FeeddoMessagesScreen } from './ui/screens/FeeddoMessagesScreen';
export { FeeddoTicketsScreen } from './ui/screens/FeeddoTicketsScreen';
export { FeeddoTasksScreen } from './ui/screens/FeeddoTasksScreen';
export { TaskCard } from './ui/components/TaskCard';
export { TicketCard } from './ui/components/TicketCard';
export { RatingWidget } from './ui/components/RatingWidget';
export { TypingIndicator } from './ui/components/TypingIndicator';
export { FeeddoNotificationBadge } from './ui/components/FeeddoNotificationBadge';
export { TaskDetailsSheet } from './ui/components/TaskDetailsSheet';
export { TicketDetailsSheet } from './ui/components/TicketDetailsSheet';
export { NotificationsSheet } from './ui/components/NotificationsSheet';

// Default export
import { Feeddo } from './Feeddo';
export default Feeddo;
