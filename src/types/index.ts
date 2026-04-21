// Type definitions for the Velrix system

export type UserRole = 'founder' | 'closer' | 'social';

export type LeadStatus = 'New' | 'Contacted' | 'Follow-up' | 'Closed' | 'Lost';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface Lead {
  id: string;
  name: string | null;
  phone_or_instagram: string | null;
  email: string | null;
  niche: string | null;
  website: string | null;
  status: LeadStatus;
  assigned_to: string | null;
  source: string | null;
  notes: string | null;
  deal_value: number;
  assigned_at: string;
  created_at: string;
}

export interface Earning {
  id: string;
  lead_id: string;
  closer_id: string | null;
  social_id: string | null;
  deal_value: number;
  closer_amount: number;
  social_amount: number;
  created_at: string;
}

export interface ContentItem {
  id: string;
  category: 'scripts' | 'pricing' | 'context' | 'examples';
  title: string;
  body: string;
  created_at?: string;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  file_url?: string | null;
  seen: boolean;
  created_at: any; // Firebase Timestamp
}

export interface Chat {
  id: string;
  user1: string;
  user2: string;
  lastMessage: string;
  lastMessageAt: any;
  user1Name?: string;
  user2Name?: string;
}
