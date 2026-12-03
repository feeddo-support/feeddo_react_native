import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import {
  Feeddo,
  FeeddoProvider,
  FeeddoTheme,
  FeeddoPushProvider,
  FeeddoFeedbackCard,
} from 'feeddo-react-native';

const API_KEY = 'YOUR_FEEDDO_API_KEY';

function DemoScreen() {
  const [status, setStatus] = useState<string>('Ready to initialize');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    // Auto-initialize on app launch
    initFeeddo();

    // Listen to live unread count updates
    const unsubscribe = Feeddo.subscribeUnreadCount((count) => {
      setUnreadCount(count);
    });

    return unsubscribe;
  }, []);

  const initFeeddo = async () => {
    setIsLoading(true);
    setStatus('Initializing Feeddo...');

    try {
      const userId = await Feeddo.init({
        apiKey: API_KEY,
        subscriptionStatus: 'free',
        customAttributes: {
          signupDate: new Date().toISOString(),
          plan: 'basic',
        },
      });

      setStatus(`Feeddo initialized!\nUser ID: ${userId}`);
    } catch (e: any) {
      setStatus(`Initialization failed: ${e?.message || e}`);
    } finally {
      setIsLoading(false);
    }
  };

  const updateUser = async () => {
    setIsLoading(true);
    setStatus('Updating user...');

    try {
      await Feeddo.init({
        apiKey: API_KEY,
        userName: 'John Doe Updated',
        subscriptionStatus: 'premium',
        customAttributes: {
          plan: 'pro',
          lastUpdated: new Date().toISOString(),
        },
      });

      setStatus('User updated successfully!');
    } catch (e: any) {
      setStatus(`Update failed: ${e?.message || e}`);
    } finally {
      setIsLoading(false);
    }
  };

  const upsertCustomUser = async () => {
    setIsLoading(true);
    setStatus('Upserting custom user...');

    try {
      const userId = await Feeddo.init({
        apiKey: API_KEY,
        externalUserId: 'custom-user-456',
        userName: 'Jane Smith',
        email: 'jane@example.com',
        userSegment: 'power-user',
        subscriptionStatus: 'premium',
        customAttributes: {
          role: 'admin',
          preferences: { theme: 'dark', notifications: true },
        },
      });

      setStatus(`Custom user upserted!\nUser ID: ${userId}`);
    } catch (e: any) {
      setStatus(`Error: ${e?.message || e}`);
    } finally {
      setIsLoading(false);
    }
  };

  const clearUser = () => {
    Feeddo.dispose();
    setStatus('Feeddo state disposed & cleared.');
  };

  const customTheme = new FeeddoTheme({
    isDark: true,
    colors: {
      background: '#1A1A2E',
      backgroundGradient: ['#1A1A2E', '#16213E', '#0F3460'],
      textPrimary: '#FFFFFF',
      textSecondary: '#B0B0B0',
      cardBackground: '#252540',
      surface: '#252540',
      appBarBackground: '#1A1A2E',
      primary: '#00D9FF',
      iconColor: '#FFFFFF',
      closeButtonColor: '#FFFFFF',
      border: '#3A3A5C',
      divider: '#2A2A3E',
      cardText: '#FFFFFF',
    },
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1A1A2E" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Feeddo React Native Demo</Text>
          <Text style={styles.subtitle}>End User Support & Feedback Example</Text>
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount} unread</Text>
            </View>
          )}
        </View>

        {/* Status Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Status</Text>
          <Text style={styles.statusText}>{status}</Text>
          {isLoading && <ActivityIndicator color="#00D9FF" style={{ marginTop: 12 }} />}
        </View>

        {/* User Actions */}
        <Text style={styles.sectionHeader}>User Management</Text>
        <TouchableOpacity
          style={[styles.btn, styles.primaryBtn]}
          onPress={initFeeddo}
          disabled={isLoading}
        >
          <Text style={styles.btnText}>Initialize User</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, styles.secondaryBtn]}
          onPress={updateUser}
          disabled={isLoading}
        >
          <Text style={styles.btnText}>Update User</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, styles.secondaryBtn]}
          onPress={upsertCustomUser}
          disabled={isLoading}
        >
          <Text style={styles.btnText}>Upsert Custom User</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, styles.outlineBtn]}
          onPress={clearUser}
          disabled={isLoading}
        >
          <Text style={[styles.btnText, { color: '#EF4444' }]}>Clear Session</Text>
        </TouchableOpacity>

        {/* Support UI Actions */}
        <Text style={styles.sectionHeader}>Support & Feedback UI</Text>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#000000' }]}
          onPress={() =>
            Feeddo.show({
              theme: FeeddoTheme.dark(),
              desktopConstraints: { maxWidth: 370, maxHeight: 700 },
            })
          }
        >
          <Text style={styles.btnText}>Open Support (Default Dark)</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CCC' }]}
          onPress={() => Feeddo.show({ theme: FeeddoTheme.light() })}
        >
          <Text style={[styles.btnText, { color: '#000000' }]}>Open Support (Light)</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#312E81' }]}
          onPress={() => Feeddo.show({ theme: customTheme })}
        >
          <Text style={styles.btnText}>Open Support (Custom Theme)</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#7C3AED' }]}
          onPress={() => Feeddo.showCommunityBoard({ theme: FeeddoTheme.dark() })}
        >
          <Text style={styles.btnText}>Open Community Board</Text>
        </TouchableOpacity>

        {/* Drop-in Feedback Card */}
        <Text style={styles.sectionHeader}>Drop-in Feedback Card</Text>
        <FeeddoFeedbackCard
          title="Need help or have an idea?"
          description="Chat with our AI agent, report an issue, or request new features."
          onChatPress={() => Feeddo.show()}
          onBoardPress={() => Feeddo.showCommunityBoard()}
        />

        {/* Features Card */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Features Parity with Flutter SDK</Text>
          <Text style={styles.infoItem}>✓ Auto-collects platform and OS version</Text>
          <Text style={styles.infoItem}>✓ Auto-collects app version & device model</Text>
          <Text style={styles.infoItem}>✓ Supports custom user attributes & segments</Text>
          <Text style={styles.infoItem}>✓ Local session persistence (AsyncStorage / memory)</Text>
          <Text style={styles.infoItem}>✓ Real-time WebSocket live chat</Text>
          <Text style={styles.infoItem}>✓ Top slide-in in-app banner notifications</Text>
          <Text style={styles.infoItem}>✓ Desktop/Tablet floating popup window</Text>
          <Text style={styles.infoItem}>✓ Community board with upvoting & comments</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <FeeddoProvider>
      <DemoScreen />
    </FeeddoProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
    marginTop: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F8FAFC',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#94A3B8',
    marginTop: 6,
    textAlign: 'center',
  },
  badge: {
    marginTop: 10,
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 6,
  },
  statusText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 20,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 16,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: '#4F46E5',
  },
  secondaryBtn: {
    backgroundColor: '#2563EB',
  },
  outlineBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  btnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  infoCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 18,
    marginTop: 24,
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#38BDF8',
    marginBottom: 12,
  },
  infoItem: {
    fontSize: 13,
    color: '#E2E8F0',
    lineHeight: 22,
  },
});
