import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { useStore } from '../../store/useStore';
import { earningsService } from '../../services/earningsService';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { Earning } from '../../types';

export const EarningsScreen: React.FC = () => {
  const { earnings, setEarnings, user, isLoading, setLoading } = useStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchEarnings();
  }, []);

  const fetchEarnings = async () => {
    try {
      setLoading(true);
      const data = await earningsService.fetchEarnings(user?.id, user?.role);
      setEarnings(data);
    } catch {
      // Error handled
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchEarnings();
    setRefreshing(false);
  }, []);

  // Calculate totals based on role
  const totalEarnings = earnings.reduce((sum, e) => {
    if (user?.role === 'closer') return sum + (e.closer_amount || 0);
    if (user?.role === 'social') return sum + (e.social_amount || 0);
    return sum + (e.closer_amount || 0) + (e.social_amount || 0);
  }, 0);

  const renderEarning = ({ item }: { item: Earning }) => {
    const amount = user?.role === 'closer'
      ? item.closer_amount
      : user?.role === 'social'
        ? item.social_amount
        : item.closer_amount + item.social_amount;

    return (
      <View style={styles.earningCard}>
        <View style={styles.earningRow}>
          <View>
            <Text style={styles.dealLabel}>Deal</Text>
            <Text style={styles.dealValue}>₹{item.deal_value?.toLocaleString() || '0'}</Text>
          </View>
          <View style={styles.amountContainer}>
            <Text style={styles.commLabel}>Your Commission</Text>
            <Text style={styles.commValue}>₹{amount?.toLocaleString() || '0'}</Text>
          </View>
        </View>
        <Text style={styles.dateText}>
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}
        </Text>
      </View>
    );
  };

  if (isLoading && earnings.length === 0) {
    return <LoadingSpinner message="Loading earnings..." />;
  }

  return (
    <View style={styles.container}>
      {/* Total Earnings Card */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total Earnings</Text>
        <Text style={styles.totalAmount}>₹{totalEarnings.toLocaleString()}</Text>
        <Text style={styles.totalSub}>
          {earnings.length} deal{earnings.length !== 1 ? 's' : ''} closed
        </Text>
      </View>

      {/* Deals List */}
      <Text style={styles.sectionTitle}>Deal Breakdown</Text>
      <FlatList
        data={earnings}
        renderItem={renderEarning}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>💰</Text>
            <Text style={styles.emptyText}>No earnings yet</Text>
            <Text style={styles.emptySubtext}>Close deals to start earning!</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  totalCard: {
    backgroundColor: '#6366F1',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
  },
  totalAmount: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  totalSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 12,
  },
  listContent: {
    paddingBottom: 32,
  },
  earningCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  earningRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  dealLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  dealValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginTop: 2,
  },
  amountContainer: {
    alignItems: 'flex-end',
  },
  commLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  commValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
    marginTop: 2,
  },
  dateText: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#374151',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
});
