import {
  collection,
  doc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  getDocs,
  serverTimestamp,
  Timestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { ChatMessage, Chat } from '../types';

// Retry queue for failed messages
const retryQueue: Array<{ chatId: string; message: Partial<ChatMessage> }> = [];
let isRetrying = false;

export const chatService = {
  /**
   * Get or create a chat between two users
   */
  async getOrCreateChat(userId1: string, userId2: string, user1Name: string, user2Name: string): Promise<string> {
    // Sort IDs to create consistent chat ID
    const sortedIds = [userId1, userId2].sort();
    const chatId = `${sortedIds[0]}_${sortedIds[1]}`;

    const chatRef = doc(db, 'chats', chatId);

    // Try to set (won't overwrite if exists due to merge)
    await setDoc(chatRef, {
      user1: sortedIds[0],
      user2: sortedIds[1],
      user1Name: sortedIds[0] === userId1 ? user1Name : user2Name,
      user2Name: sortedIds[1] === userId2 ? user2Name : user1Name,
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
    }, { merge: true });

    return chatId;
  },

  /**
   * Send a message in a chat
   */
  async sendMessage(
    chatId: string,
    senderId: string,
    receiverId: string,
    message: string,
    fileUrl?: string
  ): Promise<void> {
    try {
      const messagesRef = collection(db, 'chats', chatId, 'messages');
      await addDoc(messagesRef, {
        sender_id: senderId,
        receiver_id: receiverId,
        message,
        file_url: fileUrl || null,
        seen: false,
        created_at: serverTimestamp(),
      });

      // Update chat's last message
      const chatRef = doc(db, 'chats', chatId);
      await updateDoc(chatRef, {
        lastMessage: message || (fileUrl ? '📎 Attachment' : ''),
        lastMessageAt: serverTimestamp(),
      });
    } catch (error) {
      // Add to retry queue on failure
      retryQueue.push({
        chatId,
        message: {
          sender_id: senderId,
          receiver_id: receiverId,
          message,
          file_url: fileUrl || undefined,
        },
      });
      chatService.processRetryQueue();
      throw error;
    }
  },

  /**
   * Subscribe to messages in a chat (real-time)
   */
  subscribeToMessages(chatId: string, callback: (messages: ChatMessage[]) => void): () => void {
    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('created_at', 'asc'));

    return onSnapshot(q, (snapshot) => {
      const messages: ChatMessage[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as ChatMessage[];
      callback(messages);
    });
  },

  /**
   * Subscribe to user's chat list
   */
  subscribeToChats(userId: string, callback: (chats: Chat[]) => void): () => void {
    const chatsRef = collection(db, 'chats');
    // We need both queries since user can be user1 or user2
    const q1 = query(chatsRef, where('user1', '==', userId));
    const q2 = query(chatsRef, where('user2', '==', userId));

    let chats1: Chat[] = [];
    let chats2: Chat[] = [];

    const unsub1 = onSnapshot(q1, (snapshot) => {
      chats1 = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Chat[];
      callback([...chats1, ...chats2].sort((a, b) => {
        const aTime = a.lastMessageAt?.toMillis?.() || 0;
        const bTime = b.lastMessageAt?.toMillis?.() || 0;
        return bTime - aTime;
      }));
    });

    const unsub2 = onSnapshot(q2, (snapshot) => {
      chats2 = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Chat[];
      callback([...chats1, ...chats2].sort((a, b) => {
        const aTime = a.lastMessageAt?.toMillis?.() || 0;
        const bTime = b.lastMessageAt?.toMillis?.() || 0;
        return bTime - aTime;
      }));
    });

    return () => {
      unsub1();
      unsub2();
    };
  },

  /**
   * Mark messages as seen
   */
  async markAsSeen(chatId: string, receiverId: string): Promise<void> {
    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(
      messagesRef,
      where('receiver_id', '==', receiverId),
      where('seen', '==', false)
    );

    const snapshot = await getDocs(q);
    const updates = snapshot.docs.map((msgDoc) =>
      updateDoc(doc(db, 'chats', chatId, 'messages', msgDoc.id), { seen: true })
    );
    await Promise.all(updates);
  },

  /**
   * Process retry queue for failed messages
   */
  async processRetryQueue(): Promise<void> {
    if (isRetrying || retryQueue.length === 0) return;
    isRetrying = true;

    while (retryQueue.length > 0) {
      const item = retryQueue[0];
      try {
        await this.sendMessage(
          item.chatId,
          item.message.sender_id!,
          item.message.receiver_id!,
          item.message.message!,
          item.message.file_url || undefined
        );
        retryQueue.shift(); // Remove on success
      } catch {
        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }

    isRetrying = false;
  },

  /**
   * Fetch chat-eligible users for creating new conversations
   * Founders can chat with anyone, Closers/Social can only chat with Founders
   */
  async fetchChatableUsers(currentUserId: string, currentUserRole: string): Promise<any[]> {
    const { data, error } = await (await import('../config/supabase')).supabase
      .from('users')
      .select('id, name, role');

    if (error) throw error;
    if (!data) return [];

    return data.filter((u: any) => {
      if (u.id === currentUserId) return false;
      if (currentUserRole === 'founder') return true;
      // Closers and Social can only chat with founders
      return u.role === 'founder';
    });
  },
};
