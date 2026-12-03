import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Ticket } from '../../models/Ticket';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from '../components/FeeddoIcon';
import { TicketCard } from '../components/TicketCard';
import { TicketDetailsSheet } from '../components/TicketDetailsSheet';
import { FeeddoInternal } from '../../FeeddoClient';

interface FeeddoTicketsScreenProps {
  theme: FeeddoTheme;
  onBack: () => void;
  onOpenConversation?: (conversationId: string) => void;
}

export const FeeddoTicketsScreen: React.FC<FeeddoTicketsScreenProps> = ({
  theme,
  onBack,
  onOpenConversation,
}) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await FeeddoInternal.instance.getTickets();
      setTickets(list);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* AppBar */}
      <View
        style={[
          styles.appBar,
          {
            backgroundColor: theme.colors.appBarBackground,
            borderBottomColor: `${theme.colors.divider}1A`,
          },
        ]}
      >
        <TouchableOpacity activeOpacity={0.8} onPress={onBack} style={styles.backButton}>
          <FeeddoIcon name="arrow_back" size={20} color={theme.colors.iconColor} />
        </TouchableOpacity>
        <Text style={[styles.appBarTitle, { color: theme.colors.textPrimary }]}>
          Tickets
        </Text>
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={[styles.errorText, { color: theme.colors.textPrimary }]}>
            {`Error: ${error}`}
          </Text>
          <TouchableOpacity onPress={loadTickets} style={styles.retryButton}>
            <Text style={[styles.retryText, { color: theme.colors.primary }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : tickets.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={[styles.emptyText, { color: theme.colors.textPrimary }]}>
            No tickets yet
          </Text>
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <TicketCard
              ticket={item}
              theme={theme}
              onTap={() => setSelectedTicket(item)}
            />
          )}
        />
      )}

      {/* Ticket Details Sheet */}
      <TicketDetailsSheet
        visible={Boolean(selectedTicket)}
        ticket={selectedTicket ?? undefined}
        onClose={() => setSelectedTicket(null)}
        onOpenConversation={onOpenConversation}
        theme={theme}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 6,
    marginRight: 10,
  },
  appBarTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
});
