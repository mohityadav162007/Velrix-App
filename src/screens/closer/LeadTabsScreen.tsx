import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useStore } from '../../store/useStore';
import { leadService } from '../../services/leadService';
import { LeadCard } from '../../components/LeadCard';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { Lead, LeadStatus } from '../../types';

const TAB_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Follow-up', 'Closed', 'Lost'];

export const LeadTabsScreen: React.FC = () => {
  const { user, leads, setLeads, isLoading, setLoading } = useStore();
  const [activeTab, setActiveTab] = useState<LeadStatus>('New');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (leads.length === 0) fetchLeads();
  }, []);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const data = await leadService.fetchLeads(user?.id, user?.role);
      setLeads(data);
    } catch {
      // Error handled by store
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLeads();
    setRefreshing(false);
  }, []);

  const filteredLeads = leads.filter((lead) => lead.status === activeTab);

  const renderLead = ({ item }: { item: Lead }) => (
    <LeadCard lead={item} showActions={false} onAssigned={() => fetchLeads()} />
  );

  if (isLoading && leads.length === 0) {
    return <LoadingSpinner message="Loading leads..." />;
  }

  // Bypass Prevention: Ensure Closers don't ignore "New" leads by blocking the Pipeline view
  const hasUnprocessedLead = user?.role === 'closer' && leads.some(l => l.status === 'New');
  if (hasUnprocessedLead && activeTab !== 'New') {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>All Leads</Text>
        </View>
        <View style={[styles.emptyState, { paddingTop: 100, paddingHorizontal: 20 }]}>
          <Text style={{ fontSize: 48, marginBottom: 16 }}>🔒</Text>
          <Text style={[styles.headerTitle, { fontSize: 20, textAlign: 'center', marginBottom: 8 }]}>
            Queue Locked
          </Text>
          <Text style={[styles.emptyText, { textAlign: 'center', color: '#6B7280' }]}>
            You have unprocessed "New" leads. Please process them in the Queue tab first before viewing your full pipeline.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>All Leads</Text>
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {TAB_STATUSES.map((status) => {
          const count = leads.filter((l) => l.status === status).length;
          return (
            <TouchableOpacity
              key={status}
              style={[styles.tab, activeTab === status && styles.tabActive]}
              onPress={() => setActiveTab(status)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeTab === status && styles.tabTextActive]}>
                {status}
              </Text>
              <View style={[styles.badge, activeTab === status && styles.badgeActive]}>
                <Text style={[styles.badgeText, activeTab === status && styles.badgeTextActive]}>
                  {count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Lead List */}
      <FlatList
        data={filteredLeads}
        renderItem={renderLead}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No {activeTab.toLowerCase()} leads</Text>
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
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1F2937',
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#6366F1',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  tabTextActive: {
    color: '#6366F1',
  },
  badge: {
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 4,
  },
  badgeActive: {
    backgroundColor: '#EEF2FF',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  badgeTextActive: {
    color: '#6366F1',
  },
  listContent: {
    paddingBottom: 32,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
});
