# Feeddo React Native Example App

This example showcases the complete feature set of the `feeddo-react-native` SDK.

## Features Demonstrated

1. **Root Integration**: `FeeddoProvider` wrapping the root component tree.
2. **User Initialization**: `Feeddo.init()` with API key, external user ID, subscription status, and custom attributes.
3. **User Profile Updates**: Updating display name and subscription segment.
4. **Custom Themes**: Launching Feeddo with Default Dark, Clean Light, and a Custom Indigo/Purple Gradient theme.
5. **Support & AI Chat**: Launching the conversational support interface.
6. **Community Board**: Directly opening feature voting and public bug tracking (`Feeddo.showCommunityBoard()`).
7. **Drop-in Feedback Card**: Embedding `<FeeddoFeedbackCard />` directly into existing app views.
8. **Real-time Live Badges**: Subscribing to unread message counts with `Feeddo.subscribeUnreadCount()`.
9. **Desktop/Tablet Floating Modal**: Responsive Intercom-style card overlay on large displays.

## Running the Example

```bash
# From feeddo_react_native:
npm run build

# Inside example:
cd example
npm install
npm run start
```
