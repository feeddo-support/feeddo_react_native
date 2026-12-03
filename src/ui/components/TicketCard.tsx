import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ticket } from '../../models/Ticket';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from './FeeddoIcon';

interface TicketCardProps {
  ticket: Ticket;
  onTap?: () => void;
  theme: FeeddoTheme;
}

export const TicketCard: React.FC<TicketCardProps> = ({
  ticket,
  onTap,
  theme,
}) => {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onTap}
      style={[
        styles.cardContainer,
        {
          backgroundColor: theme.colors.cardBackground,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {/* Top row */}
      <View style={styles.topRow}>
        <View style={styles.ticketLabelRow}>
          <FeeddoIcon name="ticket" size={15} color="#3B82F6" />
          <Text style={[styles.ticketLabel, { color: theme.colors.textSecondary }]}>
            TICKET
          </Text>
        </View>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: ticket.isResolved
                ? 'rgba(34, 197, 94, 0.12)'
                : 'rgba(245, 158, 11, 0.12)',
              borderColor: ticket.isResolved
                ? 'rgba(34, 197, 94, 0.25)'
                : 'rgba(245, 158, 11, 0.25)',
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: ticket.isResolved ? theme.colors.success : '#F59E0B' },
            ]}
          >
            {ticket.isResolved ? 'RESOLVED' : 'OPEN'}
          </Text>
        </View>
      </View>

      {/* Title */}
      <Text style={[styles.title, { color: theme.colors.cardText }]} numberOfLines={1}>
        {ticket.title}
      </Text>

      {/* Description */}
      {Boolean(ticket.description) && (
        <Text
          style={[styles.description, { color: theme.colors.textSecondary }]}
          numberOfLines={2}
        >
          {ticket.description}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ticketLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 6,
    letterSpacing: 0.5,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  description: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
});
