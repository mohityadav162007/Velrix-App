import { create } from 'zustand';
import { User, Lead, Earning, ContentItem, ChatMessage, Chat } from '../types';

interface AppState {
  // Auth
  user: User | null;
  accessToken: string | null;
  setUser: (user: User | null) => void;
  setAccessToken: (token: string | null) => void;

  // Leads
  leads: Lead[];
  currentLeadIndex: number;
  setLeads: (leads: Lead[]) => void;
  updateLeadStatus: (leadId: string, status: Lead['status']) => void;
  incrementLeadIndex: () => void;
  resetLeadIndex: () => void;

  // Earnings
  earnings: Earning[];
  setEarnings: (earnings: Earning[]) => void;

  // Content
  content: ContentItem[];
  setContent: (content: ContentItem[]) => void;

  // Chat
  chats: Chat[];
  chatMessages: ChatMessage[];
  setChats: (chats: Chat[]) => void;
  setChatMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;

  // Loading / Error
  isLoading: boolean;
  error: string | null;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  // Reset
  reset: () => void;
}

const initialState = {
  user: null,
  accessToken: null,
  leads: [],
  currentLeadIndex: 0,
  earnings: [],
  content: [],
  chats: [],
  chatMessages: [],
  isLoading: false,
  error: null,
};

export const useStore = create<AppState>((set, get) => ({
  ...initialState,

  // Auth
  setUser: (user) => set({ user }),
  setAccessToken: (accessToken) => set({ accessToken }),

  // Leads
  setLeads: (leads) => set({ leads }),
  updateLeadStatus: (leadId, status) =>
    set((state) => ({
      leads: state.leads.map((lead) =>
        lead.id === leadId ? { ...lead, status } : lead
      ),
    })),
  incrementLeadIndex: () =>
    set((state) => ({
      currentLeadIndex: Math.min(state.currentLeadIndex + 1, state.leads.length - 1),
    })),
  resetLeadIndex: () => set({ currentLeadIndex: 0 }),

  // Earnings
  setEarnings: (earnings) => set({ earnings }),

  // Content
  setContent: (content) => set({ content }),

  // Chat
  setChats: (chats) => set({ chats }),
  setChatMessages: (messages) => set({ chatMessages: messages }),
  addMessage: (message) =>
    set((state) => ({
      chatMessages: [...state.chatMessages, message],
    })),

  // Loading / Error
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  // Reset (logout)
  reset: () => set(initialState),
}));
