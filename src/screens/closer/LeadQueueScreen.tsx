import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useStore } from '../../store/useStore';
import { leadService } from '../../services/leadService';
import { LeadCard } from '../../components/LeadCard';
import { Toast } from '../../components/Toast';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { LeadStatus } from '../../types';

export const LeadQueueScreen: React.FC = () => {
  const { user, leads, currentLeadIndex, setLeads, updateLeadStatus, incrementLeadIndex, setLoading, isLoading } = useStore();
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' | 'warning' });
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const data = await leadService.fetchLeads(user?.id, user?.role);
      setLeads(data);
    } catch (error: any) {
      setToast({ visible: true, message: error.message || 'Failed to fetch leads', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLeads();
    setRefreshing(false);
  }, []);

  // Get current lead (first lead with status 'New' or first unprocessed lead)
  // To enforce the "Show FIRST lead ONLY" rule, we pick the `currentLeadIndex` if there's no New leads,
  // but if the current lead is New, they MUST update its status.
  const currentLead = leads.length > 0 ? leads[currentLeadIndex] : null;

  // Enforce Queue lock if the current lead is New
  const isLocked = currentLead && currentLead.status === 'New';

  const handleStatusUpdate = async (status: LeadStatus) => {
    if (!currentLead || updating) return;

    // Block same-status updates
    if (currentLead.status === status) {
      setToast({ visible: true, message: `Status is already ${status}`, type: 'warning' });
      return;
    }

    setUpdating(true);
    try {
      await leadService.updateLeadStatus(currentLead.id, status);
      updateLeadStatus(currentLead.id, status);

      if (status === 'Closed') {
        setToast({ visible: true, message: '🎉 Deal closed! Commission calculated.', type: 'success' });
      } else if (status === 'Lost') {
        setToast({ visible: true, message: 'Lead marked as lost.', type: 'warning' });
      } else {
        setToast({ visible: true, message: `Status updated to ${status}`, type: 'success' });
      }

      // Unlock next lead: increment index
      incrementLeadIndex();
    } catch (error: any) {
      setToast({ visible: true, message: error.message || 'Failed to update status', type: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  if (isLoading && leads.length === 0) {
    return <LoadingSpinner message="Loading leads..." />;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Lead Queue</Text>
          <Text style={styles.headerSubtitle}>
            {leads.length > 0
              ? `Lead ${currentLeadIndex + 1} of ${leads.length}`
              : 'No leads assigned'}
          </Text>
        </View>

        {/* Current Lead Card */}
        {currentLead ? (
          <LeadCard
            lead={currentLead}
            showActions={true}
            onStatusUpdate={handleStatusUpdate}
          />
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No Leads in Queue</Text>
            <Text style={styles.emptyMessage}>
              New leads will appear here when assigned by the founder.
            </Text>
          </View>
        )}

        {/* Lock Warning */}
        {isLocked && currentLead && (
          <View style={styles.lockWarning}>
            <Text style={styles.lockIcon}>🔒</Text>
            <Text style={styles.lockText}>
              Update this lead's status to unlock the next lead
            </Text>
          </View>
        )}
      </ScrollView>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => setToast({ ...toast, visible: false })}
      />
    </View>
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
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  lockWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  lockIcon: {
    fontSize: 18,
  },
  lockText: {
    fontSize: 13,
    color: '#92400E',
    fontWeight: '500',
    flex: 1,
  },
});
