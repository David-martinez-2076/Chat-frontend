import React, { useState, useEffect, Suspense, lazy, useRef, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/context/SocketContext';
import { useVoiceRecording } from '@/hooks/useVoiceRecording';
import { useGroupAdmin } from '@/hooks/useGroupAdmin';
import { useThemeColor } from '@/hooks/useThemeColor';
import { useProfileState } from '@/hooks/useProfileState';
import { useDragToReply } from '@/hooks/useDragToReply';
import { useChatSocketListeners } from '@/hooks/useChatSocketListeners';
import { useConversationHandlers } from '@/hooks/useConversationHandlers';
import { useMessageActions } from '@/hooks/useMessageActions';
import { useMessageInput } from '@/hooks/useMessageInput';
import { useToast } from '@/components/ui/toast';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
const ConversationsList = lazy(() => import('@/components/chat/ConversationsList'));
import UsersList from '@/components/chat/UsersList';
import FriendsList from '@/components/chat/FriendsList';
import TierUpCelebration from '@/components/chat/TierUpCelebration';
import TierDownModal from '@/components/chat/TierDownModal';
import api, {
  toAbsoluteUrl,
  updateMessage,
  updateAvatarDecoration,
  updateProfileSong,
  archiveConversation as archiveConv,
  unarchiveConversation as unarchiveConv,
  blockUser as blockUserApi,
  unblockUser as unblockUserApi,
  getBlockedUsers as getBlockedUsersApi,
  getBlockRelationship as getBlockRelationshipApi,
  getGroups,
  getConversations,
  getArchivedDirectMessages,
  getArchivedGroupChats,
  getPendingFriendRequests,
  getFriendshipStatus,
  invalidateConversationsCache,
} from '@/services/api';
import ProfileView from '@/components/chat/ProfileView';
import UserProfileView from '@/components/chat/UserProfileView';
const DecorationPicker = lazy(() => import('@/components/chat/DecorationPicker'));
const SongPicker = lazy(() => import('@/components/chat/SongPicker'));
import { ChatSidebar } from '@/pages/Chat/ChatSidebar';
import { ConversationDetails } from '@/pages/Chat/ConversationDetails';
import { ChatWindow } from '@/pages/Chat/ChatWindow';
import SettingsPanel from '@/components/ui/SettingsPanel';
import { DeleteMessageDialog } from '@/pages/Chat/DeleteMessageDialog';
import MessageBanners from '@/components/chat/MessageBanners';
import NotificationPrompt from '@/components/chat/NotificationPrompt';
import { fetchNotificationPrefs, setConversationMuted } from '@/services/push';

const MUTED_STORAGE_KEY = 'chat-muted-conversations';

const readMutedIds = () => {
  try {
    const raw = localStorage.getItem(MUTED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const Chat = () => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { user, logout, updateProfile } = useAuth();
  const { socket, isConnected, connectionState } = useSocket();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { conversationId, userId } = useParams();

  const getInitialTab = () => {
    const path = location.pathname;
    if (path.includes('/chat/users')) return 'users';
    if (path.includes('/chat/friends')) return 'friends';
    if (path.includes('/chat/profile')) return 'profile';
    return 'conversations';
  };

  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [showArchived, setShowArchived] = useState(() => location.pathname.includes('/chat/archived'));
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [viewingUserProfile, setViewingUserProfile] = useState(null);
  const [viewingUserFriendStatus, setViewingUserFriendStatus] = useState(null);
  const [viewingUserFriendLoading, setViewingUserFriendLoading] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [mutedIds, setMutedIds] = useState(readMutedIds);
  const activeTabRef = useRef(activeTab);
  useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);
  const [, setIsMobileSidebarOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState(null);
  const { currentTheme, handleThemeChange } = useThemeColor();
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingContent, setEditingContent] = useState('');
  const [focusedMessageId, setFocusedMessageId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupMembersLoading, setGroupMembersLoading] = useState(false);
  const [groupMembersError, setGroupMembersError] = useState('');
  const [groupDetails, setGroupDetails] = useState(null);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [blockedRelationship, setBlockedRelationship] = useState({ iBlocked: false, blockedMe: false });
  const [isFriendWithSelected, setIsFriendWithSelected] = useState(true);

  const {
    isProfileEditing,
    setIsProfileEditing,
    profileLoading,
    friendsCount,
    setFriendsCount,
    profileSong,
    setProfileSong,
    unlockedDecorations,
    avatarDecoration,
    setAvatarDecoration,
    profileData,
    profileEditData,
    setProfileEditData,
    noteText,
    noteSaving,
    handleSaveNote,
    handleProfileSave,
    handleProfileCancel,
  } = useProfileState({ user, updateProfile, activeTab });

  const [tierCelebration, setTierCelebration] = useState({ isOpen: false, newTier: 1, friendsCount: 0, wonDecorations: [] });
  const [tierDownModal, setTierDownModal] = useState({ isOpen: false, lostTier: 1, lostDecorations: [] });

  const [showProfilePicUpload, setShowProfilePicUpload] = useState(false);
  const [showDecorationPicker, setShowDecorationPicker] = useState(false);
  const [showSongPicker, setShowSongPicker] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const messagesTopRef = useRef(null);
  const abortControllerRef = useRef(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [hasNewMessageIndicator, setHasNewMessageIndicator] = useState(false);
  const [pendingOwnScroll, setPendingOwnScroll] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [deleteChatDialogOpen, setDeleteChatDialogOpen] = useState(false);
  const [hasArchived, setHasArchived] = useState(false);
  const [archivedUserIds, setArchivedUserIds] = useState([]);
  const [lastSeenMessageIds, setLastSeenMessageIds] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(() => location.pathname === '/chat/settings');
  const [sidebarLoading, setSidebarLoading] = useState(false);

  const isChatsActive = activeTab === 'conversations';
  const isUsersActive = activeTab === 'users';
  const isFriendsActive = activeTab === 'friends';
  const isProfileActive = activeTab === 'profile';
  const isSettingsActive = settingsOpen;
  const isAdminActive = !!(location?.pathname && location.pathname.startsWith('/admin'));

  const totalUnread = useMemo(
    () => Object.values(unreadCounts).reduce((sum, n) => sum + (Number(n) || 0), 0),
    [unreadCounts]
  );

  const isCurrentMuted = useMemo(
    () => !!(conversation?._id && mutedIds.includes(conversation._id)),
    [conversation?._id, mutedIds]
  );

  // Hydrate notification mute prefs from server (merge with local cache)
  useEffect(() => {
    let cancelled = false;
    fetchNotificationPrefs()
      .then((prefs) => {
        if (cancelled || !prefs) return;
        const serverMuted = Array.isArray(prefs.mutedConversationIds) ? prefs.mutedConversationIds.map(String) : [];
        if (serverMuted.length === 0) return;
        setMutedIds((prev) => {
          const merged = [...new Set([...prev.map(String), ...serverMuted])];
          try { localStorage.setItem(MUTED_STORAGE_KEY, JSON.stringify(merged)); } catch { /* ignore */ }
          return merged;
        });
      })
      .catch(() => { /* ignore - local cache still works */ });
    return () => { cancelled = true; };
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!conversation?._id) return;
    const convId = String(conversation._id);
    setMutedIds((prev) => {
      const exists = prev.map(String).includes(convId);
      const next = exists ? prev.filter((id) => String(id) !== convId) : [...prev, convId];
      try {
        localStorage.setItem(MUTED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      toast(exists ? 'Notifications unmuted' : 'Notifications muted', { variant: 'info', duration: 1800 });
      // Persist to server (fire-and-forget)
      setConversationMuted(convId, !exists).catch(() => {});
      return next;
    });
  }, [conversation?._id, toast]);

  const [replyingTo, setReplyingTo] = useState(null);
  const [inputDirection, setInputDirection] = useState('ltr');
  const {
    draggingMessage,
    dragOffset,
    dragThreshold,
    handleDragStart,
    setIsImagePreviewOpen,
  } = useDragToReply({ messages, isRTL, setReplyingTo });

  const typingStartTimerRef = useRef(null);
  const textareaRef = useRef(null);
  const typingIdleTimerRef = useRef(null);
  const temporaryMessagesRef = useRef(new Map());
  const pendingMessagesRef = useRef([]);
  const sentMessageIdsRef = useRef(new Set());
  const actionQueueRef = useRef([]);
  const pendingActionsRef = useRef(new Map());
  const messageVersionsRef = useRef(new Map());
  const optimisticStatesRef = useRef(new Map());
  const conversationRef = useRef(null);
  const viewingUserProfileRef = useRef(null);

  useEffect(() => {
    viewingUserProfileRef.current = viewingUserProfile;
  }, [viewingUserProfile]);

  const generateTempId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `temp-${crypto.randomUUID()}`;
    }
    return `temp-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  };

  const generateRequestId = () => `req-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

  // Restore initial state from URL on mount
  const initialLoadRef = useRef(true);
  useEffect(() => {
    if (!initialLoadRef.current) return;
    initialLoadRef.current = false;
    const path = location.pathname;

    if (path === '/chat/settings') {
      setSettingsOpen(true);
      return;
    }
    if (path === '/chat/archived') {
      setShowArchived(true);
      setActiveTab('conversations');
      return;
    }
    if (conversationId && path.includes('/chat/conversation/')) {
      setActiveTab('conversations');
      setShowArchived(false);
      return;
    }
    if (userId && path.includes('/chat/profile/')) {
      (async () => {
        try {
          const res = await api.get(`/users/${userId}`);
          if (res?.data) {
            setViewingUserProfile(res.data);
            setViewingUserFriendLoading(true);
            try {
              const { getFriendshipStatus } = await import('@/services/api');
              const statusRes = await getFriendshipStatus(userId);
              setViewingUserFriendStatus(statusRes);
            } catch {
              /* ignore */
            }
            setViewingUserFriendLoading(false);
          }
        } catch {
          navigate('/chat/conversations', { replace: true });
        }
      })();
      return;
    }
    if (path === '/chat/users') setActiveTab('users');
    else if (path === '/chat/friends') setActiveTab('friends');
    else if (path === '/chat/profile') setActiveTab('profile');
  }, [conversationId, location.pathname, navigate, userId]);

  // Initial pending friend requests count for badge
  useEffect(() => {
    getPendingFriendRequests()
      .then((list) => setPendingRequestsCount(Array.isArray(list) ? list.length : 0))
      .catch(() => {});
  }, []);

  // Load blocked users on mount
  useEffect(() => {
    getBlockedUsersApi()
      .then((data) => setBlockedUsers(data.blockedUsers || []))
      .catch(() => {});
  }, []);

  // Keep conversation ref synced
  useEffect(() => {
    conversationRef.current = conversation;
  }, [conversation]);

  // Rejoin active conversation room on reconnect
  useEffect(() => {
    if (!socket || !conversation?._id) return;
    if (isConnected) socket.emit('join_conversation', conversation._id);
    const handleConnect = () => socket.emit('join_conversation', conversation._id);
    socket.on('connect', handleConnect);
    return () => socket.off('connect', handleConnect);
  }, [socket, isConnected, conversation?._id]);

  // Flush queued actions on reconnect
  useEffect(() => {
    if (socket && isConnected && actionQueueRef.current.length > 0) {
      const queue = [...actionQueueRef.current];
      actionQueueRef.current = [];
      queue.forEach((action) => {
        if (action.type === 'delete') {
          socket.emit('delete_message', {
            messageId: action.messageId,
            conversationId: action.conversationId,
            requestId: action.requestId || generateRequestId(),
          });
        } else if (action.type === 'edit') {
          socket.emit('edit_message', {
            messageId: action.messageId,
            conversationId: action.conversationId,
            content: action.content,
            version: action.version,
            requestId: action.requestId || generateRequestId(),
          });
        }
      });
    }
  }, [socket, isConnected]);

  // Flush pending messages on reconnect
  useEffect(() => {
    if (!socket || !isConnected) return;
    if (pendingMessagesRef.current.length > 0) {
      const pending = [...pendingMessagesRef.current];
      pendingMessagesRef.current = [];
      pending.forEach((msg) => {
        socket.emit('send_message', {
          conversationId: msg.conversationId,
          content: msg.content,
          replyTo: msg.replyTo,
        });
      });
      setMessages((prev) => prev.map((m) => (m.status === 'pending' ? { ...m, status: 'sending' } : m)));
    }
  }, [socket, isConnected]);

  // Scroll tracking
  const isEndInView = useCallback(() => {
    try {
      const el = messagesContainerRef.current;
      const endEl = messagesEndRef.current;
      if (!el || !endEl) return true;
      return el.scrollTop + el.clientHeight >= endEl.offsetTop - 2;
    } catch {
      return true;
    }
  }, []);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    let rafId = null;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 240;
        setIsAtBottom(atBottom);
        if (isEndInView()) setHasNewMessageIndicator(false);
        rafId = null;
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      el.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [conversation?._id, isEndInView]);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    try {
      const el = messagesContainerRef.current;
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
      }
      if (el) el.scrollTop = el.scrollHeight;
      setHasNewMessageIndicator(false);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight;
      });
      setTimeout(() => {
        if (el) el.scrollTop = el.scrollHeight;
      }, 120);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
      }
    }, 0);
    return () => clearTimeout(id);
  }, [conversation?._id]);

  // Mark unseen messages seen when at bottom (only while actually viewing chat)
  useEffect(() => {
    if (!socket || !conversation?._id || !user || !isAtBottom) return;
    if (activeTab !== 'conversations') return;

    const markSeen = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const currentUserId = user.id || user._id;
      const unseen = messages
        .filter((m) => {
          if (!m || !m.sender || m.type === 'system') return false;
          const senderId = typeof m.sender === 'string' ? m.sender : m.sender._id || m.sender.id;
          if (!senderId || senderId === currentUserId) return false;
          const delivery = Array.isArray(m.delivery) ? m.delivery : [];
          const entry = delivery.find((d) => d.user?.toString() === currentUserId.toString());
          if (entry?.seenAt) return false;
          return !lastSeenMessageIds.includes(m._id);
        })
        .map((m) => m._id);

      if (unseen.length > 0) {
        socket.emit('message_seen', { conversationId: conversation._id, messageIds: unseen });
        setLastSeenMessageIds((prev) => [...new Set([...prev, ...unseen])]);
      }
    };

    markSeen();
    const onVisible = () => { if (document.visibilityState === 'visible') markSeen(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [messages, isAtBottom, socket, conversation, user, lastSeenMessageIds, activeTab]);

  const getMessageStatus = useCallback((message, currentUserId, otherUserId) => {
    if (!message || !currentUserId) return '';
    if (message.status === 'sending' || message.status === 'pending' || message.status === 'error') {
      return message.status;
    }
    if (message.isTemporary && !message.status) return 'sending';
    const delivery = Array.isArray(message.delivery) ? message.delivery : [];
    const entry = delivery.find((d) => d.user?.toString() === otherUserId?.toString());
    if (entry?.seenAt) return 'seen';
    if (entry?.deliveredAt) return 'delivered';
    return 'sent';
  }, []);

  const isCurrentUserBlockingSelected = useCallback(() => {
    const isGroup = conversation?.isGroup === true || !!conversation?.groupName;
    if (isGroup) return false;
    const currentUserId = user?.id || user?._id;
    const otherId = selectedUser?._id;
    if (!currentUserId || !otherId) return false;
    return blockedUsers?.some((id) => id === otherId) || blockedRelationship?.blockedMe;
  }, [conversation, user, selectedUser, blockedUsers, blockedRelationship]);

  const {
    rollbackMessageDelete,
    handleMessageDelete,
    deleteMessage,
    saveEditMessage,
    confirmDelete,
  } = useMessageActions({
    messages,
    conversation,
    socket,
    isConnected,
    setMessages,
    setConversations,
    optimisticStatesRef,
    pendingActionsRef,
    actionQueueRef,
    messageVersionsRef,
    setDeleteDialogOpen,
    setMessageToDelete,
    api,
    updateMessage,
    generateRequestId,
  });

  const {
    fetchConversations,
    handleConversationUpdate,
    handleArchiveToggle,
    updateConversationsList,
    handleSelectUser,
    handleViewUserProfile,
    handleCloseUserProfile,
    handleStartChatFromProfile,
    handleAddFriendFromProfile,
    handleCancelRequestFromProfile,
    handleSelectConversation,
  } = useConversationHandlers({
    api,
    setConversations,
    setConversation,
    setSelectedUser,
    setSelectedGroup,
    setMessages,
    setHasMoreMessages,
    setLoading,
    getBlockRelationshipApi,
    abortControllerRef,
    navigate,
    showArchived,
    setHasArchived,
    setArchivedUserIds,
    getArchivedDirectMessages,
    getArchivedGroupChats,
    getConversations,
    getGroups,
    invalidateConversationsCache,
    unarchiveConv,
    archiveConv,
    conversation,
    setSidebarLoading,
    setLoadingOlderMessages,
    setIsMobileSidebarOpen,
    setViewingUserProfile,
    setViewingUserFriendStatus,
    setViewingUserFriendLoading,
    activeTab,
    setActiveTab,
    setBlockedRelationship,
    setIsFriendWithSelected,
    getFriendshipStatus,
    messageVersionsRef,
    scrollToBottom,
    setDetailsOpen,
    setShowArchived,
    setTypingUsers,
    socket,
    setLastSeenMessageIds,
    setUnreadCounts,
    onToast: toast,
    user,
  });

  useEffect(() => {
    if (activeTab === 'conversations') {
      fetchConversations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showArchived, activeTab]);

  // Restore conversation from URL param when list arrives
  useEffect(() => {
    if (conversationId && conversations.length > 0 && !conversation) {
      const conv = conversations.find((c) => c._id === conversationId);
      if (conv) {
        setConversation(conv);
        const isGroup = conv.isGroup === true || !!conv.groupName;
        if (isGroup) {
          setSelectedGroup({
            _id: conv._id,
            name: conv.groupName,
            photo: conv.groupPhoto,
            participants: conv.participants || [],
          });
          setSelectedUser(null);
        } else {
          setSelectedUser(conv.otherUser);
          setSelectedGroup(null);
          if (conv.otherUser?._id) {
            getBlockRelationshipApi(conv.otherUser._id)
              .then(setBlockedRelationship)
              .catch(() => {});
            getFriendshipStatus(conv.otherUser._id)
              .then((res) => setIsFriendWithSelected(res?.status === 'friends'))
              .catch(() => {});
          }
        }
        setLoading(true);
        api
          .get(`/messages/${conv._id}?limit=50`)
          .then((res) => {
            setMessages(res.data.messages || []);
            setHasMoreMessages(res.data.hasMore || false);
          })
          .catch(console.error)
          .finally(() => setLoading(false));
        if (socket) socket.emit('join_conversation', conv._id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, conversations]);

  const {
    isRecording,
    isFinalizing,
    recordElapsed,
    recordProgress,
    recordError,
    previewUrl,
    previewAudioRef,
    previewIsPlaying,
    previewCurrentTime,
    previewDuration,
    previewProgress,
    isSendingPreview,
    previewError,
    startRecording,
    stopRecording,
    cancelRecording,
    togglePreviewPlay,
    seekPreview,
    sendPreview,
    discardPreview,
    formatElapsed,
  } = useVoiceRecording({
    conversation,
    setMessages,
    updateConversationsList,
    scrollToBottom,
  });

  const { handleTypingStart, handleTypingStop, loadOlderMessages, handleSubmit } = useMessageInput({
    newMessage,
    setNewMessage,
    replyingTo,
    setReplyingTo,
    isCurrentUserBlockingSelected,
    isFriendWithSelected,
    setInputDirection,
    isRecording,
    sentMessageIdsRef,
    temporaryMessagesRef,
    pendingMessagesRef,
    setMessages,
    setPendingOwnScroll,
    scrollToBottom,
    api,
    socket,
    isConnected,
    conversation,
    user,
    generateTempId,
    updateConversationsList,
    textareaRef,
    loadingOlderMessages,
    setLoadingOlderMessages,
    hasMoreMessages,
    setHasMoreMessages,
    messageVersionsRef,
    messages,
    typingStartTimerRef,
    typingIdleTimerRef,
    onToast: toast,
  });

  const handleDeleteChat = async () => {
    try {
      if (!conversation?._id) return;
      await api.delete(`/conversations/${conversation._id}`);
      setConversations((prev) => prev.filter((c) => c._id !== conversation._id));
      setConversation(null);
      setSelectedUser(null);
      setSelectedGroup(null);
      setMessages([]);
      setDetailsOpen(false);
      setDeleteChatDialogOpen(false);
      navigate('/chat/conversations');
      toast('Conversation deleted', { variant: 'info' });
    } catch (e) {
      toast(e?.response?.data?.message || 'Failed to delete chat', { variant: 'error' });
    }
  };

  const {
    makingAdminIds,
    removingMemberIds,
    removingAdminIds,
    handleKickMember,
    handleMakeAdmin,
    handleRemoveAdmin,
    isCurrentUserAdmin,
    isCurrentUserOwner,
    isMemberAdmin,
  } = useGroupAdmin({
    conversation,
    user,
    groupDetails,
    setGroupDetails,
    setGroupMembers,
    setSelectedGroup,
  });

  const handleSelectConversationWithTyping = useCallback(
    async (conv) => {
      try {
        handleTypingStop();
      } catch {
        /* ignore */
      }
      return handleSelectConversation(conv);
    },
    [handleTypingStop, handleSelectConversation]
  );

  const handleBackToList = useCallback(() => {
    try {
      handleTypingStop();
    } catch {
      /* ignore */
    }
    setConversation(null);
    setSelectedUser(null);
    setSelectedGroup(null);
    setDetailsOpen(false);
    navigate('/chat/conversations');
  }, [handleTypingStop, navigate]);

  useChatSocketListeners({
    socket,
    conversation,
    isAtBottom,
    user,
    activeTabRef,
    setMessages,
    setTypingUsers,
    temporaryMessagesRef,
    conversationRef,
    isCurrentUserBlockingSelected,
    setGroupDetails,
    setGroupMembers,
    setSelectedGroup,
    setFriendsCount,
    setTierCelebration,
    pendingOwnScroll,
    setHasNewMessageIndicator,
    setPendingOwnScroll,
    scrollToBottom,
    updateConversationsList,
    handleConversationUpdate,
    pendingActionsRef,
    messageVersionsRef,
    optimisticStatesRef,
    setConversations,
    setEditingMessageId,
    setEditingContent,
    handleMessageDelete,
    rollbackMessageDelete,
    setDeleteDialogOpen,
    setMessageToDelete,
    setUnreadCounts,
    setIsFriendWithSelected,
    setBlockedUsers,
    setBlockedRelationship,
    setPendingRequestsCount,
    viewingUserProfileRef,
    setViewingUserFriendStatus,
  });

  // On mobile, show the detail pane full screen whenever a conversation, user profile, or own profile is active
  const mobileShowDetail = !!(conversation || viewingUserProfile || activeTab === 'profile');

  const mainPaneKey = viewingUserProfile
    ? `user-${viewingUserProfile._id}`
    : activeTab === 'profile'
    ? 'own-profile'
    : `chat-${conversation?._id || 'empty'}`;

  return (
    <div className="h-dvh flex bg-background text-foreground overflow-hidden pt-[env(safe-area-inset-top,0px)]">
      <MessageBanners
        mutedConversationIds={mutedIds}
        activeConversationId={conversation?._id || null}
      />
      <NotificationPrompt />
      <TierUpCelebration
        isOpen={tierCelebration.isOpen}
        onClose={() => setTierCelebration((prev) => ({ ...prev, isOpen: false }))}
        newTier={tierCelebration.newTier}
        friendsCount={tierCelebration.friendsCount}
        wonDecorations={tierCelebration.wonDecorations || []}
      />

      <TierDownModal
        isOpen={tierDownModal.isOpen}
        onClose={() => setTierDownModal((prev) => ({ ...prev, isOpen: false }))}
        lostTier={tierDownModal.lostTier}
        lostDecorations={tierDownModal.lostDecorations || []}
      />

      {/* Primary navigation rail (desktop) + floating bottom tabs (mobile list views) */}
      <ChatSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        showArchived={showArchived}
        setShowArchived={setShowArchived}
        setIsMobileSidebarOpen={setIsMobileSidebarOpen}
        viewingUserProfile={viewingUserProfile}
        setViewingUserProfile={setViewingUserProfile}
        setSidebarLoading={setSidebarLoading}
        user={user}
        avatarDecoration={avatarDecoration}
        navigate={navigate}
        t={t}
        isChatsActive={isChatsActive}
        isUsersActive={isUsersActive}
        isFriendsActive={isFriendsActive}
        isProfileActive={isProfileActive}
        isSettingsActive={isSettingsActive}
        isAdminActive={isAdminActive}
        setSettingsOpen={setSettingsOpen}
        totalUnread={totalUnread}
        pendingRequestsCount={pendingRequestsCount}
        hideMobileNav={mobileShowDetail}
      />

      {/* Secondary list pane (Conversations / Users / Friends) */}
      <section
        className={`${
          mobileShowDetail ? 'hidden md:flex' : 'flex'
        } w-full md:w-[300px] lg:w-[356px] xl:w-[388px] shrink-0 border-e border-border/70 pane-surface flex-col h-full min-h-0 relative`}
      >
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
            </div>
          }
        >
          {activeTab === 'conversations' || activeTab === 'profile' ? (
            <ConversationsList
              onSelectConversation={handleSelectConversationWithTyping}
              currentUser={user}
              activeConversation={conversation}
              conversations={conversations}
              onOpenArchived={() => {
                setShowArchived(true);
                navigate('/chat/archived');
              }}
              showArchived={showArchived}
              onBackToChats={() => {
                setShowArchived(false);
                navigate('/chat/conversations');
              }}
              hasArchived={hasArchived}
              typingUsers={typingUsers}
              unreadCounts={unreadCounts}
              mutedIds={mutedIds}
              onNewChat={() => {
                setActiveTab('users');
                navigate('/chat/users');
              }}
              loading={sidebarLoading}
            />
          ) : activeTab === 'friends' ? (
            <FriendsList
              onSelectUser={handleViewUserProfile}
              onStartChat={handleSelectUser}
              onPendingCountChange={setPendingRequestsCount}
              onFriendAccepted={(friendUser) => {
                if (
                  conversation &&
                  !conversation.isGroup &&
                  conversation.otherUser?._id?.toString() === friendUser?._id?.toString()
                ) {
                  setIsFriendWithSelected(true);
                }
              }}
              onTierUp={(newTier, newFriendsCount) => {
                const uid = user?.id || user?._id;
                if (uid) {
                  setTierCelebration({ isOpen: true, newTier, friendsCount: newFriendsCount, wonDecorations: [] });
                }
              }}
              onFriendRemoved={(newCount, removedId) => {
                setFriendsCount(newCount);
                if (
                  removedId &&
                  conversation &&
                  !conversation.isGroup &&
                  conversation.otherUser?._id?.toString() === removedId.toString()
                ) {
                  setIsFriendWithSelected(false);
                }
              }}
            />
          ) : (
            <UsersList
              onSelectUser={handleViewUserProfile}
              currentUser={user}
              archivedUserIds={archivedUserIds}
            />
          )}
        </Suspense>
      </section>

      {/* Main Content Area */}
      <main
        className={`${
          mobileShowDetail ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col min-w-0 min-h-0 bg-background relative`}
        aria-hidden={settingsOpen || detailsOpen ? true : undefined}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mainPaneKey}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.14 }}
            className="flex-1 flex flex-col min-h-0"
          >
            {viewingUserProfile ? (
              <UserProfileView
                user={viewingUserProfile}
                onBack={handleCloseUserProfile}
                onStartChat={handleStartChatFromProfile}
                friendshipStatus={viewingUserFriendStatus}
                onAddFriend={handleAddFriendFromProfile}
                onCancelRequest={handleCancelRequestFromProfile}
                friendActionLoading={viewingUserFriendLoading}
              />
            ) : activeTab === 'profile' ? (
              <ProfileView
                user={user}
                isProfileEditing={isProfileEditing}
                setIsProfileEditing={setIsProfileEditing}
                profileLoading={profileLoading}
                profileData={profileData}
                profileEditData={profileEditData}
                setProfileEditData={setProfileEditData}
                handleProfileSave={async () => {
                  await handleProfileSave();
                  toast('Profile updated', { variant: 'success' });
                }}
                handleProfileCancel={handleProfileCancel}
                friendsCount={friendsCount}
                avatarDecoration={avatarDecoration}
                showProfilePicUpload={showProfilePicUpload}
                setShowProfilePicUpload={setShowProfilePicUpload}
                setShowDecorationPicker={setShowDecorationPicker}
                setShowSongPicker={setShowSongPicker}
                profileSong={profileSong}
                noteText={noteText}
                noteSaving={noteSaving}
                onSaveNote={async (text) => {
                  const ok = await handleSaveNote(text);
                  toast(ok ? (text.trim() ? 'Status note updated' : 'Status note cleared') : 'Could not update note', {
                    variant: ok ? 'success' : 'error',
                  });
                }}
                onBack={() => {
                  setActiveTab('conversations');
                  navigate('/chat/conversations');
                }}
              />
            ) : (
              <ChatWindow
                conversation={conversation}
                conversations={conversations}
                themeColor={currentTheme}
                onSelectConversation={handleSelectConversationWithTyping}
                onOpenUsers={() => {
                  setActiveTab('users');
                  navigate('/chat/users');
                }}
                onOpenFriends={() => {
                  setActiveTab('friends');
                  navigate('/chat/friends');
                }}
                selectedUser={selectedUser}
                selectedGroup={selectedGroup}
                messages={messages}
                setMessages={setMessages}
                newMessage={newMessage}
                setNewMessage={setNewMessage}
                loading={loading}
                typingUsers={typingUsers}
                editingMessageId={editingMessageId}
                setEditingMessageId={setEditingMessageId}
                editingContent={editingContent}
                setEditingContent={setEditingContent}
                focusedMessageId={focusedMessageId}
                setFocusedMessageId={setFocusedMessageId}
                replyingTo={replyingTo}
                setReplyingTo={setReplyingTo}
                inputDirection={inputDirection}
                setInputDirection={setInputDirection}
                isRecording={isRecording}
                isFinalizing={isFinalizing}
                recordElapsed={recordElapsed}
                recordProgress={recordProgress}
                recordError={recordError}
                previewUrl={previewUrl}
                previewIsPlaying={previewIsPlaying}
                previewCurrentTime={previewCurrentTime}
                previewDuration={previewDuration}
                previewProgress={previewProgress}
                isSendingPreview={isSendingPreview}
                previewError={previewError}
                hasNewMessageIndicator={hasNewMessageIndicator}
                loadingOlderMessages={loadingOlderMessages}
                hasMoreMessages={hasMoreMessages}
                onBackToList={handleBackToList}
                setIsMobileSidebarOpen={setIsMobileSidebarOpen}
                setSettingsOpen={setSettingsOpen}
                setDetailsOpen={setDetailsOpen}
                deleteChatDialogOpen={deleteChatDialogOpen}
                setDeleteChatDialogOpen={setDeleteChatDialogOpen}
                setIsImagePreviewOpen={setIsImagePreviewOpen}
                draggingMessage={draggingMessage}
                dragOffset={dragOffset}
                dragThreshold={dragThreshold}
                isConnected={isConnected}
                connectionState={connectionState}
                handleSubmit={handleSubmit}
                handleTypingStart={handleTypingStart}
                handleTypingStop={handleTypingStop}
                deleteMessage={deleteMessage}
                confirmDelete={confirmDelete}
                saveEditMessage={saveEditMessage}
                handleDragStart={handleDragStart}
                handleViewUserProfile={handleViewUserProfile}
                handleDeleteChat={handleDeleteChat}
                loadOlderMessages={loadOlderMessages}
                scrollToBottom={scrollToBottom}
                startRecording={startRecording}
                stopRecording={stopRecording}
                cancelRecording={cancelRecording}
                sendPreview={sendPreview}
                discardPreview={discardPreview}
                togglePreviewPlay={togglePreviewPlay}
                seekPreview={seekPreview}
                getMessageStatus={getMessageStatus}
                formatElapsed={formatElapsed}
                isCurrentUserBlockingSelected={isCurrentUserBlockingSelected}
                isFriendWithSelected={isFriendWithSelected}
                updateConversationsList={updateConversationsList}
                setGroupMembers={setGroupMembers}
                setGroupMembersLoading={setGroupMembersLoading}
                setGroupMembersError={setGroupMembersError}
                setGroupDetails={setGroupDetails}
                blockedUsers={blockedUsers}
                textareaRef={textareaRef}
                messagesEndRef={messagesEndRef}
                messagesContainerRef={messagesContainerRef}
                messagesTopRef={messagesTopRef}
                temporaryMessagesRef={temporaryMessagesRef}
                messageVersionsRef={messageVersionsRef}
                previewAudioRef={previewAudioRef}
                isMuted={isCurrentMuted}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Settings SlideOver */}
      <SettingsPanel
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false);
          navigate(conversation?._id ? `/chat/conversation/${conversation._id}` : '/chat/conversations');
        }}
        currentTheme={currentTheme}
        onThemeChange={handleThemeChange}
        user={user}
        onLogout={logout}
        onUnblockUser={(updatedBlockedUsers) => setBlockedUsers(updatedBlockedUsers)}
      />

      {/* Decoration Picker */}
      <Suspense fallback={null}>
        <DecorationPicker
          open={showDecorationPicker}
          onOpenChange={setShowDecorationPicker}
          currentDecoration={avatarDecoration}
          onSelect={async (decoration) => {
            setAvatarDecoration(decoration);
            try {
              await updateAvatarDecoration(decoration);
              updateProfile({ avatarDecoration: decoration });
              toast('Decoration updated', { variant: 'success' });
            } catch {
              toast('Failed to save decoration', { variant: 'error' });
            }
          }}
          userProfilePic={user?.profilePic}
          username={user?.username}
          userRole={user?.role}
          unlockedDecorations={unlockedDecorations}
        />
      </Suspense>

      {/* Song Picker */}
      <Suspense fallback={null}>
        <SongPicker
          open={showSongPicker}
          onOpenChange={setShowSongPicker}
          currentSong={profileSong}
          onSelect={async (song) => {
            setProfileSong(song);
            try {
              await updateProfileSong(song);
              updateProfile({ profileSong: song });
              toast('Profile song updated', { variant: 'success' });
            } catch {
              toast('Failed to save profile song', { variant: 'error' });
            }
          }}
        />
      </Suspense>

      <DeleteMessageDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        messageToDelete={messageToDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setMessageToDelete(null);
        }}
        onConfirm={(id) => {
          deleteMessage(id);
          setDeleteDialogOpen(false);
        }}
      />

      <ConversationDetails
        detailsOpen={detailsOpen}
        setDetailsOpen={setDetailsOpen}
        t={t}
        selectedUser={selectedUser}
        selectedGroup={selectedGroup}
        conversation={conversation}
        messages={messages}
        user={user}
        toAbsoluteUrlFn={toAbsoluteUrl}
        groupMembers={groupMembers}
        setGroupMembers={setGroupMembers}
        groupMembersLoading={groupMembersLoading}
        groupMembersError={groupMembersError}
        groupDetails={groupDetails}
        setGroupDetails={setGroupDetails}
        setSelectedGroup={setSelectedGroup}
        isMemberAdmin={isMemberAdmin}
        isCurrentUserAdmin={isCurrentUserAdmin}
        isCurrentUserOwner={isCurrentUserOwner}
        handleMakeAdmin={handleMakeAdmin}
        handleRemoveAdmin={handleRemoveAdmin}
        handleKickMember={handleKickMember}
        blockedUsers={blockedUsers}
        blockUserApi={blockUserApi}
        unblockUserApi={unblockUserApi}
        getBlockRelationshipApi={getBlockRelationshipApi}
        setBlockedUsers={setBlockedUsers}
        setBlockedRelationship={setBlockedRelationship}
        setIsFriendWithSelected={setIsFriendWithSelected}
        getFriendshipStatus={getFriendshipStatus}
        isCurrentUserBlockingSelected={isCurrentUserBlockingSelected}
        handleArchiveToggle={handleArchiveToggle}
        setDeleteChatDialogOpen={setDeleteChatDialogOpen}
        isMuted={isCurrentMuted}
        onToggleMute={handleToggleMute}
        makingAdminIds={makingAdminIds}
        removingAdminIds={removingAdminIds}
        removingMemberIds={removingMemberIds}
        showArchived={showArchived}
        onViewProfile={handleViewUserProfile}
      />
    </div>
  );
};

export default Chat;
