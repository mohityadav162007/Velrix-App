import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useStore } from '../../store/useStore';
import { leadService } from '../../services/leadService';
import { earningsService } from '../../services/earningsService';
import { LoadingSpinner } from '../../components/LoadingSpinner';

export const PerformanceScreen: React.FC = () => {
  const { user, leads, setLeads, earnings, setEarnings, isLoading, setLoading } = useStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [leadsData, earningsData] = await Promise.all([
        leadService.fetchLeads(user?.id, user?.role),
        earningsService.fetchEarnings(user?.id, user?.role),
      ]);
      setLeads(leadsData);
      setEarnings(earningsData);
    } catch {
      // Handled
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, []);

  const totalSubmitted = leads.length;
  const totalConverted = leads.filter((l) => l.status === 'Closed').length;
  const conversionRate = totalSubmitted > 0 ? ((totalConverted / totalSubmitted) * 100).toFixed(1) : '0';
  const totalEarnings = earnings.reduce((sum, e) => sum + (e.social_amount || 0), 0);

  if (isLoading && leads.length === 0) {
    return <LoadingSpinner message="Loading performance..." />;
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Performance</Text>
        <Text style={styles.headerSubtitle}>Your lead submission stats</Text>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#EEF2FF' }]}>
          <Text style={styles.statValue}>{totalSubmitted}</Text>
          <Text style={styles.statLabel}>Leads Submitted</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#D1FAE5' }]}>
          <Text style={[styles.statValue, { color: '#059669' }]}>{totalConverted}</Text>
          <Text style={styles.statLabel}>Converted</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#FEF3C7' }]}>
          <Text style={[styles.statValue, { color: '#D97706' }]}>{conversionRate}%</Text>
          <Text style={styles.statLabel}>Conversion Rate</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#FCE7F3' }]}>
          <Text style={[styles.statValue, { color: '#DB2777' }]}>₹{totalEarnings.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Total Earnings</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1F2937',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    marginTop: 16,
    gap: 8,
  },
  statCard: {
    width: '48%',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    flexGrow: 1,
    marginHorizontal: 4,
  },
  statValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#4F46E5',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 4,
  },
});
