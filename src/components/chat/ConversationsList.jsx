import React, { useState, useEffect, memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import CreateGroupModal from './CreateGroupModal';
import { useSocket } from '@/context/SocketContext';
import { toAbsoluteUrl, preloadDecorations } from '@/services/api';
import AvatarDecoration from './AvatarDecoration';
import {
  Archive,
  ChevronRight,
  ChevronLeft,
  Search,
  X,
  Plus,
  Users,
  MessageSquarePlus,
  Image as ImageIcon,
  Mic,
  Video,
  Paperclip,
  BellOff,
  MessageCircle,
} from 'lucide-react';

const ConversationAvatar = ({ conversation, isGroup, noteText, getProfilePicUrl }) => {
  const hasDecoration = !isGroup && conversation.otherUser?.avatarDecoration;

  return (
    <div className="relative flex-shrink-0 w-12 h-12 flex items-center justify-center overflow-visible">
      {hasDecoration && (
        <AvatarDecoration decorationId={conversation.otherUser.avatarDecoration} />
      )}
      <div
        className={`relative w-12 h-12 rounded-full overflow-hidden avatar-soft flex items-center justify-center transition-all duration-200 ${
          noteText
            ? 'ring-2 ring-primary/55 ring-offset-2 ring-offset-card'
            : 'ring-1 ring-border/70'
        }`}
      >
        {(() => {
          if (isGroup) {
            if (conversation.groupPhoto) {
              return (
                <img
                  src={toAbsoluteUrl(conversation.groupPhoto)}
                  alt={conversation.groupName || 'Group'}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              );
            }
            const initial = (conversation.groupName?.charAt(0) || 'G').toUpperCase();
            return <span className="text-[15px] font-bold">{initial}</span>;
          }
          const pic = getProfilePicUrl(conversation.otherUser);
          if (pic) {
            return (
              <img
                src={pic}
                alt={conversation.otherUser?.username || 'User'}
                className="w-full h-full object-cover"
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            );
          }
          const initial = (
            conversation.otherUser?.displayName?.charAt(0) ||
            conversation.otherUser?.username?.charAt(0) ||
            'U'
          ).toUpperCase();
          return <span className="text-[15px] font-bold">{initial}</span>;
        })()}
      </div>

      {!isGroup && (
        <span
          className={`absolute bottom-0 end-0 w-3.5 h-3.5 rounded-full z-20 transition-colors ${
            conversation.otherUser?.isOnline ? 'status-online' : 'status-offline'
          }`}
        />
      )}
    </div>
  );
};

const ConversationsList = memo(
  ({
    onSelectConversation,
    currentUser,
    activeConversation,
    conversations,
    onOpenArchived,
    showArchived,
    onBackToChats,
    hasArchived,
    typingUsers = [],
    unreadCounts = {},
    mutedIds = [],
    onNewChat,
    loading = false,
  }) => {
    const { t, i18n } = useTranslation();
    const isRTL = i18n.language === 'ar';
    const [searchTerm, setSearchTerm] = useState('');
    const [openCreate, setOpenCreate] = useState(false);
    const [filterTab, setFilterTab] = useState('all'); // 'all' | 'direct' | 'group'
    const { group } = useSocket();

    useEffect(() => {
      if (group) {
        onSelectConversation(group);
      }
    }, [group, onSelectConversation]);

    // Warm the Cloudinary cache for avatar decorations in the list.
    useEffect(() => {
      preloadDecorations(
        (conversations || []).map((c) => c?.otherUser?.avatarDecoration).filter(Boolean)
      );
    }, [conversations]);

    const safeConversations = useMemo(() => conversations || [], [conversations]);

    const counts = useMemo(() => {
      let direct = 0;
      let groups = 0;
      safeConversations.forEach((c) => {
        if (!c) return;
        const isGroup = c.isGroup === true || !!c.groupName;
        if (isGroup) groups++;
        else direct++;
      });
      return { all: safeConversations.length, direct, groups };
    }, [safeConversations]);

    const filteredConversations = useMemo(() => {
      const q = searchTerm.trim().toLowerCase();
      return safeConversations.filter((conv) => {
        if (!conv) return false;
        const isGroup = conv.isGroup === true || !!conv.groupName;
        if (filterTab === 'direct' && isGroup) return false;
        if (filterTab === 'group' && !isGroup) return false;
        if (!q) return true;
        const title = isGroup
          ? conv.groupName || ''
          : conv.otherUser?.displayName || conv.otherUser?.username || '';
        const username = isGroup ? '' : conv.otherUser?.username || '';
        const email = isGroup ? '' : conv.otherUser?.email || '';
        return (
          title.toLowerCase().includes(q) ||
          username.toLowerCase().includes(q) ||
          email.toLowerCase().includes(q)
        );
      });
    }, [safeConversations, searchTerm, filterTab]);

    const formatTime = (date) => {
      if (!date) return '';
      try {
        const now = new Date();
        const messageDate = new Date(date);
        const diffInHours = (now - messageDate) / (1000 * 60 * 60);
        if (diffInHours < 1) {
          const diffInMinutes = Math.floor(diffInHours * 60);
          if (diffInMinutes < 1) return 'now';
          return `${diffInMinutes}m`;
        }
        if (diffInHours < 24) return `${Math.floor(diffInHours)}h`;
        if (diffInHours < 168) return `${Math.floor(diffInHours / 24)}d`;
        return messageDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
      } catch {
        return '';
      }
    };

    const getProfilePicUrl = (user) => toAbsoluteUrl(user?.profilePic || '');

    const getActiveNoteText = (note) => {
      if (!note || !note.text) return '';
      if (!note.expiresAt) return note.text;
      try {
        return new Date(note.expiresAt) <= new Date() ? '' : note.text;
      } catch {
        return note.text;
      }
    };

    const renderPreview = (conversation) => {
      const typingInConv = typingUsers.find(
        (u) => u.conversationId && u.conversationId.toString() === conversation._id?.toString()
      );
      if (typingInConv) {
        return (
          <span className="inline-flex items-center gap-1.5 text-primary font-medium">
            <span>{t('chat.typing')}</span>
            <span className="inline-flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-primary typing-animate-dot" />
              <span className="w-1 h-1 rounded-full bg-primary typing-animate-dot" style={{ animationDelay: '0.18s' }} />
              <span className="w-1 h-1 rounded-full bg-primary typing-animate-dot" style={{ animationDelay: '0.36s' }} />
            </span>
          </span>
        );
      }

      const message = conversation.lastMessage;
      if (!message) {
        return <span className="italic opacity-80">{t('chat.startConversation')}</span>;
      }

      const currentUserId = currentUser?.id || currentUser?._id;
      const senderId =
        typeof message.sender === 'string'
          ? message.sender
          : message.sender?._id || message.sender?.id;
      const isOwn = currentUserId && senderId && senderId.toString() === currentUserId.toString();
      const prefix = isOwn ? `${t('chat.you')}: ` : '';

      if (message.attachment && (!message.content || !message.content.trim())) {
        const type = message.attachment.fileType;
        if (type === 'image') {
          return (
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{prefix}Photo</span>
            </span>
          );
        }
        if (type === 'audio') {
          return (
            <span className="inline-flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5 shrink-0" />
              <span>{prefix}Voice message</span>
            </span>
          );
        }
        if (type === 'video') {
          return (
            <span className="inline-flex items-center gap-1.5">
              <Video className="h-3.5 w-3.5 shrink-0" />
              <span>{prefix}Video</span>
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5 shrink-0" />
            <span>{prefix}{message.attachment.fileName || 'File'}</span>
          </span>
        );
      }

      if (message.content && message.content.trim()) {
        return `${prefix}${message.content}`;
      }
      return t('chat.noMessagesYet');
    };

    const tabs = [
      { id: 'all', label: 'All', count: counts.all },
      { id: 'direct', label: 'Direct', count: counts.direct },
      { id: 'group', label: 'Groups', count: counts.groups },
    ];

    const renderList = () => {
      if (loading) {
        return (
          <div className="space-y-1 p-2.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-2xl animate-pulse">
                <div className="w-12 h-12 rounded-full bg-muted shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-28 rounded-full bg-muted" />
                  <div className="h-3 w-44 rounded-full bg-muted/70" />
                </div>
              </div>
            ))}
          </div>
        );
      }

      if (filteredConversations.length === 0) {
        return (
          <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
            <div className="relative mb-4">
              <span className="absolute -inset-2 rounded-[26px] bg-primary/15 blur-lg" aria-hidden="true" />
              <div className="relative w-14 h-14 rounded-2xl bg-primary-soft text-primary-soft-foreground border border-primary/15 flex items-center justify-center shadow-xs">
                {showArchived ? (
                  <Archive className="h-6 w-6" />
                ) : (
                  <MessageCircle className="h-6 w-6" />
                )}
              </div>
            </div>
            <h3 className="font-bold text-foreground text-sm mb-1.5">
              {searchTerm
                ? t('chat.noConversationsFound')
                : showArchived
                ? t('chat.noArchivedChats')
                : t('chat.noMessagesYet')}
            </h3>
            <p className="text-xs text-muted-foreground max-w-[230px] leading-relaxed mb-5">
              {searchTerm
                ? t('chat.tryDifferentName')
                : showArchived
                ? t('chat.archivedWillAppear')
                : t('chat.startByMessaging')}
            </p>
            {!showArchived && !searchTerm && (
              <div className="flex flex-wrap justify-center gap-2">
                {onNewChat && (
                  <Button
                    size="sm"
                    onClick={onNewChat}
                    className="rounded-xl text-xs bg-brand-gradient text-primary-foreground border-0 shadow-brand hover:brightness-105"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    New chat
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setOpenCreate(true)}
                  className="rounded-xl text-xs bg-card"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('chat.createGroup')}
                </Button>
              </div>
            )}
          </div>
        );
      }

      return (
        <div className="space-y-0.5 p-2.5 w-full min-w-0">
          {filteredConversations.map((conversation) => {
            const isActive = activeConversation?._id === conversation._id;
            const isGroup = conversation?.isGroup === true || !!conversation?.groupName;
            const unread = unreadCounts[conversation._id] || 0;
            const isMuted = mutedIds.includes(conversation._id);
            const noteText = !isGroup ? getActiveNoteText(conversation.otherUser?.note) : '';
            const title = isGroup
              ? conversation.groupName || t('chat.group')
              : conversation.otherUser?.displayName ||
                conversation.otherUser?.username ||
                t('chat.unknownUser');

            return (
              <button
                key={conversation._id}
                type="button"
                onClick={() => onSelectConversation(conversation)}
                aria-current={isActive ? 'true' : undefined}
                className={`group relative w-full min-w-0 overflow-hidden flex items-center gap-3 rounded-2xl px-3 py-3 text-start transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-primary-soft/75 ring-1 ring-primary/15 shadow-xs'
                    : 'hover:bg-accent/60 active:scale-[0.995]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="conv-active-bar"
                    transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                    className="absolute start-0 top-1/2 -translate-y-1/2 h-7 w-[3px] rounded-e-full bg-brand-gradient"
                  />
                )}

                <ConversationAvatar
                  conversation={conversation}
                  isGroup={isGroup}
                  noteText={noteText}
                  getProfilePicUrl={getProfilePicUrl}
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-sm truncate ${
                          unread > 0 || isActive
                            ? 'font-bold text-foreground'
                            : 'font-semibold text-foreground/90'
                        }`}
                      >
                        {title}
                      </span>
                      {isGroup && (
                        <span className="shrink-0 inline-flex h-[18px] w-[18px] items-center justify-center rounded-md bg-surface-subtle text-muted-foreground border border-border/50">
                          <Users className="h-2.5 w-2.5" />
                        </span>
                      )}
                      {isMuted && (
                        <BellOff className="h-3 w-3 shrink-0 text-muted-foreground/70" />
                      )}
                    </div>

                    {conversation.lastMessage && (
                      <span
                        className={`text-[11px] whitespace-nowrap shrink-0 tabular-nums ${
                          unread > 0
                            ? 'text-primary font-bold'
                            : 'text-muted-foreground font-medium'
                        }`}
                      >
                        {formatTime(conversation.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-[12.5px] truncate leading-snug ${
                        unread > 0
                          ? 'text-foreground font-medium'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {renderPreview(conversation)}
                    </p>
                    {unread > 0 && (
                      <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-brand-gradient text-primary-foreground text-[10.5px] font-bold flex items-center justify-center shadow-sm">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </div>

                  {noteText && (
                    <span className="mt-1.5 block w-fit max-w-full truncate rounded-full bg-primary-soft/80 px-2 py-0.5 text-[10.5px] font-medium text-primary-soft-foreground">
                      {noteText}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      );
    };

    return (
      <div className="w-full flex flex-col h-full min-h-0 bg-transparent">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 space-y-3.5 border-b border-border/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[22px] font-extrabold tracking-tight text-foreground leading-none truncate">
                {showArchived ? t('chat.archivedChats') : t('chat.chats')}
              </h2>
              {!showArchived && counts.all > 0 && (
                <span className="shrink-0 rounded-full bg-surface-subtle border border-border/60 px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
                  {counts.all}
                </span>
              )}
            </div>

            <TooltipProvider delayDuration={250}>
              <div className="flex items-center gap-1.5 shrink-0">
                {!showArchived && onNewChat && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        onClick={onNewChat}
                        className="h-9 w-9 rounded-xl bg-brand-gradient text-primary-foreground border-0 shadow-brand hover:brightness-105 active:scale-95 transition-all"
                        aria-label="New conversation"
                      >
                        <MessageSquarePlus className="h-[18px] w-[18px]" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">New chat</TooltipContent>
                  </Tooltip>
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setOpenCreate(true)}
                      className="h-9 w-9 rounded-xl bg-surface-subtle border border-border/60 text-muted-foreground hover:text-primary-soft-foreground hover:bg-primary-soft hover:border-primary/20"
                      aria-label={t('chat.createGroup')}
                    >
                      <Plus className="h-[18px] w-[18px]" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{t('chat.createGroup')}</TooltipContent>
                </Tooltip>
              </div>
            </TooltipProvider>
          </div>

          {/* Search bar */}
          <div className="relative group">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
            <Input
              placeholder={t('chat.searchConversations')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 rounded-xl border border-transparent bg-surface-subtle/85 ps-10 pe-9 text-sm shadow-none focus-visible:border-primary/30 focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-primary/10 transition-all placeholder:text-muted-foreground/80"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="cursor-pointer absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Segmented filter tabs */}
          <div className="flex items-center gap-1 rounded-2xl bg-surface-subtle/85 p-1 border border-border/40">
            {tabs.map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`relative cursor-pointer flex-1 flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 min-h-9 text-xs font-semibold transition-colors ${
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="conv-filter-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-card shadow-xs border border-border/55"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`relative z-10 text-[10px] tabular-nums px-1.5 py-px rounded-md ${
                        active
                          ? 'bg-primary-soft text-primary-soft-foreground font-bold'
                          : 'text-muted-foreground/80 font-semibold'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active / Archived animated list */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={showArchived ? 'archived' : 'active'}
            initial={{ opacity: 0, x: showArchived ? (isRTL ? -14 : 14) : isRTL ? 14 : -14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: showArchived ? (isRTL ? 14 : -14) : isRTL ? -14 : 14 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 flex flex-col min-h-0"
          >
            {showArchived ? (
              <button
                type="button"
                onClick={onBackToChats}
                className="cursor-pointer w-full flex items-center gap-3 px-4 py-3 border-b border-border/60 bg-surface-subtle/50 hover:bg-accent/60 transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary-soft-foreground border border-primary/10 flex items-center justify-center shrink-0">
                  {isRTL ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </div>
                <div className="flex-1 text-start min-w-0">
                  <p className="text-xs font-bold text-foreground">{t('chat.chats')}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{t('chat.tapToGoBack')}</p>
                </div>
              </button>
            ) : (
              hasArchived && (
                <button
                  type="button"
                  onClick={onOpenArchived}
                  className="cursor-pointer w-full flex items-center gap-3 px-4 py-2.5 border-b border-border/60 hover:bg-accent/55 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-surface-subtle border border-border/50 text-muted-foreground flex items-center justify-center shrink-0">
                    <Archive className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-semibold text-foreground flex-1 text-start">
                    {t('chat.archived')}
                  </span>
                  {isRTL ? (
                    <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
              )
            )}

            <ScrollArea className="flex-1 min-h-0 pb-24 md:pb-2">{renderList()}</ScrollArea>
          </motion.div>
        </AnimatePresence>

        <CreateGroupModal open={openCreate} onOpenChange={setOpenCreate} />
      </div>
    );
  }
);

ConversationsList.displayName = 'ConversationsList';

export default ConversationsList;
