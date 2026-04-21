import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useStore } from '../../store/useStore';
import { supabase } from '../../config/supabase';
import { useNavigation } from '@react-navigation/native';
import { LeadCard } from '../../components/LeadCard';

type RoleFilter = 'founder' | 'closer' | 'social';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 56) / 2;

export const FounderHomeScreen: React.FC = () => {
  const { user } = useStore();
  const navigation = useNavigation<any>();
  const [selectedRole, setSelectedRole] = useState<RoleFilter>('founder');
  const [stats, setStats] = useState({
    totalLeads: 0,
    assignedLeads: 0,
    newLeads: 0,
    closedLeads: 0,
    lostLeads: 0,
    totalClosers: 0,
    totalSocial: 0,
    totalEarnings: 0,
  });
  const [recentLeads, setRecentLeads] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [leadsRes, usersRes, earningsRes] = await Promise.all([
        supabase.from('leads').select('*').order('created_at', { ascending: false }),
        supabase.from('users').select('role'),
        supabase.from('earnings').select('deal_value'),
      ]);

      const leads = leadsRes.data || [];
      const users = usersRes.data || [];
      const earnings = earningsRes.data || [];

      const totalEarnings = earnings.reduce((sum: number, e: any) => sum + (e.deal_value || 0), 0);

      setStats({
        totalLeads: leads.length,
        assignedLeads: leads.filter((l: any) => l.assigned_to).length,
        newLeads: leads.filter((l: any) => l.status === 'New').length,
        closedLeads: leads.filter((l: any) => l.status === 'Closed').length,
        lostLeads: leads.filter((l: any) => l.status === 'Lost').length,
        totalClosers: users.filter((u: any) => u.role === 'closer').length,
        totalSocial: users.filter((u: any) => u.role === 'social').length,
        totalEarnings,
      });

      // Get latest 5 unassigned leads for the Founder to assign
      const unassigned = leads.filter((l: any) => !l.assigned_to).slice(0, 5);
      setRecentLeads(unassigned);
    } catch {
      // Handled
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'New': return '#6366F1';
      case 'Contacted': return '#3B82F6';
      case 'Follow-up': return '#F59E0B';
      case 'Closed': return '#10B981';
      case 'Lost': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'New': return '🆕';
      case 'Contacted': return '📞';
      case 'Follow-up': return '🔄';
      case 'Closed': return '✅';
      case 'Lost': return '❌';
      default: return '📋';
    }
  };

  const quickActions = [
    { icon: '👤+', label: 'ADD LEAD', color: '#6366F1', bgColor: '#EEF2FF', onPress: () => navigation.navigate('AddLead') },
    { icon: '📊', label: 'REPORTS', color: '#374151', bgColor: '#F3F4F6', onPress: () => {} },
    { icon: '💬', label: 'MESSAGES', color: '#374151', bgColor: '#F3F4F6', onPress: () => navigation.navigate('Chat') },
    { icon: '⚙️', label: 'SETTINGS', color: '#374151', bgColor: '#F3F4F6', onPress: () => {} },
  ];

  const roleFilters: { key: RoleFilter; label: string; icon: string }[] = [
    { key: 'founder', label: 'Founder', icon: '🏠' },
    { key: 'closer', label: 'Closer', icon: '📋' },
    { key: 'social', label: 'Social', icon: '📱' },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Welcome Section */}
      <View style={styles.welcomeSection}>
        <Text style={styles.welcomeLabel}>WELCOME BACK</Text>
        <Text style={styles.welcomeGreeting}>{getGreeting()}, {user?.name || 'Founder'}</Text>
      </View>

      {/* Role Filter Tabs */}
      <View style={styles.roleTabsContainer}>
        {roleFilters.map((role) => (
          <TouchableOpacity
            key={role.key}
            style={[
              styles.roleTab,
              selectedRole === role.key && styles.roleTabActive,
            ]}
            onPress={() => setSelectedRole(role.key)}
            activeOpacity={0.7}
          >
            <Text style={[
              styles.roleTabIcon,
              selectedRole === role.key && styles.roleTabIconActive,
            ]}>{role.icon}</Text>
            <Text style={[
              styles.roleTabText,
              selectedRole === role.key && styles.roleTabTextActive,
            ]}>{role.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Stats Cards */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <View style={[styles.statIconContainer, { backgroundColor: '#EEF2FF' }]}>
            <Text style={styles.statIcon}>🔍</Text>
          </View>
          <Text style={styles.statValue}>{stats.assignedLeads}</Text>
          <Text style={styles.statLabel}>ASSIGNED LEADS</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIconContainer, { backgroundColor: '#F0FDF4' }]}>
            <Text style={styles.statIcon}>💰</Text>
          </View>
          <Text style={styles.statValue}>
            ${stats.totalEarnings.toLocaleString()}
          </Text>
          <Text style={styles.statLabel}>TOTAL EARNINGS</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>QUICK ACTIONS</Text>
        <TouchableOpacity>
          <Text style={styles.moreButton}>•••</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.quickActionsRow}>
        {quickActions.map((action, index) => (
          <TouchableOpacity
            key={index}
            style={styles.quickActionItem}
            onPress={action.onPress}
            activeOpacity={0.7}
          >
            <View style={[styles.quickActionIcon, {
              backgroundColor: action.bgColor,
            }]}>
              <Text style={{ fontSize: 20 }}>{action.icon}</Text>
            </View>
            <Text style={styles.quickActionLabel}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Unassigned Leads to Action */}
      <Text style={[styles.sectionTitle, { paddingHorizontal: 20, marginTop: 28, marginBottom: 14 }]}>
        UNASSIGNED LEADS
      </Text>
      <View style={styles.tasksList}>
        {recentLeads.length > 0 ? (
          recentLeads.map((lead, index) => (
            <LeadCard
              key={lead.id || index}
              lead={lead}
              showActions={false}
              onAssigned={() => fetchStats()}
            />
          ))
        ) : (
          <View style={styles.emptyTasks}>
            <Text style={styles.emptyTasksIcon}>📋</Text>
            <Text style={styles.emptyTasksText}>No unassigned leads</Text>
            <Text style={styles.emptyTasksSub}>All leads have been properly assigned</Text>
          </View>
        )}
      </View>

      {/* Team Summary */}
      <Text style={[styles.sectionTitle, { paddingHorizontal: 20, marginTop: 28, marginBottom: 14 }]}>
        TEAM OVERVIEW
      </Text>
      <View style={styles.teamRow}>
        <View style={styles.teamCard}>
          <Text style={styles.teamIcon}>🎯</Text>
          <Text style={styles.teamValue}>{stats.totalClosers}</Text>
          <Text style={styles.teamLabel}>Closers</Text>
        </View>
        <View style={styles.teamCard}>
          <Text style={styles.teamIcon}>📱</Text>
          <Text style={styles.teamValue}>{stats.totalSocial}</Text>
          <Text style={styles.teamLabel}>Social Mgrs</Text>
        </View>
        <View style={styles.teamCard}>
          <Text style={styles.teamIcon}>📈</Text>
          <Text style={styles.teamValue}>{stats.closedLeads}</Text>
          <Text style={styles.teamLabel}>Closed</Text>
        </View>
        <View style={styles.teamCard}>
          <Text style={styles.teamIcon}>🔥</Text>
          <Text style={styles.teamValue}>{stats.newLeads}</Text>
          <Text style={styles.teamLabel}>New</Text>
        </View>
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  scrollContent: {
    paddingBottom: 24,
  },

  // ─── Welcome ───────────────────────────────────
  welcomeSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  welcomeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  welcomeGreeting: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1F2937',
    letterSpacing: -0.5,
  },

  // ─── Role Tabs ─────────────────────────────────
  roleTabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 20,
  },
  roleTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  roleTabActive: {
    backgroundColor: '#6366F1',
    shadowColor: '#6366F1',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  roleTabIcon: {
    fontSize: 14,
  },
  roleTabIconActive: {
    // no change needed
  },
  roleTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  roleTabTextActive: {
    color: '#FFFFFF',
  },

  // ─── Stats Cards ───────────────────────────────
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 6,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  statIcon: {
    fontSize: 18,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1,
  },

  // ─── Quick Actions ─────────────────────────────
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 28,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1.5,
  },
  moreButton: {
    fontSize: 18,
    color: '#9CA3AF',
    letterSpacing: 2,
  },
  quickActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 16,
  },
  quickActionItem: {
    alignItems: 'center',
    gap: 8,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
  },

  // ─── Tasks ─────────────────────────────────────
  tasksList: {
    paddingHorizontal: 16,
    gap: 10,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  taskAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 3,
  },
  taskSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  taskStatusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  emptyTasks: {
    alignItems: 'center',
    paddingVertical: 32,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  emptyTasksIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTasksText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },
  emptyTasksSub: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },

  // ─── Team ──────────────────────────────────────
  teamRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
  },
  teamCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  teamIcon: {
    fontSize: 20,
    marginBottom: 8,
  },
  teamValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1F2937',
  },
  teamLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#9CA3AF',
    marginTop: 4,
    letterSpacing: 0.3,
  },
});
