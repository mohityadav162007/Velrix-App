import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useStore } from '../store/useStore';
import { chatService } from '../services/chatService';
import { ChatMessage } from '../types';
import { Toast } from '../components/Toast';

export const ChatConversationScreen: React.FC<any> = ({ route, navigation }) => {
  const { user } = useStore();
  const [chatId, setChatId] = useState(route.params?.chatId || null);
  const [otherUserId, setOtherUserId] = useState(route.params?.otherUserId || null);
  const [otherUserName, setOtherUserName] = useState(route.params?.otherUserName || 'Chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'error' as const });
  const [initializing, setInitializing] = useState(!route.params?.chatId);
  const flatListRef = useRef<FlatList>(null);
  const initRef = useRef(false);

  // Auto-resolve founder chat if no params
  useEffect(() => {
    if (initRef.current) return;
    if (!route.params?.chatId && user && user.role !== 'founder') {
      initRef.current = true;
      const initDirectChat = async () => {
        try {
          const users = await chatService.fetchChatableUsers(user.id, user.role);
          const founder = users.find((u: any) => u.role === 'founder');
          if (founder) {
            const newChatId = await chatService.getOrCreateChat(user.id, founder.id, user.name, founder.name);
            setChatId(newChatId);
            setOtherUserId(founder.id);
            setOtherUserName(founder.name);
          }
        } catch (error) {
          console.error("Failed to init direct chat", error);
        } finally {
          setInitializing(false);
        }
      };
      initDirectChat();
    } else {
      setInitializing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    // Only set header title when navigated via stack (not as a tab screen)
    if (route.params?.chatId || route.params?.otherUserName) {
      navigation.setOptions({ title: otherUserName });
    }
  }, [otherUserName]);

  useEffect(() => {
    if (!chatId) return;

    const unsubscribe = chatService.subscribeToMessages(chatId, (msgs) => {
      setMessages(msgs);
    });

    // Mark messages as seen
    if (user) {
      chatService.markAsSeen(chatId, user.id).catch(() => {});
    }

    return () => unsubscribe();
  }, [chatId, user?.id]);

  // Mark new messages as seen when they arrive
  useEffect(() => {
    if (user && messages.length > 0) {
      const unseenMessages = messages.filter(
        (m) => m.receiver_id === user.id && !m.seen
      );
      if (unseenMessages.length > 0) {
        chatService.markAsSeen(chatId, user.id).catch(() => {});
      }
    }
  }, [messages.length]);

  const handleSend = async () => {
    if (!inputText.trim() || !user || sending) return;

    const text = inputText.trim();
    setInputText('');
    setSending(true);

    try {
      await chatService.sendMessage(chatId, user.id, otherUserId, text);
    } catch (error: any) {
      setToast({ visible: true, message: 'Failed to send. Will retry automatically.', type: 'error' });
    } finally {
      setSending(false);
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isMe = item.sender_id === user?.id;
    const time = item.created_at?.toDate
      ? new Date(item.created_at.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <View style={[styles.messageRow, isMe && styles.messageRowMe]}>
        <View style={[styles.messageBubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
          <Text style={[styles.messageText, isMe && styles.messageTextMe]}>
            {item.message}
          </Text>
          <View style={styles.messageFooter}>
            {time ? (
              <Text style={[styles.timeText, isMe && styles.timeTextMe]}>{time}</Text>
            ) : null}
            {isMe && (
              <Text style={styles.seenText}>
                {item.seen ? '✓✓' : '✓'}
              </Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No messages yet</Text>
            <Text style={styles.emptySubtext}>Say hello! 👋</Text>
          </View>
        }
      />

      {/* Input Bar */}
      <View style={styles.inputBar}>
        <TextInput
          style={styles.textInput}
          placeholder="Type a message..."
          placeholderTextColor="#9CA3AF"
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={1000}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || sending) && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!inputText.trim() || sending}
          activeOpacity={0.7}
        >
          <Text style={styles.sendButtonText}>▶</Text>
        </TouchableOpacity>
      </View>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => setToast({ ...toast, visible: false })}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexGrow: 1,
  },
  messageRow: {
    marginBottom: 8,
    alignItems: 'flex-start',
  },
  messageRowMe: {
    alignItems: 'flex-end',
  },
  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMe: {
    backgroundColor: '#6366F1',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  messageText: {
    fontSize: 15,
    color: '#1F2937',
    lineHeight: 20,
  },
  messageTextMe: {
    color: '#FFFFFF',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  timeText: {
    fontSize: 10,
    color: '#9CA3AF',
  },
  timeTextMe: {
    color: 'rgba(255,255,255,0.6)',
  },
  seenText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1F2937',
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  sendButtonDisabled: {
    backgroundColor: '#D1D5DB',
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 120,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
});
