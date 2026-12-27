import { useEffect } from 'react';

// Socket event listeners for the active chat (message ack/status, new_message,
// typing, edit/delete confirmations, group membership/admin, friend requests).
export const useChatSocketListeners = (ctx) => {
  const {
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
  } = ctx;

  useEffect(() => {
    if (socket) {
      const handleMessageAcknowledged = ({ messageId, conversationId, message: serverMessage }) => {
        // Use ref to get current conversation (avoids stale closure)
        const currentConv = conversationRef.current;
        const activeConvId = currentConv?._id || currentConv?.id;
        if (!activeConvId || conversationId?.toString() !== activeConvId.toString()) return;

        // Update temporary message status from 'sending' to 'sent'
        setMessages(prev => prev.map(msg => {
          const msgId = msg._id || msg.id;
          // Check if this is a temporary message that should be updated
          if (msg.isTemporary && (msg.status === 'sending' || msg.status === 'error')) {
            // Try to match by content and timestamp
            const tempData = temporaryMessagesRef.current.get(msgId);
            if (tempData && serverMessage) {
              const serverContent = serverMessage.content || '';
              const serverReplyTo = serverMessage.replyTo?._id || serverMessage.replyTo?.id || serverMessage.replyTo;
              if (tempData.content === serverContent &&
                ((!tempData.replyTo && !serverReplyTo) ||
                  (tempData.replyTo?.toString() === serverReplyTo?.toString()))) {
                // Mark temp data as acknowledged to prevent duplicate sends on reconnect
                temporaryMessagesRef.current.set(msgId, { ...tempData, acked: true, serverMessageId: messageId });
                // Update status to 'sent' but keep temporary flag until new_message arrives
                return { ...msg, status: 'sent', error: undefined };
              }
            }
          }
          // Also check if server message ID matches (in case reconciliation already happened)
          if (msgId === messageId && (msg.status === 'sending' || msg.status === 'error')) {
            return { ...msg, status: 'sent', error: undefined };
          }
          return msg;
        }));
      };

      // Batched status updates for better performance
      const pendingStatusUpdates = [];
      let statusUpdateTimer = null;

      const flushStatusUpdates = () => {
        if (pendingStatusUpdates.length === 0) return;

        const updates = [...pendingStatusUpdates];
        pendingStatusUpdates.length = 0;

        setMessages(prev => {
          const messageMap = new Map(prev.map(m => [m._id || m.id, m]));

          updates.forEach(({ messageId, userId, deliveredAt, seenAt, status }) => {
            const msg = messageMap.get(messageId);
            if (!msg) return;

            const existingDelivery = Array.isArray(msg.delivery) ? [...msg.delivery] : [];
            const idx = existingDelivery.findIndex(d => d.user?.toString() === userId?.toString());

            const updatedEntry = {
              ...(idx >= 0 ? existingDelivery[idx] : { user: userId }),
              deliveredAt: deliveredAt || existingDelivery[idx]?.deliveredAt,
              seenAt: seenAt || existingDelivery[idx]?.seenAt,
            };

            if (idx >= 0) {
              existingDelivery[idx] = updatedEntry;
            } else {
              existingDelivery.push(updatedEntry);
            }

            let newStatus = msg.status;
            if (seenAt) newStatus = 'seen';
            else if (deliveredAt) newStatus = 'delivered';
            else if (status) newStatus = status;
            else if (!msg.isTemporary && !newStatus) newStatus = 'sent';

            messageMap.set(messageId, { ...msg, delivery: existingDelivery, status: newStatus });
          });

          return Array.from(messageMap.values());
        });
      };

      const handleMessageStatusUpdate = ({ conversationId, messageId, userId, deliveredAt, seenAt, status }) => {
        // Use ref to get current conversation (avoids stale closure)
        const currentConv = conversationRef.current;
        const activeConvId = currentConv?._id || currentConv?.id;
        if (!activeConvId || conversationId?.toString() !== activeConvId.toString()) return;

        // Queue the update
        pendingStatusUpdates.push({ messageId, userId, deliveredAt, seenAt, status });

        // Debounce flush to batch multiple updates
        if (statusUpdateTimer) clearTimeout(statusUpdateTimer);
        statusUpdateTimer = setTimeout(flushStatusUpdates, 50);
      };

      socket.on('message:acknowledged', handleMessageAcknowledged);
      socket.on('message_acknowledged', (data) => {
        // Fallback event name without colon
        if (data) {
          handleMessageAcknowledged({
            messageId: data.messageId || data.id,
            conversationId: data.conversationId || data.conversation,
            message: data.message || data,
          });
        }
      });
      socket.on('message_sent', (data) => {
        // Some servers emit 'message_sent' to the sender
        if (data) {
          handleMessageAcknowledged({
            messageId: data.messageId || data._id || data.id,
            conversationId: data.conversationId || data.conversation,
            message: data.message || data,
          });
        }
      });
      socket.on('send_message_ack', (data) => {
        // Custom ack channel
        if (data) {
          handleMessageAcknowledged({
            messageId: data.messageId || data._id || data.id,
            conversationId: data.conversationId || data.conversation,
            message: data.message || data,
          });
        }
      });
      socket.on('message_status_update', handleMessageStatusUpdate);

      socket.on('new_message', (message) => {
        const msgConvId = typeof message.conversation === 'string'
          ? message.conversation
          : (message.conversation?._id || message.conversation?.toString?.());
        // Use ref to get current conversation (avoids stale closure)
        const currentConv = conversationRef.current;
        const activeConvId = currentConv?._id || currentConv?.id;
        const currentUserId = user?.id || user?._id;

        if (msgConvId && activeConvId && msgConvId === activeConvId) {
          if (isCurrentUserBlockingSelected()) return;

          // Debug: Log replyTo data
          if (message.replyTo && import.meta.env.DEV) {
            console.log('Received message with replyTo:', message.replyTo, 'Full message:', message);
          }

          const senderId = typeof message.sender === 'string' ? message.sender : (message.sender?._id || message.sender?.id);
          const isOwn = currentUserId && senderId && senderId === currentUserId;

          // Message reconciliation: Check if this matches a temporary message
          if (isOwn) {
            setMessages(prev => {
              const messageId = message._id || message.id;
              if (!messageId) return prev;

              // Check if message already exists (permanent ID)
              const exists = prev.some(m => {
                const mId = m._id || m.id;
                return mId && !m.isTemporary && mId.toString() === messageId.toString();
              });
              if (exists) return prev;

              // Try to find matching temporary message
              const messageContent = message.content || '';
              const messageReplyTo = message.replyTo?._id || message.replyTo?.id || message.replyTo;

              let foundTempIndex = -1;
              for (let i = prev.length - 1; i >= 0; i--) {
                const msg = prev[i];
                if (msg.isTemporary) {
                  const tempData = temporaryMessagesRef.current.get(msg._id);
                  if (tempData) {
                    // Match by content and replyTo (within 10 second window)
                    const timeDiff = Math.abs(Date.now() - tempData.timestamp);
                    if (tempData.content === messageContent &&
                      ((!tempData.replyTo && !messageReplyTo) ||
                        (tempData.replyTo?.toString() === messageReplyTo?.toString())) &&
                      timeDiff < 10000) {
                      foundTempIndex = i;
                      break;
                    }
                  }
                }
              }

              if (foundTempIndex >= 0) {
                // Replace temporary message with server message
                const newMessages = [...prev];
                const tempMsg = newMessages[foundTempIndex];
                newMessages[foundTempIndex] = {
                  ...message,
                  animate: tempMsg.animate || true,
                  // Preserve status if it was updated (e.g., to 'sent')
                  status: tempMsg.status === 'sent' ? 'sent' : undefined
                };
                // Clean up temporary message tracking
                temporaryMessagesRef.current.delete(tempMsg._id);
                return newMessages;
              }

              // No matching temporary message, add as new
              return [...prev, { ...message, animate: true }];
            });
          } else {
            // For incoming messages, prevent duplicates
            setMessages(prev => {
              const messageId = message._id || message.id;
              if (!messageId) return prev;

              // Check if message already exists
              const exists = prev.some(m => {
                const mId = m._id || m.id;
                return mId && mId.toString() === messageId.toString();
              });

              if (exists) return prev;
              return [...prev, { ...message, animate: true }];
            });
          }

          const isSystem = message.type === 'system';

          // If this is an incoming message to the active conversation, immediately ack as delivered.
          // Only mark seen when the user is actually viewing the chat (not on Profile/Users/etc and tab visible).
          // Skip system messages - they don't need delivery/seen tracking
          if (!isOwn && !isSystem && socket && currentConv?._id && message._id) {
            socket.emit('message_delivered', {
              conversationId: currentConv._id,
              messageId: message._id,
            });

            const isViewingChat = (!activeTabRef || activeTabRef.current === 'conversations')
              && (typeof document === 'undefined' || document.visibilityState === 'visible');
            if (isViewingChat) {
              socket.emit('message_seen', {
                conversationId: currentConv._id,
                messageIds: [message._id],
              });
            }
          }

          // Remove animation class after a short delay
          setTimeout(() => {
            setMessages(prev => prev.map(msg =>
              (msg._id === message._id || msg.id === message._id) ? { ...msg, animate: false } : msg
            ));
          }, 300);

          if (isOwn || pendingOwnScroll) {
            // Force scroll to bottom for own outgoing messages when they render
            scrollToBottom('auto');
            setHasNewMessageIndicator(false);
            setPendingOwnScroll(false);
          } else {
            // For incoming messages, show indicator if far from bottom; otherwise auto-scroll
            if (!isAtBottom) setHasNewMessageIndicator(true);
            if (isAtBottom) scrollToBottom('smooth');
          }
        } else if (msgConvId && setUnreadCounts) {
          const senderId = typeof message.sender === 'string' ? message.sender : (message.sender?._id || message.sender?.id);
          const isOwnOther = currentUserId && senderId && senderId.toString() === currentUserId.toString();
          if (!isOwnOther && message.type !== 'system') {
            setUnreadCounts(prev => ({
              ...prev,
              [msgConvId]: (prev[msgConvId] || 0) + 1
            }));
          }
        }
        try {
          const senderId = typeof message.sender === 'string' ? message.sender : (message.sender?._id || message.sender?.id);
          const isOwnMsg = currentUserId && senderId && senderId.toString() === currentUserId.toString();
          const isActiveConv = !!(msgConvId && activeConvId && msgConvId === activeConvId);
          if (!isOwnMsg && message.type !== 'system') {
            window.dispatchEvent(new CustomEvent('pulse:message', {
              detail: { message, conversationId: msgConvId || message.conversation, isActiveConversation: isActiveConv }
            }));
          }
        } catch { /* ignore */ }
        updateConversationsList(msgConvId || message.conversation, message);
      });

      socket.on('conversation_updated', (conversationUpdate) => {
        handleConversationUpdate(conversationUpdate);
      });

      socket.on('user_typing', (data) => {
        const currentConv = conversationRef.current;
        const incomingId = data?.conversationId?.toString?.() || currentConv?._id?.toString?.();
        const currentUserId = user?.id || user?._id;
        if (data?.userId && currentUserId && data.userId.toString() === currentUserId.toString()) return;

        const normalizedData = { ...data, conversationId: incomingId };
        if (data.isTyping) {
          setTypingUsers(prev => [
            ...prev.filter(u => !(u.userId === data.userId && u.conversationId === incomingId)),
            normalizedData
          ]);
        } else {
          setTypingUsers(prev =>
            prev.filter(u => !(u.userId === data.userId && (!incomingId || u.conversationId === incomingId)))
          );
        }
      });

      // EDIT EVENT LISTENERS
      socket.on('edit_message_confirm', (data) => {
        // Confirmation from server for our own edit action
        const { messageId, requestId, message } = data;
        const action = pendingActionsRef.current.get(requestId);

        if (action && action.type === 'edit' && action.messageId === messageId) {
          // Success - update with server response
          setMessages(prev => prev.map(m =>
            m._id === messageId ? {
              ...m,
              ...message,
              isOptimistic: false,
              isSaving: false
            } : m
          ));

          // Update version tracking
          if (message.version) {
            messageVersionsRef.current.set(messageId, message.version);
          }

          // Clean up
          pendingActionsRef.current.delete(requestId);
          optimisticStatesRef.current.delete(messageId);

          // Update conversations list if needed
          const activeId = conversationRef.current?._id;
          setConversations(prev => prev.map(c => {
            if (c._id === activeId && c.lastMessage && c.lastMessage._id === messageId) {
              return {
                ...c,
                lastMessage: { ...c.lastMessage, ...message },
                updatedAt: new Date(message.editedAt || message.updatedAt)
              };
            }
            return c;
          }));
        }
      });

      socket.on('message_edited', (updated) => {
        // Broadcast from server - message edited by someone else
        // Use ref to get current conversation (avoids stale closure)
        const currentConv = conversationRef.current;
        if (updated.conversation === currentConv?._id) {
          const wasOurAction = Array.from(pendingActionsRef.current.values())
            .some(action => action.type === 'edit' && action.messageId === updated._id);

          if (!wasOurAction) {
            // Update message from server
            setMessages(prev => prev.map(m =>
              m._id === updated._id ? { ...m, ...updated, isOptimistic: false } : m
            ));

            // Update version tracking
            if (updated.version) {
              messageVersionsRef.current.set(updated._id, updated.version);
            }

            // Update conversations list if needed
            setConversations(prev => prev.map(c => {
              if (c._id === updated.conversation && c.lastMessage && c.lastMessage._id === updated._id) {
                return {
                  ...c,
                  lastMessage: { ...c.lastMessage, ...updated },
                  updatedAt: new Date(updated.editedAt || updated.updatedAt)
                };
              }
              return c;
            }));
          }
        }
      });

      socket.on('edit_message_error', (errorData) => {
        const { messageId, requestId } = errorData;
        const action = pendingActionsRef.current.get(requestId);

        if (action && action.type === 'edit') {
          // Rollback optimistic edit
          const originalState = optimisticStatesRef.current.get(messageId);
          if (originalState) {
            setMessages(prev => prev.map(m =>
              m._id === messageId ? { ...originalState, isOptimistic: false } : m
            ));
          }
          optimisticStatesRef.current.delete(messageId);
          pendingActionsRef.current.delete(requestId);
        }

        if (import.meta.env.DEV) {
          console.error('❌ Edit message error:', errorData);
        }
      });

      socket.on('edit_message_conflict', (data) => {
        const { messageId, requestId, currentVersion, currentContent, error } = data;
        const action = pendingActionsRef.current.get(requestId);

        if (action && action.type === 'edit') {
          // Conflict detected - rollback and show current version
          const originalState = optimisticStatesRef.current.get(messageId);
          if (originalState) {
            setMessages(prev => prev.map(m =>
              m._id === messageId ? {
                ...originalState,
                content: currentContent,
                version: currentVersion,
                isOptimistic: false,
                conflictError: error
              } : m
            ));
          }

          // Update version
          messageVersionsRef.current.set(messageId, currentVersion);

          // Clean up
          optimisticStatesRef.current.delete(messageId);
          pendingActionsRef.current.delete(requestId);

          // Exit edit mode
          setEditingMessageId(null);
          setEditingContent('');

          // Show conflict notification (could be enhanced with a toast)
          if (import.meta.env.DEV) {
            console.warn('Edit conflict:', error);
          }
        }
      });

      // DELETE EVENT LISTENERS
      socket.on('delete_message_confirm', (data) => {
        // Confirmation from server for our own delete action
        const { messageId, requestId, newLastMessage } = data;
        const action = pendingActionsRef.current.get(requestId);

        if (action && action.type === 'delete' && action.messageId === messageId) {
          // Success - clean up
          pendingActionsRef.current.delete(requestId);
          optimisticStatesRef.current.delete(messageId);

          // Update conversation with new last message if provided
          const activeId = conversationRef.current?._id;
          if (newLastMessage !== undefined) {
            setConversations(prev => prev.map(conv => {
              if (conv._id === activeId) {
                return {
                  ...conv,
                  lastMessage: newLastMessage,
                  updatedAt: new Date()
                };
              }
              return conv;
            }));
          }
        }
      });

      socket.on('message_deleted', (data) => {
        // Broadcast from server - message deleted by someone else
        // Use ref to get current conversation (avoids stale closure)
        const currentConv = conversationRef.current;
        if (data.conversationId === currentConv?._id) {
          // Only handle if we didn't already optimistically delete it
          const wasOurAction = Array.from(pendingActionsRef.current.values())
            .some(action => action.type === 'delete' && action.messageId === data.messageId);

          if (!wasOurAction) {
            handleMessageDelete(data.messageId, data.newLastMessage);
          }
        }
      });

      socket.on('delete_message_error', (errorData) => {
        const { messageId, requestId, error } = errorData;
        const action = pendingActionsRef.current.get(requestId);

        if (action && action.type === 'delete') {
          // Rollback optimistic delete
          const originalState = optimisticStatesRef.current.get(messageId);
          rollbackMessageDelete(messageId, originalState);
          optimisticStatesRef.current.delete(messageId);
          pendingActionsRef.current.delete(requestId);
        }

        if (import.meta.env.DEV) {
          console.error('❌ Delete message error:', errorData);
        }
        setDeleteDialogOpen(true);
        setMessageToDelete({
          id: messageId || null,
          error: error || 'Failed to delete message'
        });
      });

      socket.on('message_error', (err) => {
        if (err?.code === 403 || /can't message/i.test(err?.error || '')) {
          if (import.meta.env.DEV) {
            console.warn("You can't message this user");
          }
        }

        // Handle message send errors - update temporary messages to error state
        if (err?.messageId || err?.tempId) {
          const errorId = err.messageId || err.tempId;
          setMessages(prev => prev.map(msg => {
            const msgId = msg._id || msg.id;
            if (msg.isTemporary && msgId === errorId) {
              return {
                ...msg,
                status: 'error',
                error: err.error || 'Failed to send message'
              };
            }
            return msg;
          }));
        } else {
          // If no specific message ID, mark most recent temporary message as error
          setMessages(prev => {
            const newMessages = [...prev];
            for (let i = newMessages.length - 1; i >= 0; i--) {
              if (newMessages[i].isTemporary && newMessages[i].status === 'sending') {
                newMessages[i] = {
                  ...newMessages[i],
                  status: 'error',
                  error: err.error || 'Failed to send message'
                };
                break;
              }
            }
            return newMessages;
          });
        }
      });

      // Group membership/admin realtime updates
      socket.on('group_members_added', ({ group }) => {
        try {
          // Use ref to get current conversation (avoids stale closure)
          const currentConv = conversationRef.current;
          const activeId = currentConv?._id || currentConv?.id;
          if (group?._id && activeId && group._id.toString() === activeId.toString()) {
            setGroupDetails(group);
            setGroupMembers(group.participants || []);
            setSelectedGroup(prev => prev ? { ...prev, participants: group.participants || [] } : prev);
          }
        } catch { /* ignore */ }
      });

      socket.on('group_member_removed', ({ group }) => {
        try {
          // Use ref to get current conversation (avoids stale closure)
          const currentConv = conversationRef.current;
          const activeId = currentConv?._id || currentConv?.id;
          if (group?._id && activeId && group._id.toString() === activeId.toString()) {
            setGroupDetails(group);
            setGroupMembers(group.participants || []);
            setSelectedGroup(prev => prev ? { ...prev, participants: group.participants || [] } : prev);
          }
        } catch { /* ignore */ }
      });

      socket.on('group_admin_transferred', ({ group }) => {
        try {
          // Use ref to get current conversation (avoids stale closure)
          const currentConv = conversationRef.current;
          const activeId = currentConv?._id || currentConv?.id;
          if (group?._id && activeId && group._id.toString() === activeId.toString()) {
            setGroupDetails(group);
            setGroupMembers(group.participants || []);
            setSelectedGroup(prev => prev ? { ...prev, participants: group.participants || [] } : prev);
          }
        } catch { /* ignore */ }
      });

      socket.on('group_admin_added', ({ group }) => {
        try {
          // Use ref to get current conversation (avoids stale closure)
          const currentConv = conversationRef.current;
          const activeId = currentConv?._id || currentConv?.id;
          if (group?._id && activeId && group._id.toString() === activeId.toString()) {
            setGroupDetails(group);
            setGroupMembers(group.participants || []);
            setSelectedGroup(prev => prev ? { ...prev, participants: group.participants || [] } : prev);
          }
        } catch { /* ignore */ }
      });

      socket.on('group_admin_removed', ({ group }) => {
        try {
          // Use ref to get current conversation (avoids stale closure)
          const currentConv = conversationRef.current;
          const activeId = currentConv?._id || currentConv?.id;
          if (group?._id && activeId && group._id.toString() === activeId.toString()) {
            setGroupDetails(group);
            setGroupMembers(group.participants || []);
            setSelectedGroup(prev => prev ? { ...prev, participants: group.participants || [] } : prev);
          }
        } catch { /* ignore */ }
      });

      // Real-time friend request received
      socket.on('friend_request_received', (request) => {
        setPendingRequestsCount?.(prev => prev + 1);
        const fromId = request?.from?._id || request?.from;
        const viewed = viewingUserProfileRef?.current;
        if (viewed && fromId && viewed._id?.toString() === fromId.toString()) {
          setViewingUserFriendStatus?.({ status: 'request_received', requestId: request._id });
        }
      });

      // Real-time friend request cancelled by sender
      socket.on('friend_request_cancelled', (data) => {
        setPendingRequestsCount?.(prev => Math.max(0, prev - 1));
        const fromId = data?.from;
        const viewed = viewingUserProfileRef?.current;
        if (viewed && fromId && viewed._id?.toString() === fromId.toString()) {
          setViewingUserFriendStatus?.({ status: 'none' });
        }
      });

      // Real-time friend request rejected by recipient
      socket.on('friend_request_rejected', (data) => {
        const toId = data?.to;
        const viewed = viewingUserProfileRef?.current;
        if (viewed && toId && viewed._id?.toString() === toId.toString()) {
          setViewingUserFriendStatus?.({ status: 'none' });
        }
      });

      // Real-time friend removed
      socket.on('friend_removed', (data) => {
        const removedId = data?.userId;
        const currentConv = conversationRef.current;
        if (currentConv && !currentConv.isGroup && currentConv.otherUser?._id?.toString() === removedId?.toString()) {
          setIsFriendWithSelected?.(false);
        }
        const viewed = viewingUserProfileRef?.current;
        if (viewed && removedId && viewed._id?.toString() === removedId.toString()) {
          setViewingUserFriendStatus?.({ status: 'none' });
        }
      });

      // Real-time block / unblock updates
      socket.on('user_blocked_by', ({ userId: blockerId } = {}) => {
        if (!blockerId) return;
        const currentConv = conversationRef.current;
        if (currentConv && !currentConv.isGroup && currentConv.otherUser?._id?.toString() === blockerId.toString()) {
          setBlockedRelationship?.(prev => ({ ...prev, blockedMe: true }));
          setIsFriendWithSelected?.(false);
        }
        const viewed = viewingUserProfileRef?.current;
        if (viewed && viewed._id?.toString() === blockerId.toString()) {
          setViewingUserFriendStatus?.({ status: 'none' });
        }
      });

      socket.on('user_unblocked_by', ({ userId: unblockerId } = {}) => {
        if (!unblockerId) return;
        const currentConv = conversationRef.current;
        if (currentConv && !currentConv.isGroup && currentConv.otherUser?._id?.toString() === unblockerId.toString()) {
          setBlockedRelationship?.(prev => ({ ...prev, blockedMe: false }));
        }
      });

      socket.on('user_blocked', ({ targetUserId } = {}) => {
        if (!targetUserId) return;
        setBlockedUsers?.(prev => (prev.includes(targetUserId) ? prev : [...prev, targetUserId]));
        const currentConv = conversationRef.current;
        if (currentConv && !currentConv.isGroup && currentConv.otherUser?._id?.toString() === targetUserId.toString()) {
          setBlockedRelationship?.(prev => ({ ...prev, iBlocked: true }));
          setIsFriendWithSelected?.(false);
        }
      });

      socket.on('user_unblocked', ({ targetUserId } = {}) => {
        if (!targetUserId) return;
        setBlockedUsers?.(prev => prev.filter(id => id !== targetUserId));
        const currentConv = conversationRef.current;
        if (currentConv && !currentConv.isGroup && currentConv.otherUser?._id?.toString() === targetUserId.toString()) {
          setBlockedRelationship?.(prev => ({ ...prev, iBlocked: false }));
        }
      });

      // Real-time tier celebration + immediate chat unlock when friend request is accepted
      socket.on('friend_request_accepted', async (request) => {
        const toId = request?.to?._id || request?.to;
        const fromId = request?.from?._id || request?.from;
        const currentConv = conversationRef.current;
        const activeOtherId = currentConv && !currentConv.isGroup ? currentConv.otherUser?._id?.toString() : null;

        if (activeOtherId && (activeOtherId === toId?.toString() || activeOtherId === fromId?.toString())) {
          setIsFriendWithSelected?.(true);
        }

        const viewed = viewingUserProfileRef?.current;
        if (viewed && (viewed._id?.toString() === toId?.toString() || viewed._id?.toString() === fromId?.toString())) {
          setViewingUserFriendStatus?.({ status: 'friends' });
        }

        if (request?.to) {
          // Update friends count and show tier celebration
          const userId = user?.id || user?._id;
          
          setFriendsCount(prev => {
            const newCount = prev + 1;
            const newTier = Math.min(newCount + 1, 9);
            
            // Show tier celebration for every new friend (up to tier 9)
            if (newCount <= 8 && userId) {

              setTierCelebration({ isOpen: true, newTier, friendsCount: newCount, wonDecorations: [] });
            }
            
            return newCount;
          });
        }
      });

      return () => {
        socket.off('message:acknowledged', handleMessageAcknowledged);
        socket.off('message_acknowledged');
        socket.off('message_sent');
        socket.off('send_message_ack');
        socket.off('message_status_update', handleMessageStatusUpdate);
        socket.off('new_message');
        socket.off('conversation_updated');
        socket.off('user_typing');
        socket.off('edit_message_confirm');
        socket.off('message_edited');
        socket.off('edit_message_error');
        socket.off('edit_message_conflict');
        socket.off('delete_message_confirm');
        socket.off('message_deleted');
        socket.off('delete_message_error');
        socket.off('message_error');
        socket.off('group_members_added');
        socket.off('group_member_removed');
        socket.off('group_admin_transferred');
        socket.off('group_admin_added');
        socket.off('group_admin_removed');
        socket.off('friend_request_received');
        socket.off('friend_request_cancelled');
        socket.off('friend_request_rejected');
        socket.off('friend_removed');
        socket.off('user_blocked_by');
        socket.off('user_unblocked_by');
        socket.off('user_blocked');
        socket.off('user_unblocked');
        socket.off('friend_request_accepted');
      };
    }
  }, [socket, conversation, isAtBottom, user]);
};
