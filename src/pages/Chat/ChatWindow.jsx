import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useSocket } from '@/context/SocketContext';
import { useAuth } from '@/hooks/useAuth';
import api, { toAbsoluteUrl, preloadDecorations } from '@/services/api';
import { formatLastSeen } from '@/lib/formatLastSeen';
import { getTextDirection } from '@/lib/detectRTL';
import { renderTextWithLinks } from '@/lib/linkify';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import MessageAttachment from '@/components/chat/MessageAttachment';
import FileUpload from '@/components/chat/FileUpload';
import AvatarDecoration from '@/components/chat/AvatarDecoration';
import {
  X,
  Trash2,
  Pencil,
  Reply,
  Send,
  Mic,
  Pause,
  Play,
  Square,
  Loader2,
  ArrowLeft,
  Info,
  MessageCircle,
  Hand,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
  Copy as CopyIcon,
  RotateCw,
  Smile,
  Link2,
  Users,
  MessageSquarePlus,
  BellOff,
} from 'lucide-react';

// The WebGPU backdrop (Shaders) is heavy, so it loads on its own chunk after the chat paints.
const ChatBackdrop = React.lazy(() => import('@/components/chat/ChatBackdrop'));

const QUICK_EMOJIS = [
  '😀', '😂', '🥰', '😍', '😎', '🤩', '😊', '🙌',
  '👍', '❤️', '🔥', '✨', '🎉', '👏', '💯', '🙏',
  '😢', '😮', '🤔', '😅', '😴', '🥳', '🤝', '🫶',
  '☕', '🌙', '🌟', '🚀', '💬', '🎧', '📸', '✅',
];

const formatDateLabel = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return date.toLocaleDateString([], { weekday: 'long' });
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
};

const getDayKey = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

const StatusIcon = ({ status }) => {
  switch (status) {
    case 'sending':
      return <Clock className="h-3 w-3 text-muted-foreground animate-pulse" />;
    case 'pending':
      return <Clock className="h-3 w-3 text-amber-500" />;
    case 'error':
      return <AlertCircle className="h-3 w-3 text-destructive" />;
    case 'sent':
      return <Check className="h-3.5 w-3.5 text-muted-foreground" />;
    case 'delivered':
      return <CheckCheck className="h-3.5 w-3.5 text-muted-foreground" />;
    case 'seen':
      return <CheckCheck className="h-3.5 w-3.5 text-primary" />;
    default:
      return null;
  }
};

export const ChatWindow = ({
  conversation,
  conversations = [],
  themeColor = 'indigo',
  onSelectConversation,
  onOpenUsers,
  onOpenFriends,
  selectedUser,
  selectedGroup,
  messages,
  setMessages,
  newMessage,
  setNewMessage,
  loading,
  typingUsers,
  editingMessageId,
  setEditingMessageId,
  editingContent,
  setEditingContent,
  focusedMessageId,
  setFocusedMessageId,
  replyingTo,
  setReplyingTo,
  inputDirection,
  setInputDirection,
  isRecording,
  isFinalizing = false,
  recordElapsed,
  recordProgress,
  recordError = null,
  previewUrl,
  previewIsPlaying,
  previewCurrentTime,
  previewDuration,
  previewProgress,
  isSendingPreview = false,
  previewError = null,
  hasNewMessageIndicator,
  loadingOlderMessages,
  hasMoreMessages,
  onBackToList,
  setIsMobileSidebarOpen,
  setSettingsOpen,
  setDetailsOpen,
  deleteChatDialogOpen,
  setDeleteChatDialogOpen,
  setIsImagePreviewOpen,
  draggingMessage,
  dragOffset,
  dragThreshold,
  isConnected,
  connectionState,
  handleSubmit,
  handleTypingStart,
  handleTypingStop,
  deleteMessage,
  confirmDelete,
  saveEditMessage,
  handleDragStart,
  handleViewUserProfile,
  handleDeleteChat,
  loadOlderMessages,
  scrollToBottom,
  startRecording,
  stopRecording,
  cancelRecording,
  sendPreview,
  discardPreview,
  togglePreviewPlay,
  seekPreview,
  getMessageStatus,
  formatElapsed,
  isCurrentUserBlockingSelected,
  isFriendWithSelected = true,
  updateConversationsList,
  setGroupMembers,
  setGroupMembersLoading,
  setGroupMembersError,
  setGroupDetails,
  blockedUsers,
  textareaRef,
  messagesEndRef,
  messagesContainerRef,
  messagesTopRef,
  temporaryMessagesRef,
  messageVersionsRef,
  previewAudioRef,
  isMuted = false,
}) => {
  const { t, i18n } = useTranslation();
  const { socket } = useSocket();
  const { user } = useAuth();
  const { toast } = useToast();
  const isRTL = i18n.language === 'ar';

  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  // Warm the Cloudinary cache for decorations that are about to be drawn.
  useEffect(() => {
    const values = [selectedUser?.avatarDecoration];
    if (selectedGroup?.participants) {
      for (const p of selectedGroup.participants) {
        if (p?.avatarDecoration) values.push(p.avatarDecoration);
      }
    }
    for (const m of messages || []) {
      if (m?.sender && typeof m.sender === 'object' && m.sender.avatarDecoration) {
        values.push(m.sender.avatarDecoration);
      }
    }
    preloadDecorations(values);
  }, [selectedUser, selectedGroup, messages]);

  // Typing users scoped to the active conversation
  const activeTypingUsers = useMemo(() => {
    if (!conversation?._id) return [];
    const activeId = conversation._id.toString();
    return (typingUsers || []).filter((u) => !u.conversationId || u.conversationId.toString() === activeId);
  }, [typingUsers, conversation?._id]);

  const handleCopyMessage = async (text, id) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedMessageId(id);
      toast(t('chat.copied'), { variant: 'success', duration: 1500 });
      setTimeout(() => setCopiedMessageId(null), 1500);
    } catch {
      toast('Copy failed', { variant: 'error' });
    }
  };

  const handleCopyConversationLink = async () => {
    if (!conversation?._id) return;
    const url = `${window.location.origin}/chat/conversation/${conversation._id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast('Conversation link copied', { variant: 'success' });
      setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      toast('Could not copy link', { variant: 'error' });
    }
  };

  const jumpToMessage = (targetId) => {
    if (!targetId) return;
    const el = messagesContainerRef.current?.querySelector(`[data-message-id="${targetId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(targetId);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightedId(null), 1300);
    }
  };

  const insertEmoji = (emoji) => {
    const next = `${newMessage}${emoji}`;
    setNewMessage(next);
    setInputDirection(getTextDirection(next));
    handleTypingStart();
    textareaRef.current?.focus();
  };

  const openDetails = async () => {
    setIsMobileSidebarOpen(false);
    setSettingsOpen(false);
    setDetailsOpen(true);

    const isGroup = conversation?.isGroup === true || !!conversation?.groupName;
    if (isGroup && conversation?._id) {
      try {
        setGroupMembersLoading(true);
        setGroupMembersError('');
        const res = await api.get(`/groups/${conversation._id}`);
        const data = res?.data || {};
        const participants = data.participants || selectedGroup?.participants || [];
        setGroupDetails(data);
        setGroupMembers(participants);
      } catch {
        setGroupMembersError('Failed to load members');
        setGroupMembers([]);
      } finally {
        setGroupMembersLoading(false);
      }
    }
  };

  const isGroup = !!selectedGroup;
  const recentQuickChats = (conversations || []).slice(0, 3);
  const canSend = newMessage.trim().length > 0 && !isRecording && !isFinalizing && !previewUrl;

  return (
    <div className="relative isolate flex flex-col h-full min-h-0 chat-canvas-bg overflow-hidden">
      {/* Living backdrop (WebGPU shader, falls back to the CSS canvas above) + tactile dot grid */}
      <React.Suspense fallback={null}>
        <ChatBackdrop themeColor={themeColor} />
      </React.Suspense>
      <div aria-hidden="true" className="chat-canvas-dots pointer-events-none absolute inset-0 -z-10" />

      {/* Header — only render full info bar when a conversation is active */}
      {conversation && (
        <header className="relative shrink-0 z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-border/60 glass-surface">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            {/* Back button (mobile) */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onBackToList}
              className="md:hidden h-9 w-9 rounded-xl shrink-0 bg-card/70 border border-border/60 text-muted-foreground hover:text-foreground hover:bg-card shadow-xs"
              aria-label="Back to conversations"
            >
              <ArrowLeft className={`h-5 w-5 ${isRTL ? 'rotate-180' : ''}`} />
            </Button>

            {selectedGroup ? (
              <button
                type="button"
                onClick={openDetails}
                className="group cursor-pointer flex items-center gap-3 min-w-0 text-start rounded-2xl -mx-1.5 px-1.5 py-1 transition-colors hover:bg-card/70"
              >
                <div className="relative w-11 h-11 shrink-0">
                  <div className="w-11 h-11 rounded-2xl avatar-soft ring-1 ring-border/60 overflow-hidden flex items-center justify-center shrink-0 font-bold text-sm shadow-xs">
                    {selectedGroup.photo ? (
                      <img
                        src={toAbsoluteUrl(selectedGroup.photo)}
                        alt={selectedGroup.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (selectedGroup.name?.[0] || 'G').toUpperCase()
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-sm sm:text-[15px] font-bold tracking-tight text-foreground truncate">
                      {selectedGroup.name}
                    </h1>
                    {isMuted && <BellOff className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {activeTypingUsers.length > 0 ? (
                      <span className="text-primary font-semibold">
                        {activeTypingUsers[0].username || 'Someone'} is typing...
                      </span>
                    ) : Array.isArray(selectedGroup.participants) ? (
                      `${selectedGroup.participants.length} members`
                    ) : (
                      t('chat.group')
                    )}
                  </p>
                </div>
              </button>
            ) : selectedUser ? (
              <button
                type="button"
                onClick={() => handleViewUserProfile(selectedUser)}
                className="group cursor-pointer flex items-center gap-3 min-w-0 text-start rounded-2xl -mx-1.5 px-1.5 py-1 transition-colors hover:bg-card/70"
              >
                <div className="relative w-11 h-11 shrink-0 flex items-center justify-center overflow-visible">
                  {selectedUser.avatarDecoration && (
                    <AvatarDecoration decorationId={selectedUser.avatarDecoration} size="sm" />
                  )}
                  <div className="relative w-11 h-11 rounded-full avatar-soft ring-1 ring-border/60 overflow-hidden flex items-center justify-center font-bold text-sm shadow-xs">
                    {selectedUser.profilePic ? (
                      <img
                        src={toAbsoluteUrl(selectedUser.profilePic)}
                        alt={selectedUser.username}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (selectedUser.displayName?.[0] || selectedUser.username?.[0] || 'U').toUpperCase()
                    )}
                  </div>
                  <span
                    className={`absolute bottom-0 end-0 w-3.5 h-3.5 rounded-full z-20 ${
                      selectedUser.isOnline ? 'status-online' : 'status-offline'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-sm sm:text-[15px] font-bold tracking-tight text-foreground truncate">
                      {selectedUser.displayName || selectedUser.username}
                    </h1>
                    {isMuted && <BellOff className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {activeTypingUsers.length > 0 ? (
                      <span className="text-primary font-semibold">{t('chat.typing')}...</span>
                    ) : connectionState === 'reconnecting' ? (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">{t('chat.reconnecting')}</span>
                    ) : connectionState === 'connecting' ? (
                      <span className="text-primary font-medium">{t('chat.connecting')}</span>
                    ) : !isConnected ? (
                      <span className="text-destructive font-medium">{t('chat.offline')}</span>
                    ) : selectedUser.isOnline ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {t('chat.online')}
                      </span>
                    ) : (
                      `${t('chat.lastSeen')}: ${formatLastSeen(selectedUser.lastSeen)}`
                    )}
                  </p>
                </div>
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 rounded-full border border-border/60 bg-surface-subtle/70 p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleCopyConversationLink}
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-card hover:shadow-xs transition-all"
              title="Copy share link"
              aria-label="Copy share link"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={openDetails}
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-card hover:shadow-xs transition-all"
              title="Conversation details"
              aria-label="Conversation details"
            >
              <Info className="h-[18px] w-[18px]" />
            </Button>
          </div>
        </header>
      )}

      {/* Delete Chat Confirm Dialog */}
      <AlertDialog open={deleteChatDialogOpen} onOpenChange={setDeleteChatDialogOpen}>
        <AlertDialogContent className="z-[100] rounded-3xl border-border/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this conversation and all messages in it. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteChat}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Messages Area */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={messagesContainerRef}
          className="absolute inset-0 overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-4"
          onClick={() => setFocusedMessageId(null)}
          style={{ overscrollBehavior: 'contain' }}
        >
          {!conversation ? (
            /* Redesigned Empty State */
            <div className="relative flex flex-col items-center justify-center h-full text-center px-5 sm:px-6 py-10 overflow-hidden">
              {/* Ambient halo — radial gradients fade out fully, so nothing gets clipped by the pane edges */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 48% 42% at 50% 34%, color-mix(in oklch, var(--primary) 14%, transparent), transparent 72%), radial-gradient(ellipse 62% 38% at 50% 108%, color-mix(in oklch, var(--bubble-own-end) 8%, transparent), transparent 76%)',
                }}
              />

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="relative max-w-lg w-full flex flex-col items-center gap-6"
              >
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -inset-4 rounded-[36px] bg-primary/22 blur-2xl animate-halo"
                  />
                  <div className="relative flex h-[74px] w-[74px] items-center justify-center rounded-[26px] bg-brand-gradient text-primary-foreground shadow-brand ring-1 ring-white/20">
                    <MessageCircle className="h-8 w-8 stroke-[2]" />
                    <span className="absolute -bottom-1.5 -end-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-card border border-border/70 shadow-xs">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-foreground text-balance">
                    {t('chat.noChatSelected')}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
                    {t('chat.chooseChatFromSidebar')}
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-2.5">
                  {onOpenUsers && (
                    <Button
                      size="sm"
                      onClick={onOpenUsers}
                      className="h-10 rounded-2xl px-4 text-[13px] font-semibold bg-brand-gradient text-primary-foreground border-0 shadow-brand hover:brightness-105 active:scale-95 transition-all"
                    >
                      <MessageSquarePlus className="h-4 w-4" />
                      Find people
                    </Button>
                  )}
                  {onOpenFriends && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onOpenFriends}
                      className="h-10 rounded-2xl px-4 text-[13px] font-semibold bg-card/85 backdrop-blur border-border/70 shadow-xs hover:bg-card hover:border-primary/25"
                    >
                      <Users className="h-4 w-4" />
                      {t('nav.friends')}
                    </Button>
                  )}
                </div>

                {recentQuickChats.length > 0 && onSelectConversation && (
                  <div className="w-full pt-6 mt-1 border-t border-border/60 space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        Recent conversations
                      </p>
                      <span className="rounded-full bg-surface-subtle border border-border/50 px-2 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground">
                        {recentQuickChats.length}
                      </span>
                    </div>
                    <div className="grid gap-2 text-start">
                      {recentQuickChats.map((c) => {
                        const isGroup = c.isGroup === true || !!c.groupName;
                        const title = isGroup
                          ? c.groupName || t('chat.group')
                          : c.otherUser?.displayName || c.otherUser?.username || 'Chat';
                        const pic = isGroup ? c.groupPhoto : c.otherUser?.profilePic;
                        const previewText = c.lastMessage?.content?.trim()
                          ? c.lastMessage.content.trim()
                          : c.lastMessage?.attachment
                          ? 'Attachment'
                          : t('chat.startConversation');
                        return (
                          <button
                            key={c._id}
                            type="button"
                            onClick={() => onSelectConversation(c)}
                            className="cursor-pointer group flex items-center gap-3 rounded-2xl border border-border/60 bg-card/80 backdrop-blur px-3.5 py-2.5 text-start shadow-xs transition-all duration-200 hover:border-primary/25 hover:bg-card hover:shadow-soft hover:-translate-y-px"
                          >
                            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                              <div className="h-10 w-10 rounded-full avatar-soft ring-1 ring-border/60 overflow-hidden flex items-center justify-center text-xs font-bold">
                                {pic ? (
                                  <img
                                    src={toAbsoluteUrl(pic)}
                                    alt={title}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  (title?.[0] || 'C').toUpperCase()
                                )}
                              </div>
                              {!isGroup && (
                                <span
                                  className={`absolute bottom-0 end-0 w-3 h-3 rounded-full z-20 ${
                                    c.otherUser?.isOnline ? 'status-online' : 'status-offline'
                                  }`}
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-foreground">{title}</p>
                              <p className="truncate text-[11.5px] text-muted-foreground mt-0.5">
                                {previewText}
                              </p>
                            </div>
                            <ChevronRight
                              className={`h-4 w-4 shrink-0 text-muted-foreground/60 transition-all duration-200 group-hover:text-primary ${
                                isRTL
                                  ? 'rotate-180 group-hover:-translate-x-0.5'
                                  : 'group-hover:translate-x-0.5'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <div className="h-7 w-7 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
              <p className="text-xs font-medium text-muted-foreground">{t('chat.loadingMessages')}</p>
            </div>
          ) : messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center h-full text-center px-6"
            >
              <div className="relative mb-4">
                <span aria-hidden="true" className="absolute -inset-2 rounded-[26px] bg-primary/15 blur-xl" />
                <div className="relative w-16 h-16 rounded-3xl bg-primary-soft text-primary-soft-foreground border border-primary/15 flex items-center justify-center shadow-xs">
                  <Hand className="h-7 w-7" />
                </div>
              </div>
              <h3 className="text-lg font-bold tracking-tight text-foreground mb-1.5">{t('chat.noMessagesYet')}</h3>
              <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">{t('chat.noMessagesStart')}</p>
            </motion.div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-1">
              {hasMoreMessages && (
                <div className="flex justify-center py-2.5" ref={messagesTopRef}>
                  <button
                    type="button"
                    onClick={loadOlderMessages}
                    disabled={loadingOlderMessages}
                    className="cursor-pointer inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground bg-card/90 backdrop-blur-sm border border-border/70 rounded-full shadow-xs transition-colors disabled:opacity-50"
                  >
                    {loadingOlderMessages ? (
                      <>
                        <span className="h-3 w-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                        <span>{t('chat.loadingMessages')}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                        <span>{t('chat.loadMore', 'Load older messages')}</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {messages.map((message, index) => {
                if (!message || !message.sender) return null;

                // Skip secondary batched images (index 0 renders the grid)
                const batchId = message.attachment?.batchId;
                const batchIndex = message.attachment?.batchIndex;
                if (batchId && batchIndex !== undefined && batchIndex > 0) return null;

                const dayKey = getDayKey(message.createdAt);
                const prevVisible = (() => {
                  let p = index - 1;
                  while (p >= 0) {
                    const pm = messages[p];
                    if (pm?.attachment?.batchId && pm.attachment.batchIndex > 0) {
                      p--;
                      continue;
                    }
                    break;
                  }
                  return messages[p];
                })();
                const showDateDivider = !prevVisible || getDayKey(prevVisible.createdAt) !== dayKey;

                const isSystemMessage = message.type === 'system';
                if (isSystemMessage) {
                  return (
                    <React.Fragment key={`sys-${message._id}-${index}`}>
                      {showDateDivider && (
                        <div className="flex justify-center py-3.5">
                          <span className="rounded-full bg-card/85 backdrop-blur-sm border border-border/60 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-muted-foreground shadow-xs">
                            {formatDateLabel(message.createdAt)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-center my-2">
                        <div className="px-3.5 py-1.5 rounded-full bg-surface-subtle/85 text-muted-foreground text-[11.5px] font-medium text-center max-w-[82%] border border-border/50">
                          {message.content}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                }

                const currentUserId = user?.id || user?._id;
                const senderId =
                  typeof message.sender === 'string'
                    ? message.sender
                    : message.sender?._id || message.sender?.id;
                const messageIsOwned =
                  currentUserId && senderId && senderId.toString() === currentUserId.toString();

                const isFileOnlyMessage =
                  message.attachment && (!message.content || !message.content.trim());
                const isImageOnlyMessage =
                  isFileOnlyMessage && message.attachment?.fileType === 'image';
                const isBatchImage =
                  isImageOnlyMessage &&
                  message.attachment?.batchId &&
                  message.attachment?.batchTotal > 1;
                const hasContent = message.content && message.content.trim();

                const messageId = message._id || message.id;
                const isDragging = draggingMessage === messageId;
                const dragProgress = Math.min(dragOffset / dragThreshold, 1);
                const isHighlighted = highlightedId === messageId;

                const senderUser = typeof message.sender === 'object' ? message.sender : null;
                const prevSenderId =
                  prevVisible && prevVisible.type !== 'system'
                    ? typeof prevVisible.sender === 'string'
                      ? prevVisible.sender
                      : prevVisible.sender?._id || prevVisible.sender?.id
                    : null;
                const isFirstInGroup =
                  showDateDivider || !prevSenderId || prevSenderId.toString() !== senderId?.toString();

                let nextIdx = index + 1;
                while (nextIdx < messages.length) {
                  const nm = messages[nextIdx];
                  if (nm?.attachment?.batchId && nm.attachment.batchIndex > 0) {
                    nextIdx++;
                    continue;
                  }
                  break;
                }
                const nextMessage = messages[nextIdx];
                const nextSenderId = nextMessage?.sender
                  ? typeof nextMessage.sender === 'string'
                    ? nextMessage.sender
                    : nextMessage.sender?._id || nextMessage.sender?.id
                  : null;
                const isLastInGroup =
                  !nextMessage ||
                  nextMessage.type === 'system' ||
                  getDayKey(nextMessage.createdAt) !== dayKey ||
                  nextSenderId?.toString() !== senderId?.toString();

                const currentOtherId = selectedUser?._id || selectedGroup?._id;
                const statusText = messageIsOwned
                  ? getMessageStatus(message, currentUserId, currentOtherId)
                  : '';
                const isFocused = focusedMessageId === messageId;
                const timeText = message.createdAt
                  ? new Date(message.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';

                // Resolve replyTo preview
                let replyToData = message.replyTo;
                if (
                  replyToData &&
                  (typeof replyToData === 'string' ||
                    (!replyToData.content && !replyToData.sender && (replyToData._id || replyToData.id)))
                ) {
                  const replyToId =
                    typeof replyToData === 'string' ? replyToData : replyToData._id || replyToData.id;
                  replyToData = messages.find(
                    (m) => (m._id || m.id)?.toString() === replyToId?.toString()
                  );
                }
                const hasValidReply =
                  replyToData &&
                  typeof replyToData === 'object' &&
                  (replyToData.content || replyToData.attachment);

                return (
                  <React.Fragment key={`msg-${messageId}-${index}`}>
                    {showDateDivider && (
                      <div className="flex justify-center py-3.5">
                        <span className="rounded-full bg-card/85 backdrop-blur-sm border border-border/60 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-muted-foreground shadow-xs">
                          {formatDateLabel(message.createdAt)}
                        </span>
                      </div>
                    )}

                    <motion.div
                      data-message-id={messageId}
                      initial={message.animate ? { opacity: 0, y: 10, scale: 0.98 } : false}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={`group flex items-start gap-2.5 ${
                        messageIsOwned ? 'justify-end' : 'justify-start'
                      } ${isLastInGroup ? 'pb-2.5' : 'pb-0.5'} ${
                        isFirstInGroup && !showDateDivider ? 'pt-1.5' : ''
                      }`}
                    >
                      {/* Incoming avatar column */}
                      {!messageIsOwned && (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 self-start">
                          {isLastInGroup && senderUser && (
                            <div className="relative w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center overflow-visible">
                              {senderUser.avatarDecoration && (
                                <AvatarDecoration decorationId={senderUser.avatarDecoration} />
                              )}
                              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full avatar-soft border border-border/60 overflow-hidden flex items-center justify-center text-sm font-bold shadow-xs">
                                {senderUser.profilePic ? (
                                  <img
                                    src={toAbsoluteUrl(senderUser.profilePic)}
                                    alt={senderUser.username || 'User'}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                ) : (
                                  (
                                    senderUser.displayName?.charAt(0) ||
                                    senderUser.username?.charAt(0) ||
                                    'U'
                                  ).toUpperCase()
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div
                        className={`flex flex-col min-w-0 max-w-[82%] sm:max-w-[70%] ${
                          messageIsOwned ? 'items-end' : 'items-start'
                        }`}
                      >
                        {/* Sender name in group chats */}
                        {isGroup && !messageIsOwned && isFirstInGroup && senderUser && (
                          <span className="text-[11px] font-semibold text-primary-soft-foreground px-1 mb-0.5">
                            {senderUser.displayName || senderUser.username}
                          </span>
                        )}

                        <div
                          className={`flex items-center gap-1.5 min-w-0 max-w-full ${
                            messageIsOwned ? 'flex-row' : 'flex-row-reverse'
                          }`}
                        >
                          {/* Floating hover action pill */}
                          <div className="opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 focus-within:opacity-100 focus-within:translate-y-0 transition-all duration-150 hidden sm:flex items-center gap-0.5 rounded-full bg-card/95 backdrop-blur-sm border border-border/70 px-1 py-1 shadow-soft shrink-0 mb-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingTo(message);
                                textareaRef.current?.focus();
                              }}
                              className="cursor-pointer p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                              title={t('chat.reply')}
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>

                            {!message.attachment && hasContent && (
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(message.content, messageId)}
                                className="cursor-pointer p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                                title={t('chat.copy')}
                              >
                                {copiedMessageId === messageId ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <CopyIcon className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}

                            {messageIsOwned && !message.attachment && hasContent && !message.isDeleted && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMessageId(message._id);
                                  setEditingContent(message.content || '');
                                  if (message.version) {
                                    messageVersionsRef.current.set(message._id, message.version);
                                  }
                                }}
                                className="cursor-pointer p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                                title={t('chat.edit')}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}

                            {messageIsOwned && (
                              <button
                                type="button"
                                onClick={() => confirmDelete(message._id)}
                                className="cursor-pointer p-1.5 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                title={t('chat.delete')}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Bubble */}
                          <div
                            className={`relative cursor-pointer min-w-0 max-w-full ${
                              isBatchImage
                                ? 'min-w-[140px] sm:min-w-[200px]'
                                : isFileOnlyMessage
                                ? 'max-w-full sm:max-w-[340px]'
                                : ''
                            } ${
                              isImageOnlyMessage
                                ? 'bg-transparent p-0'
                                : `rounded-[20px] ${
                                    messageIsOwned
                                      ? `message-own ${!isFirstInGroup ? 'rounded-se-[8px]' : ''} ${
                                          !isLastInGroup ? 'rounded-ee-[8px]' : 'rounded-ee-[6px]'
                                        }`
                                      : `message-other ${!isFirstInGroup ? 'rounded-ss-[8px]' : ''} ${
                                          !isLastInGroup ? 'rounded-es-[8px]' : 'rounded-es-[6px]'
                                        }`
                                  } ${isFileOnlyMessage ? 'p-1.5' : 'px-3.5 py-2.5'}`
                            } ${isDragging ? 'select-none' : 'transition-all duration-150'} ${
                              isHighlighted ? 'animate-reply-highlight' : ''
                            } ${statusText === 'error' ? 'ring-2 ring-destructive/50' : ''}`}
                            style={
                              isDragging
                                ? {
                                    transform: `translate3d(${
                                      isRTL
                                        ? messageIsOwned
                                          ? dragOffset
                                          : -dragOffset
                                        : messageIsOwned
                                        ? -dragOffset
                                        : dragOffset
                                    }px, 0, 0)`,
                                  }
                                : undefined
                            }
                            onTouchStart={(e) => handleDragStart(e, message, messageIsOwned)}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (
                                e.target.closest('[data-image-stack], .stack-container, .card-rotate, .card')
                              ) {
                                return;
                              }
                              setFocusedMessageId(isFocused ? null : messageId);
                            }}
                          >
                            {/* Swipe-to-reply icon */}
                            {isDragging && dragOffset > 8 && (
                              <div
                                className={`absolute top-1/2 ${
                                  isRTL
                                    ? messageIsOwned
                                      ? 'left-full ml-2'
                                      : 'right-full mr-2'
                                    : messageIsOwned
                                    ? 'right-full mr-2'
                                    : 'left-full ml-2'
                                } pointer-events-none`}
                                style={{
                                  opacity: Math.min(dragProgress * 1.4, 1),
                                  transform: `translateY(-50%) scale(${0.65 + dragProgress * 0.35})`,
                                }}
                              >
                                <div className="rounded-full p-2 bg-card border border-border text-primary shadow-md">
                                  <Reply className="h-3.5 w-3.5" />
                                </div>
                              </div>
                            )}

                            {/* Clickable Reply quote inside bubble (fixed contrast!) */}
                            {hasValidReply && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpToMessage(replyToData._id || replyToData.id);
                                }}
                                className={`cursor-pointer w-full text-start mb-2 rounded-xl px-3 py-2 border-s-[3px] transition-colors ${
                                  messageIsOwned
                                    ? 'bg-white/15 border-white/70 text-white hover:bg-white/20'
                                    : 'bg-surface-subtle/90 border-primary/60 text-foreground hover:bg-surface-subtle'
                                }`}
                              >
                                <div className="text-[11px] font-semibold opacity-90 truncate">
                                  {(() => {
                                    const rs =
                                      typeof replyToData.sender === 'string'
                                        ? null
                                        : replyToData.sender;
                                    const rId =
                                      rs?._id ||
                                      rs?.id ||
                                      (typeof replyToData.sender === 'string'
                                        ? replyToData.sender
                                        : null);
                                    if (rId && currentUserId && rId.toString() === currentUserId.toString()) {
                                      return 'You';
                                    }
                                    return rs?.displayName || rs?.username || 'Message';
                                  })()}
                                </div>
                                <div
                                  dir={replyToData.content ? getTextDirection(replyToData.content) : 'ltr'}
                                  className="text-[11px] opacity-80 truncate max-w-full"
                                >
                                  {replyToData.attachment
                                    ? `Attachment · ${replyToData.attachment.fileType || 'file'}`
                                    : replyToData.content}
                                </div>
                              </button>
                            )}

                            {/* Content or inline edit mode */}
                            {!isFileOnlyMessage &&
                              (editingMessageId === message._id && !message.attachment ? (
                                <div
                                  className="space-y-2 min-w-[220px]"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <textarea
                                    value={editingContent}
                                    dir={getTextDirection(editingContent)}
                                    onChange={(e) => setEditingContent(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        if (!editingContent.trim()) return;
                                        saveEditMessage(message._id, editingContent.trim());
                                        setEditingMessageId(null);
                                        setEditingContent('');
                                      } else if (e.key === 'Escape') {
                                        setEditingMessageId(null);
                                        setEditingContent('');
                                      }
                                    }}
                                    autoFocus
                                    className="text-sm w-full resize-none bg-white/15 rounded-xl p-2 outline-none placeholder:text-white/60"
                                    rows={2}
                                  />
                                  <div className="flex justify-end gap-1.5">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 rounded-lg text-xs hover:bg-white/15 text-current"
                                      onClick={() => {
                                        setEditingMessageId(null);
                                        setEditingContent('');
                                      }}
                                    >
                                      {t('common.cancel')}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="h-7 rounded-lg text-xs bg-white text-foreground hover:bg-white/90"
                                      onClick={() => {
                                        if (!editingContent.trim()) return;
                                        saveEditMessage(message._id, editingContent.trim());
                                        setEditingMessageId(null);
                                        setEditingContent('');
                                      }}
                                    >
                                      {t('common.save')}
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                hasContent && (
                                  <p
                                    dir={getTextDirection(message.content)}
                                    className="text-[14.5px] leading-relaxed message-content break-words [overflow-wrap:anywhere]"
                                  >
                                    {renderTextWithLinks(message.content, messageIsOwned)}
                                  </p>
                                )
                              ))}

                            {/* Attachment */}
                            {message.attachment && (
                              <div className={hasContent ? 'mt-2' : ''}>
                                <MessageAttachment
                                  attachment={message.attachment}
                                  isOwn={messageIsOwned}
                                  message={message}
                                  allMessages={messages}
                                  onMessageDelete={deleteMessage}
                                  onPreviewChange={setIsImagePreviewOpen}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Metadata row: shown on focus, on error, or last message in group */}
                        {(isLastInGroup || isFocused || statusText === 'error') && (
                          <div
                            className={`mt-1.5 flex items-center gap-1.5 px-1.5 text-[10.5px] font-medium text-muted-foreground ${
                              messageIsOwned ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {isFocused && <span>{timeText}</span>}
                            {!isFocused && isLastInGroup && !messageIsOwned && (
                              <span className="opacity-80">{timeText}</span>
                            )}
                            {message.edited && (
                              <span className="italic opacity-80">{t('chat.edited')}</span>
                            )}
                            {messageIsOwned && <StatusIcon status={statusText} />}
                            {messageIsOwned && isLastInGroup && !isFocused && statusText === 'seen' && (
                              <span className="text-primary font-medium">{t('chat.seen')}</span>
                            )}
                            {statusText === 'error' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const tempId = message._id || message.id;
                                  const messageContent = message.content || '';
                                  const messageReplyTo =
                                    message.replyTo?._id || message.replyTo?.id || message.replyTo;
                                  if (socket && isConnected) {
                                    setMessages((prev) =>
                                      prev.map((m) =>
                                        (m._id || m.id) === tempId
                                          ? { ...m, status: 'sending', error: undefined }
                                          : m
                                      )
                                    );
                                    socket.emit(
                                      'send_message',
                                      {
                                        conversationId: conversation?._id,
                                        content: messageContent,
                                        replyTo: messageReplyTo,
                                      },
                                      (ack) => {
                                        if (ack && !ack.error) {
                                          const serverId = ack.message?._id || ack.messageId;
                                          if (serverId) {
                                            const tempData =
                                              temporaryMessagesRef.current.get(tempId) || {};
                                            temporaryMessagesRef.current.set(tempId, {
                                              ...tempData,
                                              serverMessageId: serverId,
                                              acked: true,
                                            });
                                          }
                                          setMessages((prev) =>
                                            prev.map((m) =>
                                              (m._id || m.id) === tempId && m.isTemporary
                                                ? { ...m, status: 'sent' }
                                                : m
                                            )
                                          );
                                        } else {
                                          setMessages((prev) =>
                                            prev.map((m) =>
                                              (m._id || m.id) === tempId
                                                ? { ...m, status: 'error', error: ack?.error }
                                                : m
                                            )
                                          );
                                        }
                                      }
                                    );
                                  } else {
                                    toast('Offline — reconnect to retry', { variant: 'error' });
                                  }
                                }}
                                className="cursor-pointer inline-flex items-center gap-1 text-destructive font-medium hover:underline"
                              >
                                <RotateCw className="w-3 h-3" />
                                {t('chat.retry')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </React.Fragment>
                );
              })}

              {/* Sleek inline typing bubble */}
              <AnimatePresence>
                {activeTypingUsers.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="flex justify-start items-center gap-2 pt-1 pb-2"
                  >
                    <div className="w-8 shrink-0" />
                    <div className="rounded-[20px] rounded-es-[6px] message-other px-4 py-3 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground typing-animate-dot" />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-muted-foreground typing-animate-dot"
                        style={{ animationDelay: '0.18s' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-muted-foreground typing-animate-dot"
                        style={{ animationDelay: '0.36s' }}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Floating scroll-to-bottom pill */}
        <AnimatePresence>
          {hasNewMessageIndicator && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10"
            >
              <Button
                size="sm"
                onClick={() => scrollToBottom('smooth')}
                className="rounded-full bg-brand-gradient text-primary-foreground border-0 shadow-brand gap-1.5 px-4 h-9 text-xs font-semibold hover:brightness-105"
              >
                New message
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Composer */}
      {conversation &&
        (!isGroup && isCurrentUserBlockingSelected() ? (
          <div className="shrink-0 px-4 py-4 border-t border-border/60 glass-surface text-center text-sm text-muted-foreground safe-area-bottom">
            {blockedUsers?.some((id) => id === selectedUser?._id)
              ? t('chat.messageBlocked')
              : t('chat.blockedByUser')}
          </div>
        ) : !isGroup && isFriendWithSelected === false ? (
          <div className="shrink-0 px-4 py-3.5 border-t border-border/60 glass-surface flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground safe-area-bottom">
            <span>{t('chat.mustBeFriends')}</span>
            {selectedUser && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleViewUserProfile(selectedUser)}
                className="rounded-xl h-9 text-xs bg-card border-border/70 shadow-xs"
              >
                {t('users.addFriend')}
              </Button>
            )}
          </div>
        ) : (
          <div className="shrink-0 px-3 sm:px-6 pt-1.5 pb-3 sm:pb-4 safe-area-bottom">
            <form
              onSubmit={handleSubmit}
              className="max-w-3xl mx-auto rounded-[26px] border border-border/70 bg-card shadow-card p-1.5 sm:p-2 transition-all duration-200 focus-within:ring-4 focus-within:ring-primary/12 focus-within:border-primary/35"
            >
              {/* Animated reply bar */}
              <AnimatePresence>
                {replyingTo && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mx-1 mt-1 mb-2 px-3 py-2.5 rounded-2xl bg-primary-soft/75 border-s-[3px] border-primary flex items-center justify-between gap-2 shadow-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary-soft-foreground">
                          <Reply className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {t('chat.replyingTo')}{' '}
                            {(() => {
                              const rs =
                                typeof replyingTo.sender === 'string' ? null : replyingTo.sender;
                              const rId = rs?._id || rs?.id;
                              const cId = user?.id || user?._id;
                              if (rId && cId && rId.toString() === cId.toString()) {
                                return t('chat.you').toLowerCase();
                              }
                              return rs?.displayName || rs?.username || t('chat.unknownUser');
                            })()}
                          </span>
                        </div>
                        <p
                          dir={replyingTo.content ? getTextDirection(replyingTo.content) : 'ltr'}
                          className="text-xs text-muted-foreground truncate mt-0.5"
                        >
                          {replyingTo.attachment
                            ? `Attachment · ${replyingTo.attachment.fileType || 'file'}`
                            : replyingTo.content}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(null)}
                        className="cursor-pointer rounded-lg p-1 text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
                        aria-label="Cancel reply"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Voice recording / preview states take full composer bar */}
              {isRecording ? (
                <div className="flex items-center gap-3 px-2 py-1.5">
                  <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-destructive/45 animate-ping" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" />
                  </span>
                  <span className="text-xs font-bold text-destructive tabular-nums shrink-0 min-w-[42px]">
                    {recordElapsed}
                  </span>
                  <div className="flex-1 h-2 bg-destructive/12 rounded-full overflow-hidden" dir="ltr">
                    <div
                      className="h-full bg-gradient-to-r from-destructive to-rose-400 rounded-full transition-all duration-100"
                      style={{ width: `${Math.min(recordProgress, 100)}%` }}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={cancelRecording}
                    title={t('common.cancel')}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    className="h-10 w-10 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm active:scale-95 transition-all"
                    onClick={stopRecording}
                    title={t('voice.stop')}
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </Button>
                </div>
              ) : isFinalizing ? (
                <div className="flex items-center gap-3 px-2 py-1.5" role="status" aria-live="polite">
                  <span className="h-10 w-10 rounded-full shrink-0 bg-primary-soft text-primary-soft-foreground flex items-center justify-center">
                    <span className="h-4 w-4 rounded-full border-2 border-current/25 border-t-current animate-spin" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full w-1/2 bg-brand-gradient rounded-full animate-pulse" />
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground font-medium">
                      {t('voice.preparing')}
                    </div>
                  </div>
                  <span className="w-10 shrink-0" aria-hidden="true" />
                </div>
              ) : previewUrl ? (
                <div className="px-2 py-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full shrink-0 bg-primary-soft text-primary-soft-foreground border-0 hover:bg-primary/15"
                      onClick={togglePreviewPlay}
                      disabled={isSendingPreview}
                      aria-label={previewIsPlaying ? t('voice.pause') : t('voice.play')}
                    >
                      {previewIsPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </Button>
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label={t('voice.preview')}
                      aria-valuemin={0}
                      aria-valuemax={Math.max(1, Math.round(previewDuration))}
                      aria-valuenow={Math.min(Math.round(previewCurrentTime), Math.max(1, Math.round(previewDuration)))}
                      aria-valuetext={`${formatElapsed(previewCurrentTime * 1000)} / ${formatElapsed(previewDuration * 1000)}`}
                      onKeyDown={(e) => {
                        const audio = previewAudioRef.current;
                        if (!audio || !(previewDuration > 0)) return;
                        let next = null;
                        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(previewDuration, (audio.currentTime || 0) + 1);
                        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(0, (audio.currentTime || 0) - 1);
                        else if (e.key === 'Home') next = 0;
                        else if (e.key === 'End') next = Math.max(0, previewDuration - 0.02);
                        if (next === null) return;
                        e.preventDefault();
                        audio.currentTime = next;
                      }}
                      className="flex-1 cursor-pointer min-w-[96px] rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      onClick={seekPreview}
                      dir="ltr"
                    >
                      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-gradient rounded-full transition-all duration-100"
                          style={{ width: `${previewProgress}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-muted-foreground mt-1 tabular-nums font-medium">
                        <span>{formatElapsed(previewCurrentTime * 1000)}</span>
                        <span>{formatElapsed(previewDuration * 1000)}</span>
                      </div>
                    </div>
                    <div className="ms-auto flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={discardPreview}
                        disabled={isSendingPreview}
                        className="h-9 rounded-xl px-2.5 sm:px-3 text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        {t('voice.discard')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={sendPreview}
                        disabled={isSendingPreview}
                        className="h-9 rounded-xl text-xs font-semibold px-3.5 sm:px-4 bg-brand-gradient text-primary-foreground border-0 shadow-brand hover:brightness-105 active:scale-95 transition-all disabled:opacity-70"
                      >
                        {isSendingPreview ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        {isSendingPreview ? t('voice.sending') : t('chat.send')}
                      </Button>
                    </div>
                    <audio ref={previewAudioRef} src={previewUrl} preload="metadata" />
                  </div>
                  {previewError && (
                    <p role="alert" className="px-1.5 mt-1 text-[11px] font-medium text-destructive">
                      {t(`voice.errors.${previewError}`)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-end gap-1.5">
                  <FileUpload
                    conversationId={conversation?._id}
                    onFileSent={(message) => {
                      setMessages((prev) => {
                        const messageId = message._id || message.id;
                        if (!messageId) return [...prev, { ...message, animate: true }];
                        const exists = prev.some((m) => (m._id || m.id)?.toString() === messageId.toString());
                        if (exists) return prev;
                        return [...prev, { ...message, animate: true }];
                      });
                      updateConversationsList(conversation._id, message);
                      scrollToBottom('smooth');
                    }}
                  />

                  <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-full text-muted-foreground hover:text-primary-soft-foreground hover:bg-primary-soft shrink-0 transition-colors"
                        aria-label="Emoji picker"
                      >
                        <Smile className="h-5 w-5" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="start" className="w-64 p-2.5 rounded-2xl border-border/80 shadow-card">
                      <div className="grid grid-cols-8 gap-1">
                        {QUICK_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => insertEmoji(emoji)}
                            className="cursor-pointer h-7 w-7 flex items-center justify-center rounded-lg hover:bg-accent text-base transition-transform hover:scale-110"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>

                  <textarea
                    ref={textareaRef}
                    value={newMessage}
                    dir={inputDirection}
                    onChange={(e) => {
                      const text = e.target.value;
                      setNewMessage(text);
                      setInputDirection(getTextDirection(text));
                      if (text.trim()) handleTypingStart();
                      else handleTypingStop();

                      if (textareaRef.current) {
                        const ta = textareaRef.current;
                        ta.style.height = 'auto';
                        const maxH = 144;
                        ta.style.height = `${Math.min(ta.scrollHeight, maxH)}px`;
                        ta.style.overflowY = ta.scrollHeight > maxH ? 'auto' : 'hidden';
                      }
                    }}
                    onBlur={handleTypingStop}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmit(e);
                      }
                    }}
                    placeholder={t('chat.typeMessage')}
                    rows={1}
                    className={`flex-1 min-h-[40px] max-h-36 bg-transparent px-2 py-2.5 text-sm sm:text-[15px] leading-snug text-foreground placeholder:text-muted-foreground/75 max-[379px]:placeholder:text-[13px] outline-none resize-none emoji-support ${
                      isRTL ? 'text-right' : 'text-left'
                    }`}
                  />

                  <AnimatePresence mode="wait" initial={false}>
                    {canSend ? (
                      <motion.div
                        key="send-btn"
                        initial={{ scale: 0.7, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.7, opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="shrink-0"
                      >
                        <Button
                          type="submit"
                          size="icon"
                          className="h-10 w-10 rounded-full bg-brand-gradient text-primary-foreground border-0 shadow-brand hover:brightness-105 active:scale-95 transition-all"
                          aria-label={t('chat.send')}
                        >
                          <Send className="h-4 w-4 rtl:rotate-180" />
                        </Button>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="mic-btn"
                        initial={{ scale: 0.7, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.7, opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="shrink-0"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={startRecording}
                          className="h-10 w-10 rounded-full text-muted-foreground hover:text-primary-soft-foreground hover:bg-primary-soft transition-colors"
                          title={t('voice.record')}
                        >
                          <Mic className="h-[19px] w-[19px]" />
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Microphone / recording problems show inline instead of failing silently */}
              {!isRecording && !previewUrl && recordError && (
                <p role="alert" className="px-3 pt-1.5 text-[11px] font-medium text-destructive">
                  {t(`voice.errors.${recordError}`)}
                </p>
              )}
            </form>
          </div>
        ))}
    </div>
  );
};
