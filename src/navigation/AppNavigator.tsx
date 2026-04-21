import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useStore } from '../store/useStore';
import { authService } from '../services/authService';

// Screens
import { LoginScreen } from '../screens/LoginScreen';
import { LeadQueueScreen } from '../screens/closer/LeadQueueScreen';
import { LeadTabsScreen } from '../screens/closer/LeadTabsScreen';
import { EarningsScreen } from '../screens/closer/EarningsScreen';
import { SubmitLeadScreen } from '../screens/social/SubmitLeadScreen';
import { ContentLibraryScreen } from '../screens/social/ContentLibraryScreen';
import { PerformanceScreen } from '../screens/social/PerformanceScreen';
import { FounderHomeScreen } from '../screens/founder/FounderHomeScreen';
import { ChatListScreen } from '../screens/ChatListScreen';
import { ChatConversationScreen } from '../screens/ChatConversationScreen';
import { NewChatScreen } from '../screens/NewChatScreen';
import { AddLeadScreen } from '../screens/founder/AddLeadScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// ─── Tab Icons ──────────────────────────────────────
const tabIcons: Record<string, string> = {
  Queue: '📋',
  Leads: '📁',
  Earnings: '💰',
  Chat: '💬',
  Submit: '📤',
  Content: '📚',
  Stats: '📊',
  Home: '🏠',
};

// ─── Closer Tabs ────────────────────────────────────
const CloserTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarIcon: () => <Text style={{ fontSize: 20 }}>{tabIcons[route.name] || '•'}</Text>,
      tabBarActiveTintColor: '#6366F1',
      tabBarInactiveTintColor: '#9CA3AF',
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarStyle: {
        backgroundColor: '#FFFFFF',
        borderTopColor: '#F3F4F6',
        paddingBottom: 4,
        height: 60,
      },
    })}
  >
    <Tab.Screen name="Queue" component={LeadQueueScreen} options={{ title: 'Queue' }} />
    <Tab.Screen name="Leads" component={LeadTabsScreen} options={{ title: 'Leads' }} />
    <Tab.Screen name="Earnings" component={EarningsScreen} options={{ title: 'Earnings' }} />
    <Tab.Screen name="Chat" component={ChatConversationScreen} options={{ title: 'Chat' }} />
  </Tab.Navigator>
);

// ─── Social Tabs ────────────────────────────────────
const SocialTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarIcon: () => <Text style={{ fontSize: 20 }}>{tabIcons[route.name] || '•'}</Text>,
      tabBarActiveTintColor: '#6366F1',
      tabBarInactiveTintColor: '#9CA3AF',
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarStyle: {
        backgroundColor: '#FFFFFF',
        borderTopColor: '#F3F4F6',
        paddingBottom: 4,
        height: 60,
      },
    })}
  >
    <Tab.Screen name="Submit" component={SubmitLeadScreen} options={{ title: 'Submit' }} />
    <Tab.Screen name="Content" component={ContentLibraryScreen} options={{ title: 'Content' }} />
    <Tab.Screen name="Stats" component={PerformanceScreen} options={{ title: 'Stats' }} />
    <Tab.Screen name="Earnings" component={EarningsScreen} options={{ title: 'Earnings' }} />
    <Tab.Screen name="Chat" component={ChatConversationScreen} options={{ title: 'Chat' }} />
  </Tab.Navigator>
);

// ─── Founder Tabs ───────────────────────────────────
const FounderTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarIcon: () => <Text style={{ fontSize: 20 }}>{tabIcons[route.name] || '•'}</Text>,
      tabBarActiveTintColor: '#6366F1',
      tabBarInactiveTintColor: '#9CA3AF',
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarStyle: {
        backgroundColor: '#FFFFFF',
        borderTopColor: '#F3F4F6',
        paddingBottom: 4,
        height: 60,
      },
    })}
  >
    <Tab.Screen name="Home" component={FounderHomeScreen} options={{ title: 'Home' }} />
    <Tab.Screen name="Leads" component={LeadTabsScreen} options={{ title: 'Leads' }} />
    <Tab.Screen name="Earnings" component={EarningsScreen} options={{ title: 'Earnings' }} />
    <Tab.Screen name="Chat" component={ChatListScreen} options={{ title: 'Chat' }} />
  </Tab.Navigator>
);

// ─── Role-based Home ────────────────────────────────
const RoleBasedHome: React.FC = () => {
  const { user } = useStore();

  switch (user?.role) {
    case 'closer':
      return <CloserTabs />;
    case 'social':
      return <SocialTabs />;
    case 'founder':
      return <FounderTabs />;
    default:
      return <CloserTabs />;
  }
};

// ─── Logout Header Button ───────────────────────────
const LogoutButton: React.FC = () => {
  const { reset } = useStore();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Still reset local state
    }
    reset();
  };

  return (
    <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
      <Text style={styles.logoutText}>Logout</Text>
    </TouchableOpacity>
  );
};

// ─── Main Navigator ─────────────────────────────────
export const AppNavigator: React.FC = () => {
  const { user } = useStore();

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {!user ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name="Main"
              component={RoleBasedHome}
              options={{
                title: 'Velrix',
                headerRight: () => <LogoutButton />,
                headerStyle: { backgroundColor: '#FFFFFF', elevation: 0, shadowOpacity: 0 },
                headerTitleStyle: { fontWeight: '800', color: '#1F2937', fontSize: 20 },
              }}
            />
            <Stack.Screen
              name="ChatConversation"
              component={ChatConversationScreen}
              options={({ route }: any) => ({
                title: route.params?.otherUserName || 'Chat',
                headerStyle: { backgroundColor: '#FFFFFF', elevation: 0, shadowOpacity: 0 },
                headerTitleStyle: { fontWeight: '700', color: '#1F2937' },
              })}
            />
            <Stack.Screen
              name="NewChat"
              component={NewChatScreen}
              options={{
                title: 'New Chat',
                headerStyle: { backgroundColor: '#FFFFFF', elevation: 0, shadowOpacity: 0 },
                headerTitleStyle: { fontWeight: '700', color: '#1F2937' },
              }}
            />
            <Stack.Screen
              name="AddLead"
              component={AddLeadScreen}
              options={{
                title: 'Add Lead',
                headerStyle: { backgroundColor: '#FFFFFF', elevation: 0, shadowOpacity: 0 },
                headerTitleStyle: { fontWeight: '700', color: '#1F2937' },
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  logoutBtn: {
    marginRight: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
  },
});
