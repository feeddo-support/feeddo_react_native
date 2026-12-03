# Feeddo React Native SDK

Drop a live AI support chat into your React Native (iOS & Android) app with just a few lines of code.

## What is Feeddo?

Feeddo is an AI-powered customer support widget for your React Native app. Being the premier **Intercom alternative for React Native**, Feeddo provides a native, lightweight, and AI-first experience:

- 🤖 **AI Agent** - Handles simple questions instantly by reading your docs and FAQs
- 🎫 **Auto-creates support tickets** - Gracefully escalates to tickets when the AI cannot resolve the issue
- 💬 **Live chat** - Real-time WebSocket messaging with image & video attachment support
- 🐛 **Smart bug tracking** - Auto-detects and structures bug reports directly into actionable issues
- 💡 **Feature requests** - Captures, organizes, and prioritizes feature requests from users
- 🗳️ **Community board** - Users can browse, upvote, and comment (with attachments) on feature requests and reported bugs
- 🔔 **Push Notifications** - Direct iOS APNs (built-in, zero AppDelegate boilerplate) and Firebase Cloud Messaging (FCM) support with interactive in-app banners and deep-linking

---

## Screenshots

### 1. Simple & Clean Home
Your users get a clean dashboard to manage their conversations and tickets.

<p align="center">
  <img src="https://raw.githubusercontent.com/feeddo-support/feeddo_flutter/341da25d67f3a9a7d0d845ceab7145942859746e/screenshots/Home.png" height="500" alt="Home Screen" />
</p>

### 2. AI Support Agent
If a user asks how to do something, the AI agent searches your docs and answers instantly.

<p align="center">
  <img src="https://raw.githubusercontent.com/feeddo-support/feeddo_flutter/341da25d67f3a9a7d0d845ceab7145942859746e/screenshots/chat_example1.png" height="500" alt="AI Chat Answer" />
</p>

### 3. Smart Bug Reporting
If a user reports a bug, the agent automatically gathers details and creates a bug report for you.

<p align="center">
  <img src="https://raw.githubusercontent.com/feeddo-support/feeddo_flutter/341da25d67f3a9a7d0d845ceab7145942859746e/screenshots/chatexample2.png" height="500" alt="Bug Report Conversation" />
  &nbsp;&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/feeddo-support/feeddo_flutter/341da25d67f3a9a7d0d845ceab7145942859746e/screenshots/chat_example3.png" height="500" alt="Bug Ticket Created" />
</p>

### 4. Community Board
Other users can see feature requests and reported bugs, upvote them, and add comments.

<p align="center">
  <img src="https://raw.githubusercontent.com/feeddo-support/feeddo_flutter/341da25d67f3a9a7d0d845ceab7145942859746e/screenshots/community_board.png" height="500" alt="Community Board" />
</p>

---

## Installation

```bash
# Using npm
npm install feeddo-react-native @react-native-async-storage/async-storage

# Using yarn
yarn add feeddo-react-native @react-native-async-storage/async-storage
```

### Platform Setup (iOS & Android)

#### iOS Setup

1. Install iOS pods (autolinks native device info, image picker, video player, and APNs bridge):
   ```bash
   cd ios && pod install && cd ..
   ```
2. Ensure your minimum deployment target in `ios/Podfile` is **iOS 13.4** or higher (iOS 15.0 recommended).
3. If your app uses image attachments from the photo library, add `NSPhotoLibraryUsageDescription` to `ios/YourApp/Info.plist`:
   ```xml
   <key>NSPhotoLibraryUsageDescription</key>
   <string>We allow you to attach screenshots and photos to support messages.</string>
   ```

#### Android Setup

1. Ensure `minSdkVersion` is `21` or higher in `android/build.gradle`.
2. Ensure the Internet permission is present in `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <uses-permission android:name="android.permission.INTERNET" />
   ```

---

## Quick Start

### 1. Get Your API Key

Sign up at [feeddo.dev](https://feeddo.dev) and grab your API key from the dashboard.

### 2. Wrap Your App in `FeeddoProvider`

Place `FeeddoProvider` at the root of your React Native component tree. This hosts the Feeddo modal navigation stack and queued in-app slide notifications:

```tsx
import React from 'react';
import { FeeddoProvider } from 'feeddo-react-native';
import AppNavigation from './AppNavigation';

export default function App() {
  return (
    <FeeddoProvider>
      <AppNavigation />
    </FeeddoProvider>
  );
}
```

### 3. Initialize Feeddo

Call `Feeddo.init()` when your app starts (or after user authentication):

```tsx
import { useEffect } from 'react';
import { Feeddo } from 'feeddo-react-native';

export function HomeScreen() {
  useEffect(() => {
    Feeddo.init({
      apiKey: 'your-api-key-here',
      externalUserId: 'user_12345', // Optional: link to your own user DB
      userName: 'Jane Doe',
      email: 'jane@example.com',
    });
  }, []);

  return null;
}
```

### 4. Open Support or Community Board

```tsx
import { TouchableOpacity, Text } from 'react-native';
import { Feeddo } from 'feeddo-react-native';

<TouchableOpacity onPress={() => Feeddo.show()}>
  <Text>Get Help & Support</Text>
</TouchableOpacity>

<TouchableOpacity onPress={() => Feeddo.showCommunityBoard()}>
  <Text>Request a feature</Text>
</TouchableOpacity>
```

---

## Drop-in Feedback Card

Embed feedback or feature voting directly into your Settings or Profile screen using `FeeddoFeedbackCard`:

```tsx
import { Feeddo, FeeddoFeedbackCard } from 'feeddo-react-native';

<FeeddoFeedbackCard
  title="Need help or have an idea?"
  description="Chat with our AI agent, report an issue, or request new features."
  onChatPress={() => Feeddo.show()}
  onBoardPress={() => Feeddo.showCommunityBoard()}
/>
```

---

## Understanding `Feeddo.init()`

```tsx
const userId = await Feeddo.init({
  // Required: Your API key from feeddo.dev
  apiKey: 'fdo_your_api_key_here',

  // Optional: Your app's user ID (links Feeddo to your system)
  externalUserId: 'user_12345',

  // Optional: User's display name (used in chats and comments)
  userName: 'Jane Doe',

  // Optional: User's email
  email: 'jane@example.com',

  // Optional: Segment your users (e.g., 'free', 'trial', 'enterprise')
  userSegment: 'enterprise',

  // Optional: Track subscription status
  subscriptionStatus: 'active',

  // Optional: Any arbitrary metadata to track
  customAttributes: {
    plan: 'pro',
    signupDate: '2026-01-01',
    teamSize: 12,
  },

  // Optional: Enable/disable in-app banner notifications (default: true)
  isInAppNotificationOn: true,

  // Optional: Theme for notifications
  theme: FeeddoTheme.dark(),

  // Optional: Duration in ms for in-app banner (default: 10000)
  notificationDuration: 10000,

  // Optional: Remote push token (APNs or FCM)
  pushToken: 'device-push-token',

  // Optional: Push provider ('fcm' | 'apns' | 'onesignal')
  pushProvider: FeeddoPushProvider.fcm,
});
```

**Returns:** The `userId` managed by Feeddo for this user.

---

## Push Notifications Setup (iOS & Android)

Push notifications ensure users receive developer replies, task progress, comments, and release announcements even when your app is backgrounded or closed.

### Option A: iOS Direct APNs (`FeeddoPushNotificationApns` — Zero `AppDelegate` Code)

If your app targets iOS (or you want direct Apple APNs on iOS without Firebase), use the built-in `FeeddoPushNotificationApns` bridge:

1. **Xcode Setup:** Enable **Push Notifications** in **Signing & Capabilities** (adds `aps-environment` to your `.entitlements`), and add `NSUserNotificationsUsageDescription` to `Info.plist`.
2. **Initialize & Wire to Feeddo:**
   ```tsx
   import { useEffect } from 'react';
   import {
     Feeddo,
     FeeddoPushProvider,
     FeeddoPushNotificationApns,
   } from 'feeddo-react-native';

   useEffect(() => {
     let sub: { cancel(): void } | undefined;

     (async () => {
       await FeeddoPushNotificationApns.instance.initialize();

       await Feeddo.init({
         apiKey: '<YOUR_FEEDDO_API_KEY>',
         pushToken: FeeddoPushNotificationApns.instance.token ?? undefined,
         pushProvider: FeeddoPushProvider.apns,
         isInAppNotificationOn: true,
       });

       sub = FeeddoPushNotificationApns.instance.attachToFeeddo({
         onToken: (token) =>
           Feeddo.registerPushToken({
             pushToken: token,
             pushProvider: FeeddoPushProvider.apns,
           }),
         onNotificationTap: (payload) => Feeddo.handleNotificationTap(payload),
         onForegroundNotification: (payload) =>
           Feeddo.handleForegroundNotification(payload),
       });
     })();

     return () => sub?.cancel();
   }, []);
   ```
3. **Request Permission Contextually** (in Settings, Onboarding, or right when opening Support):
   ```tsx
   await FeeddoPushNotificationApns.instance.requestNotificationPermissions();
   ```
4. **Feeddo Server Setup:** In [feeddo.dev](https://feeddo.dev) → **Settings → Notifications → Apple (APNs)**, enter your Team ID, Key ID, Bundle ID (Topic), Environment (**Sandbox** for Debug/Simulator, **Production** for TestFlight/App Store), and upload your `.p8` key.

### Option B: Cross-Platform iOS + Android (`@react-native-firebase/messaging`)

1. In [Firebase Console](https://console.firebase.google.com/) → **Project Settings → Service accounts**, generate a private key (JSON) and upload it in [feeddo.dev](https://feeddo.dev) → **Settings → Notifications → Google (FCM)**.
2. Wire Firebase Messaging handlers into Feeddo:

```tsx
import messaging from '@react-native-firebase/messaging';
import { Feeddo, FeeddoPushProvider } from 'feeddo-react-native';

// 1. Request permission & register token
await messaging().requestPermission();
const token = await messaging().getToken();

await Feeddo.init({
  apiKey: '<YOUR_FEEDDO_API_KEY>',
  pushToken: token,
  pushProvider: FeeddoPushProvider.fcm,
});

// 2. Token refresh listener
messaging().onTokenRefresh((newToken) => {
  Feeddo.registerPushToken({
    pushToken: newToken,
    pushProvider: FeeddoPushProvider.fcm,
  });
});

// 3. Notification opened from background
messaging().onNotificationOpenedApp((remoteMessage) => {
  if (remoteMessage.data) {
    Feeddo.handleNotificationTap(remoteMessage.data);
  }
});

// 4. Notification opened from terminated state
messaging()
  .getInitialNotification()
  .then((remoteMessage) => {
    if (remoteMessage?.data) {
      Feeddo.handleNotificationTap(remoteMessage.data);
    }
  });

// 5. In-app banner for foreground notifications
messaging().onMessage(async (remoteMessage) => {
  Feeddo.handleForegroundNotification(remoteMessage.data ?? {}, {
    title: remoteMessage.notification?.title,
    message: remoteMessage.notification?.body,
  });
});
```

---

## Customizing Themes & Colors

Feeddo includes Dark and Light themes, plus custom color overrides:

```tsx
import { Feeddo, FeeddoTheme } from 'feeddo-react-native';

// Default Dark theme
Feeddo.show({ theme: FeeddoTheme.dark() });

// Light theme
Feeddo.show({ theme: FeeddoTheme.light() });

// Custom Brand Colors
const myTheme = new FeeddoTheme({
  isDark: true,
  colors: {
    background: '#1A1A2E',
    textPrimary: '#FFFFFF',
    textSecondary: '#B0B0B0',
    primary: '#00D9FF',
    cardBackground: '#252540',
    surface: '#252540',
    appBarBackground: '#1A1A2E',
    success: '#4CAF50',
    error: '#FF5252',
    border: '#3A3A5C',
    divider: '#2A2A3E',
  },
});

Feeddo.show({ theme: myTheme });
```

---

## Unread Message Badge

```tsx
import { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { Feeddo } from 'feeddo-react-native';

export function SupportTabIcon() {
  const [unread, setUnread] = useState(Feeddo.unreadMessageCount);

  useEffect(() => {
    return Feeddo.subscribeUnreadCount((count) => {
      setUnread(count);
    });
  }, []);

  return (
    <View>
      {unread > 0 && (
        <View style={{ backgroundColor: '#EF4444', borderRadius: 10, paddingHorizontal: 6 }}>
          <Text style={{ color: '#fff', fontSize: 12 }}>{unread}</Text>
        </View>
      )}
    </View>
  );
}
```

---

## User Logout & Cleanup

When a user logs out of your app, call `Feeddo.dispose()` to reset SDK state, disconnect WebSockets, and clear active notifications:

```tsx
Feeddo.dispose();
```

---

## License

MIT License - see [LICENSE](./LICENSE) for details.
