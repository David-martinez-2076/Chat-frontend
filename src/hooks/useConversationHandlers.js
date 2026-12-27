import React from 'react';

// Conversation list/selection logic: fetch, normalize, select, open user profile,
// create/get-or-create conversations, URL-driven conversation restore.
export const useConversationHandlers = (ctx) => {
  const {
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
  onToast,
  user,
  } = ctx;

  const normalizeGroup = (g) => ({
    _id: g._id,
    isGroup: true,
    chatType: 'GROUP_CHAT',
    groupName: g.groupName,
    groupPhoto: g.groupPhoto,
    participants: g.participants,
    lastMessage: g.lastMessage || null,
    updatedAt: g.updatedAt,
    createdAt: g.createdAt,
    archived: g.archived || false
  });

  const fetchConversations = async () => {
    try {
      setSidebarLoading(true);

      if (showArchived) {
        // When viewing archived: fetch ONLY archived chats of both types (parallel)
        const [archivedDirects, archivedGroups] = await Promise.all([
          getArchivedDirectMessages(),
          getArchivedGroupChats()
        ]);

        const directs = Array.isArray(archivedDirects) ? archivedDirects : [];
        const groups = Array.isArray(archivedGroups) ? archivedGroups : [];
        const normalizedGroups = groups.map(normalizeGroup);
        const merged = [...directs, ...normalizedGroups];
        merged.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
        setConversations(merged);

        // Already have archived data, update state
        setHasArchived(merged.length > 0);
        setArchivedUserIds(directs.map((c) => c?.otherUser?._id).filter(Boolean));
      } else {
        // When viewing active: fetch ONLY unarchived chats of both types (parallel)
        const [directs, groups, archivedDirects, archivedGroups] = await Promise.all([
          getConversations(false),
          getGroups(false),
          // Fetch archived counts in parallel for badge display
          getArchivedDirectMessages().catch(() => []),
          getArchivedGroupChats().catch(() => [])
        ]);

        const directsList = Array.isArray(directs) ? directs : [];
        const groupsList = Array.isArray(groups) ? groups : [];
        const normalizedGroups = groupsList.map(normalizeGroup);
        const merged = [...directsList, ...normalizedGroups];
        merged.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
        setConversations(merged);

        // Update archived badge state
        const archivedDirectsList = Array.isArray(archivedDirects) ? archivedDirects : [];
        const archivedGroupsList = Array.isArray(archivedGroups) ? archivedGroups : [];
        const hasAnyArchived = archivedDirectsList.length > 0 || archivedGroupsList.length > 0;
        setHasArchived(hasAnyArchived);
        setArchivedUserIds(archivedDirectsList.map((c) => c?.otherUser?._id).filter(Boolean));
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error('Error fetching conversations:', error);
      }
      setConversations([]);
    } finally {
      setSidebarLoading(false);
    }
  };

  const handleConversationUpdate = (conversationUpdate) => {
    const currentUserId = (user?.id || user?._id)?.toString();
    const isSelfOtherUser =
      !conversationUpdate?.isGroup &&
      conversationUpdate?.otherUser?._id &&
      currentUserId &&
      conversationUpdate.otherUser._id.toString() === currentUserId;

    setConversations(prev => {
      const existingIndex = prev.findIndex(c => c._id === conversationUpdate._id);
      const existingConv = existingIndex >= 0 ? prev[existingIndex] : null;
      const updatedConv = isSelfOtherUser
        ? {
            ...conversationUpdate,
            otherUser:
              existingConv?.otherUser ||
              (typeof conversationUpdate.lastMessage?.sender === 'object'
                ? conversationUpdate.lastMessage.sender
                : conversationUpdate.otherUser),
          }
        : conversationUpdate;

      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = { ...existingConv, ...updatedConv };
        const [movedConversation] = updated.splice(existingIndex, 1);
        return [movedConversation, ...updated];
      } else {
        return [updatedConv, ...prev];
      }
    });

    if (conversation?._id === conversationUpdate._id) {
      if (conversationUpdate.isGroup) {
        setSelectedGroup({
          _id: conversationUpdate._id,
          name: conversationUpdate.groupName,
          photo: conversationUpdate.groupPhoto,
          participants: conversationUpdate.participants || []
        });
        setSelectedUser(null);
      } else if (!isSelfOtherUser) {
        setSelectedUser(conversationUpdate.otherUser);
        setSelectedGroup(null);
      }
    }
  };

  const handleArchiveToggle = async () => {
    if (!conversation?._id) return;
    const isArchived = conversation?.archived === true || showArchived === true;
    try {
      setLoading(true);

      // Invalidate cache before making changes
      invalidateConversationsCache();

      if (isArchived) {
        await unarchiveConv(conversation._id);
        invalidateConversationsCache();
        const restored = { ...conversation, archived: false };
        setConversation(prev => (prev ? { ...prev, archived: false } : prev));
        if (showArchived) {
          setShowArchived(false);
        } else {
          setConversations(prev => {
            const exists = prev.some(c => c._id === restored._id);
            const next = exists
              ? prev.map(c => (c._id === restored._id ? { ...c, ...restored } : c))
              : [restored, ...prev];
            return next.sort(
              (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
            );
          });
        }
        onToast?.('Conversation restored', { variant: 'success' });
      } else {
        await archiveConv(conversation._id);
        setConversations(prev => prev.filter(c => c._id !== conversation._id));
        setConversation(null);
        setSelectedUser(null);
        setMessages([]);
        setHasArchived(true);
        onToast?.('Conversation archived', { variant: 'info' });
      }

      // Re-check archived existence in background (both types) - parallel fetch
      const [archivedDirectsCheck, archivedGroupsCheck] = await Promise.all([
        getArchivedDirectMessages().catch(() => []),
        getArchivedGroupChats().catch(() => [])
      ]);

      const archivedDirectsList = Array.isArray(archivedDirectsCheck) ? archivedDirectsCheck : [];
      const archivedGroupsList = Array.isArray(archivedGroupsCheck) ? archivedGroupsCheck : [];
      const hasAnyArchived = archivedDirectsList.length > 0 || archivedGroupsList.length > 0;

      setHasArchived(hasAnyArchived);
      setArchivedUserIds(archivedDirectsList.map((c) => c?.otherUser?._id).filter(Boolean));
    } catch (err) {
      console.error('❌ Error toggling archive:', err);
      console.warn('Failed to update archive status');
    } finally {
      setLoading(false);
    }
  };

  const updateConversationsList = React.useCallback((conversationId, newMessage) => {
    setConversations(prev => {
      const updated = prev.map(conv => {
        if (conv._id === conversationId) {
          return {
            ...conv,
            lastMessage: newMessage,
            updatedAt: new Date(newMessage.createdAt)
          };
        }
        return conv;
      });

      // Sort by last message time or creation time for empty conversations
      return updated.sort((a, b) => {
        const timeA = a.lastMessage?.createdAt || a.createdAt || a.updatedAt;
        const timeB = b.lastMessage?.createdAt || b.createdAt || b.updatedAt;
        return new Date(timeB) - new Date(timeA);
      });
    });
  }, []);

  const handleSelectUser = async (targetUser) => {
    // Cancel any pending requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new AbortController for this request
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setSelectedUser(targetUser);
    setActiveTab('conversations');
    setLoading(true);
    setLoadingOlderMessages(false);
    setTypingUsers([]); // Clear typing users on new chat
    setIsMobileSidebarOpen(false);
    setMessages([]); // Clear previous messages immediately

    try {
      const response = await api.post('/conversations/get-or-create', {
        targetUserId: targetUser._id
      });

      if (signal.aborted) return;

      const conversationData = response.data;
      setConversation(conversationData);

      // Refresh selected user to ensure lastSeen is present
      try {
        const res = await api.get(`/users/${targetUser._id}`);
        if (res?.data) {
          setSelectedUser((prev) => ({ ...prev, ...res.data }));
        }
      } catch { /* ignore */ }
      try {
        if (getFriendshipStatus && setIsFriendWithSelected) {
          const fs = await getFriendshipStatus(targetUser._id);
          setIsFriendWithSelected(fs?.status === 'friends');
        }
      } catch { /* ignore */ }

      if (socket) {
        socket.emit('join_conversation', conversationData._id);
      }

      // Load initial batch of messages
      const messagesResponse = await api.get(`/messages/${conversationData._id}?limit=50`, {
        signal
      });

      if (signal.aborted) return;

      const messagesData = messagesResponse.data.messages || messagesResponse.data;
      const hasMore = messagesResponse.data.hasMore !== undefined
        ? messagesResponse.data.hasMore
        : (Array.isArray(messagesData) && messagesData.length >= 50);

      setHasMoreMessages(hasMore);
      const loadedMessages = Array.isArray(messagesData) ? messagesData.map(msg => ({ ...msg, animate: false })) : [];
      setMessages(loadedMessages);

      // Track message versions for conflict detection
      loadedMessages.forEach(msg => {
        if (msg.version) {
          messageVersionsRef.current.set(msg._id, msg.version);
        }
      });

      
      // Scroll to bottom after messages render - use multiple attempts for reliability
      requestAnimationFrame(() => {
        scrollToBottom('auto');
        // Second attempt after a short delay to ensure images/content loaded
        setTimeout(() => scrollToBottom('auto'), 100);
      });

      setConversations(prev => {
        const exists = prev.find(c => c._id === conversationData._id);
        if (!exists) {
          const newConv = {
            _id: conversationData._id,
            otherUser: targetUser,
            lastMessage: null,
            updatedAt: new Date(), // Set current time for new conversations
            createdAt: new Date()  // Add creation time
          };
          // Add to beginning of list
          return [newConv, ...prev];
        }
        return prev;
      });

    } catch (error) {
      // Ignore abort errors
      if (error.name === 'AbortError' || error.name === 'CanceledError' || error.code === 'ERR_CANCELED') {
        return;
      }
      if (import.meta.env.DEV) {
        console.error('Error starting conversation:', error);
        console.warn('Failed to start conversation');
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  };

  // View user profile (from UsersList or FriendsList)
  const handleViewUserProfile = async (targetUser) => {
    // Immediately show profile with available data (instant UI response)
    setViewingUserProfile(targetUser);
    setViewingUserFriendStatus(null);
    setViewingUserFriendLoading(true);
    setIsMobileSidebarOpen(false);
    // Update URL to reflect user profile view
    navigate(`/chat/profile/${targetUser._id}`);
    
    try {
      // Fetch full user data with profile info in background
      const [userRes, statusRes] = await Promise.all([
        api.get(`/users/${targetUser._id}`),
        import('@/services/api').then(m => m.getFriendshipStatus(targetUser._id))
      ]);
      
      console.log('🎵 User profile data:', userRes.data);
      console.log('🎵 User profileSong:', userRes.data.profileSong);
      console.log('🎵 Preview URL length:', userRes.data.profileSong?.preview?.length);
      console.log('🎵 Full Preview URL:', userRes.data.profileSong?.preview);
      
      // Update with full data
      setViewingUserProfile(userRes.data);
      setViewingUserFriendStatus(statusRes);
    } catch (error) {
      console.error('Error fetching user profile:', error);
      // Keep showing profile with available data
      setViewingUserFriendStatus({ status: 'none' });
    } finally {
      setViewingUserFriendLoading(false);
    }
  };

  const handleCloseUserProfile = () => {
    setViewingUserProfile(null);
    setViewingUserFriendStatus(null);
    // Navigate back to previous tab
    navigate(`/chat/${activeTab === 'profile' ? 'profile' : activeTab}`);
  };

  const handleStartChatFromProfile = (targetUser) => {
    setViewingUserProfile(null);
    setViewingUserFriendStatus(null);
    handleSelectUser(targetUser);
    // URL will be updated by handleSelectUser -> handleSelectConversation
  };

  const handleAddFriendFromProfile = async (userId) => {
    setViewingUserFriendLoading(true);
    try {
      const { sendFriendRequest } = await import('@/services/api');
      const result = await sendFriendRequest(userId);
      setViewingUserFriendStatus({ status: 'request_sent', requestId: result._id });
    } catch (error) {
      console.error('Error sending friend request:', error);
    } finally {
      setViewingUserFriendLoading(false);
    }
  };

  const handleCancelRequestFromProfile = async (requestId) => {
    setViewingUserFriendLoading(true);
    try {
      const { cancelFriendRequest } = await import('@/services/api');
      await cancelFriendRequest(requestId);
      setViewingUserFriendStatus({ status: 'none' });
    } catch (error) {
      console.error('Error cancelling friend request:', error);
    } finally {
      setViewingUserFriendLoading(false);
    }
  };

  const handleSelectConversation = async (conv) => {
    // If this conversation is already active, don't wipe messages or refetch
    if (conv?._id && conversation?._id === conv._id) {
      setIsMobileSidebarOpen(false);
      setViewingUserProfile(null);
      if (activeTab === 'profile') {
        setActiveTab('conversations');
      }
      if (setUnreadCounts) {
        setUnreadCounts(prev => {
          if (!prev[conv._id]) return prev;
          const next = { ...prev };
          delete next[conv._id];
          return next;
        });
      }
      navigate(`/chat/conversation/${conv._id}`);
      return;
    }

    // Cancel any pending requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new AbortController for this request
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setConversation(conv);
    setLastSeenMessageIds([]);
    if (setUnreadCounts && conv?._id) {
      setUnreadCounts(prev => {
        if (!prev[conv._id]) return prev;
        const next = { ...prev };
        delete next[conv._id];
        return next;
      });
    }
    setDetailsOpen(false);
    setLoading(true);
    setLoadingOlderMessages(false);
    setTypingUsers([]); // Clear typing users on conversation change
    setIsMobileSidebarOpen(false);
    setMessages([]); // Clear previous messages immediately
    setViewingUserProfile(null); // Clear user profile view
    // Update URL to reflect selected conversation
    navigate(`/chat/conversation/${conv._id}`);
    // Switch back to conversations tab if viewing profile
    if (activeTab === 'profile') {
      setActiveTab('conversations');
    }

    const isGroup = conv.isGroup === true || !!conv.groupName;
    if (isGroup) {
      setSelectedGroup({
        _id: conv._id,
        name: conv.groupName,
        photo: conv.groupPhoto,
        participants: conv.participants || []
      });
      setSelectedUser(null);
    } else {
      setSelectedUser(conv.otherUser);
      setSelectedGroup(null);
      // Fetch block relationship & friendship status for this peer
      try {
        const rel = await getBlockRelationshipApi(conv.otherUser._id);
        setBlockedRelationship(rel);
      } catch { /* ignore */ }
      try {
        if (getFriendshipStatus && setIsFriendWithSelected) {
          const fs = await getFriendshipStatus(conv.otherUser._id);
          setIsFriendWithSelected(fs?.status === 'friends');
        }
      } catch { /* ignore */ }
      // Refresh selected user details to include lastSeen
      try {
        const res = await api.get(`/users/${conv.otherUser._id}`);
        if (res?.data) {
          setSelectedUser((prev) => ({ ...prev, ...res.data }));
        }
      } catch { /* ignore */ }
    }

    try {
      if (socket) {
        socket.emit('join_conversation', conv._id);
      }

      // Load initial batch of messages (most recent 50)
      const messagesResponse = await api.get(`/messages/${conv._id}?limit=50`, {
        signal
      });

      // Check if request was aborted
      if (signal.aborted) return;

      const messagesData = messagesResponse.data.messages || messagesResponse.data;
      const hasMore = messagesResponse.data.hasMore !== undefined
        ? messagesResponse.data.hasMore
        : (Array.isArray(messagesData) && messagesData.length >= 50);

      setHasMoreMessages(hasMore);
      const loadedMessages = Array.isArray(messagesData) ? messagesData.map(msg => ({ ...msg, animate: false })) : [];
      setMessages(loadedMessages);

      // Track message versions for conflict detection
      loadedMessages.forEach(msg => {
        if (msg.version) {
          messageVersionsRef.current.set(msg._id, msg.version);
        }
      });

      // When opening a conversation, mark all existing messages as seen for this user (only relevant for 1:1)
      if (!isGroup) {
        const currentUserId = user?.id || user?._id;
        if (socket && currentUserId) {
          const unseenIds = messagesData
            .filter(m => {
              // Skip system messages
              if (m.type === 'system') return false;
              const senderId = typeof m.sender === 'string' ? m.sender : (m.sender?._id || m.sender?.id);
              if (!senderId || senderId === currentUserId) return false;
              const delivery = Array.isArray(m.delivery) ? m.delivery : [];
              const entry = delivery.find(d => d.user?.toString() === currentUserId.toString());
              return !entry?.seenAt;
            })
            .map(m => m._id);
          const canMarkSeen = activeTab === 'conversations' && (typeof document === 'undefined' || document.visibilityState === 'visible');
          if (unseenIds.length > 0 && canMarkSeen) {
            socket.emit('message_seen', { conversationId: conv._id, messageIds: unseenIds });
            setLastSeenMessageIds(unseenIds);
          }
        }
      }

      setConversations(prev => {
        const exists = prev.find(c => c._id === conv._id);
        if (!exists) {
          return [conv, ...prev];
        }
        return prev;
      });



      // Scroll to bottom after messages render - use multiple attempts for reliability
      requestAnimationFrame(() => {
        scrollToBottom('auto');
        // Second attempt after a short delay to ensure images/content loaded
        setTimeout(() => scrollToBottom('auto'), 100);
      });

    } catch (error) {
      // Ignore abort errors
      if (error.name === 'AbortError' || error.name === 'CanceledError' || error.code === 'ERR_CANCELED') {
        return;
      }
      if (import.meta.env.DEV) {
        console.error('Error loading conversation:', error);
        console.warn('Failed to load conversation');
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  };
  return {
    normalizeGroup,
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
  };
};
