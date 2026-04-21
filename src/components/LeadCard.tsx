import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Linking,
  StyleSheet,
  Alert,
  Modal,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { Lead, User } from '../types';
import { leadService } from '../services/leadService';
import { useStore } from '../store/useStore';

interface LeadCardProps {
  lead: Lead;
  showActions?: boolean;
  onStatusUpdate?: (status: Lead['status']) => void;
  onAssigned?: (leadId: string, closerId: string) => void;
}

export const LeadCard: React.FC<LeadCardProps> = ({
  lead,
  showActions = false,
  onStatusUpdate,
  onAssigned,
}) => {
  const { user } = useStore();
  const isFounder = user?.role === 'founder';

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [closers, setClosers] = useState<User[]>([]);
  const [loadingClosers, setLoadingClosers] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const handleCall = () => {
    if (lead.phone_or_instagram) {
      if (lead.phone_or_instagram.startsWith('http')) {
        Linking.openURL(lead.phone_or_instagram);
      } else {
        Linking.openURL(`tel:${lead.phone_or_instagram}`);
      }
    }
  };

  const handleLost = () => {
    Alert.alert(
      'Mark as Lost',
      'Are you sure you want to mark this lead as Lost? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: () => onStatusUpdate?.('Lost'),
        },
      ]
    );
  };

  const openAssignModal = async () => {
    setShowAssignModal(true);
    setLoadingClosers(true);
    try {
      const data = await leadService.fetchClosers();
      setClosers(data);
    } catch (error) {
      console.error('Failed to fetch closers:', error);
    } finally {
      setLoadingClosers(false);
    }
  };

  const handleAssign = async (closer: User) => {
    setAssigning(true);
    try {
      await leadService.assignLead(lead.id, closer.id);
      setShowAssignModal(false);
      onAssigned?.(lead.id, closer.id);
      Alert.alert('✅ Assigned', `Lead assigned to ${closer.name}`);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to assign lead');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.name}>{lead.name || 'Unnamed Lead'}</Text>
        <View style={[styles.statusBadge, statusColors[lead.status]]}>
          <Text style={styles.statusText}>{lead.status}</Text>
        </View>
      </View>

      {/* Details */}
      <View style={styles.details}>
        {lead.phone_or_instagram && (
          <View style={styles.row}>
            <Text style={styles.label}>Contact</Text>
            <Text style={styles.value} numberOfLines={1}>{lead.phone_or_instagram}</Text>
          </View>
        )}
        {lead.niche && (
          <View style={styles.row}>
            <Text style={styles.label}>Niche</Text>
            <Text style={styles.value}>{lead.niche}</Text>
          </View>
        )}
        {lead.website && (
          <View style={styles.row}>
            <Text style={styles.label}>Website</Text>
            <Text style={styles.value} numberOfLines={1}>{lead.website}</Text>
          </View>
        )}
        {lead.email && (
          <View style={styles.row}>
            <Text style={styles.label}>Email</Text>
            <Text style={styles.value} numberOfLines={1}>{lead.email}</Text>
          </View>
        )}
        {lead.notes && (
          <View style={styles.row}>
            <Text style={styles.label}>Notes</Text>
            <Text style={styles.value}>{lead.notes}</Text>
          </View>
        )}
        {/* Show current assignee */}
        {lead.assigned_to && (
          <View style={styles.row}>
            <Text style={styles.label}>Assigned</Text>
            <View style={styles.assignedBadge}>
              <Text style={styles.assignedBadgeText}>✓ Assigned</Text>
            </View>
          </View>
        )}
      </View>

      {/* Call Button */}
      {lead.phone_or_instagram && (
        <TouchableOpacity style={styles.callButton} onPress={handleCall} activeOpacity={0.7}>
          <Text style={styles.callButtonText}>📞  Call / Open</Text>
        </TouchableOpacity>
      )}

      {/* Assign to Closer Button (Founder only) */}
      {isFounder && (
        <TouchableOpacity
          style={[styles.assignButton, lead.assigned_to && styles.assignButtonReassign]}
          onPress={openAssignModal}
          activeOpacity={0.7}
        >
          <Text style={styles.assignButtonIcon}>{lead.assigned_to ? '🔄' : '👤'}</Text>
          <Text style={[styles.assignButtonText, lead.assigned_to && styles.reassignText]}>
            {lead.assigned_to ? 'Reassign Closer' : 'Assign to Closer'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Status Action Buttons */}
      {showActions && onStatusUpdate && lead.status !== 'Closed' && lead.status !== 'Lost' && (
        <View style={styles.actions}>
          <Text style={styles.actionsLabel}>Update Status:</Text>
          <View style={styles.buttonRow}>
            {lead.status !== 'Contacted' && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#3B82F6' }]}
                onPress={() => onStatusUpdate('Contacted')}
              >
                <Text style={styles.actionBtnText}>Contacted</Text>
              </TouchableOpacity>
            )}
            {lead.status !== 'Follow-up' && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#F59E0B' }]}
                onPress={() => onStatusUpdate('Follow-up')}
              >
                <Text style={styles.actionBtnText}>Follow-up</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#10B981' }]}
              onPress={() => onStatusUpdate('Closed')}
            >
              <Text style={styles.actionBtnText}>Closed</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#EF4444' }]}
              onPress={handleLost}
            >
              <Text style={styles.actionBtnText}>Lost</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ─── Assign Modal ───────────────────────── */}
      <Modal
        visible={showAssignModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAssignModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Assign Lead</Text>
                <Text style={styles.modalSubtitle}>
                  {lead.name || 'This lead'} → Select a closer
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowAssignModal(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Closer List */}
            {loadingClosers ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator color="#6366F1" size="large" />
                <Text style={styles.modalLoadingText}>Loading closers...</Text>
              </View>
            ) : closers.length === 0 ? (
              <View style={styles.modalEmpty}>
                <Text style={styles.modalEmptyIcon}>👤</Text>
                <Text style={styles.modalEmptyText}>No closers found</Text>
                <Text style={styles.modalEmptySub}>Add closer accounts first</Text>
              </View>
            ) : (
              <FlatList
                data={closers}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.closerListContent}
                renderItem={({ item: closer }) => {
                  const isCurrentlyAssigned = lead.assigned_to === closer.id;
                  return (
                    <TouchableOpacity
                      style={[
                        styles.closerItem,
                        isCurrentlyAssigned && styles.closerItemActive,
                      ]}
                      onPress={() => handleAssign(closer)}
                      disabled={assigning}
                      activeOpacity={0.7}
                    >
                      <View style={[
                        styles.closerAvatar,
                        isCurrentlyAssigned && styles.closerAvatarActive,
                      ]}>
                        <Text style={styles.closerAvatarText}>
                          {closer.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.closerInfo}>
                        <Text style={styles.closerName}>{closer.name}</Text>
                        <Text style={styles.closerEmail}>{closer.email}</Text>
                      </View>
                      {isCurrentlyAssigned ? (
                        <View style={styles.currentBadge}>
                          <Text style={styles.currentBadgeText}>Current</Text>
                        </View>
                      ) : (
                        <View style={styles.assignBadge}>
                          <Text style={styles.assignBadgeText}>Assign</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                }}
              />
            )}

            {assigning && (
              <View style={styles.assigningOverlay}>
                <ActivityIndicator color="#FFFFFF" size="large" />
                <Text style={styles.assigningText}>Assigning...</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const statusColors: Record<string, any> = {
  New: { backgroundColor: '#DBEAFE' },
  Contacted: { backgroundColor: '#BFDBFE' },
  'Follow-up': { backgroundColor: '#FEF3C7' },
  Closed: { backgroundColor: '#D1FAE5' },
  Lost: { backgroundColor: '#FEE2E2' },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  details: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    width: 70,
  },
  value: {
    fontSize: 14,
    color: '#1F2937',
    flex: 1,
  },
  assignedBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 8,
  },
  assignedBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  callButton: {
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  callButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  // ─── Assign Button ─────────────────────────────
  assignButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 10,
    gap: 8,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  assignButtonReassign: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#6366F1',
    shadowOpacity: 0,
    elevation: 0,
  },
  assignButtonIcon: {
    fontSize: 16,
  },
  assignButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  reassignText: {
    color: '#6366F1',
  },

  // ─── Status Actions ────────────────────────────
  actions: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 16,
  },
  actionsLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },

  // ─── Modal ─────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
    minHeight: 300,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1F2937',
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 4,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6B7280',
  },

  // ─── Closer List ───────────────────────────────
  closerListContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 40,
  },
  closerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: '#F9FAFB',
    gap: 14,
  },
  closerItemActive: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1.5,
    borderColor: '#6366F1',
  },
  closerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closerAvatarActive: {
    backgroundColor: '#6366F1',
  },
  closerAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#374151',
  },
  closerInfo: {
    flex: 1,
  },
  closerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  closerEmail: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  currentBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  currentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  assignBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  assignBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
  },

  // ─── Loading / Empty States ────────────────────
  modalLoading: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  modalLoadingText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  modalEmpty: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  modalEmptyIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  modalEmptyText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },
  modalEmptySub: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 4,
  },
  assigningOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(99, 102, 241, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 12,
  },
  assigningText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
