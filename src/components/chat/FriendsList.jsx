import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import {
  toAbsoluteUrl,
  getFriends,
  getPendingFriendRequests,
  getSentFriendRequests,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockUser,
} from '@/services/api';
import AvatarDecoration from './AvatarDecoration';
import { useSocket } from '@/context/SocketContext';
import { UserMinus, Check, X, Clock, Users, Bell, Search, Ban, RefreshCw, MessageCircle } from 'lucide-react';

const FriendsList = ({ onSelectUser, onStartChat, onTierUp, onFriendRemoved, onFriendAccepted, onPendingCountChange }) => {
  const { t } = useTranslation();
  const { socket } = useSocket();
  const [activeView, setActiveView] = useState('friends');
  const [friends, setFriends] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({});

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [friendsData, pendingData, sentData] = await Promise.all([
        getFriends(),
        getPendingFriendRequests(),
        getSentFriendRequests(),
      ]);
      const p = pendingData || [];
      setFriends(friendsData || []);
      setPendingRequests(p);
      setSentRequests(sentData || []);
      onPendingCountChange?.(p.length);
    } catch (error) {
      console.error('Error fetching friends data:', error);
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!socket) return;

    const handleFriendRequestReceived = (request) => {
      setPendingRequests((prev) => {
        const next = [request, ...prev.filter((r) => r._id !== request._id)];
        onPendingCountChange?.(next.length);
        return next;
      });
    };

    const handleFriendRequestAccepted = (request) => {
      setSentRequests((prev) => prev.filter((r) => r._id !== request._id));
      if (request.to) {
        setFriends((prev) => (prev.some((f) => f._id === request.to._id) ? prev : [...prev, request.to]));
      }
    };

    const handleFriendRequestCancelled = ({ requestId }) => {
      setPendingRequests((prev) => {
        const next = prev.filter((r) => r._id !== requestId);
        onPendingCountChange?.(next.length);
        return next;
      });
    };

    const handleFriendRequestRejected = ({ requestId }) => {
      setSentRequests((prev) => prev.filter((r) => r._id !== requestId));
    };

    const handleFriendRemovedSocket = ({ userId }) => {
      setFriends((prev) => prev.filter((f) => f._id !== userId));
    };

    socket.on('friend_request_received', handleFriendRequestReceived);
    socket.on('friend_request_accepted', handleFriendRequestAccepted);
    socket.on('friend_request_cancelled', handleFriendRequestCancelled);
    socket.on('friend_request_rejected', handleFriendRequestRejected);
    socket.on('friend_removed', handleFriendRemovedSocket);
    return () => {
      socket.off('friend_request_received', handleFriendRequestReceived);
      socket.off('friend_request_accepted', handleFriendRequestAccepted);
      socket.off('friend_request_cancelled', handleFriendRequestCancelled);
      socket.off('friend_request_rejected', handleFriendRequestRejected);
      socket.off('friend_removed', handleFriendRemovedSocket);
    };
  }, [socket, onPendingCountChange]);

  const handleAccept = async (requestId) => {
    setActionLoading((prev) => ({ ...prev, [requestId]: 'accept' }));
    try {
      const result = await acceptFriendRequest(requestId);
      setPendingRequests((prev) => {
        const next = prev.filter((r) => r._id !== requestId);
        onPendingCountChange?.(next.length);
        return next;
      });
      if (result.from) {
        const newCount = friends.length + 1;
        const newTier = Math.min(newCount + 1, 9);
        setFriends((prev) => [...prev, result.from]);
        onFriendAccepted?.(result.from);
        if (newCount <= 8 && onTierUp) onTierUp(newTier, newCount);
      }
    } catch (error) {
      console.error('Error accepting request:', error);
    } finally {
      setActionLoading((prev) => ({ ...prev, [requestId]: null }));
    }
  };

  const handleReject = async (requestId) => {
    setActionLoading((prev) => ({ ...prev, [requestId]: 'reject' }));
    try {
      await rejectFriendRequest(requestId);
      setPendingRequests((prev) => {
        const next = prev.filter((r) => r._id !== requestId);
        onPendingCountChange?.(next.length);
        return next;
      });
    } catch (error) {
      console.error('Error rejecting request:', error);
    } finally {
      setActionLoading((prev) => ({ ...prev, [requestId]: null }));
    }
  };

  const handleBlockUser = async (userId) => {
    setActionLoading((prev) => ({ ...prev, [userId]: 'block' }));
    try {
      await blockUser(userId);
      setPendingRequests((prev) => {
        const next = prev.filter((r) => r.from?._id !== userId);
        onPendingCountChange?.(next.length);
        return next;
      });
    } catch (error) {
      console.error('Error blocking user:', error);
    } finally {
      setActionLoading((prev) => ({ ...prev, [userId]: null }));
    }
  };

  const handleCancel = async (requestId) => {
    setActionLoading((prev) => ({ ...prev, [requestId]: 'cancel' }));
    try {
      await cancelFriendRequest(requestId);
      setSentRequests((prev) => prev.filter((r) => r._id !== requestId));
    } catch (error) {
      console.error('Error cancelling request:', error);
    } finally {
      setActionLoading((prev) => ({ ...prev, [requestId]: null }));
    }
  };

  const handleRemoveFriend = async (friendId) => {
    setActionLoading((prev) => ({ ...prev, [friendId]: 'remove' }));
    try {
      await removeFriend(friendId);
      const newCount = friends.length - 1;
      setFriends((prev) => prev.filter((f) => f._id !== friendId));
      onFriendRemoved?.(newCount, friendId);
    } catch (error) {
      console.error('Error removing friend:', error);
    } finally {
      setActionLoading((prev) => ({ ...prev, [friendId]: null }));
    }
  };

  const filteredFriends = friends.filter((friend) => {
    const q = searchTerm.toLowerCase();
    return (
      friend?.username?.toLowerCase().includes(q) ||
      friend?.displayName?.toLowerCase().includes(q)
    );
  });

  const formatLastSeen = (lastSeen) => {
    if (!lastSeen) return t('chat.offline');
    const diffInMinutes = Math.floor((new Date() - new Date(lastSeen)) / 60000);
    if (diffInMinutes < 1) return t('chat.justNow');
    if (diffInMinutes < 60) return t('time.minutesAgo', { count: diffInMinutes });
    if (diffInMinutes < 1440) return t('time.hoursAgo', { count: Math.floor(diffInMinutes / 60) });
    return new Date(lastSeen).toLocaleDateString();
  };

  const tabs = [
    { id: 'friends', label: t('friends.friendsTab'), icon: Users, count: friends.length },
    { id: 'requests', label: t('friends.requestsTab'), icon: Bell, count: pendingRequests.length, alert: pendingRequests.length > 0 },
    { id: 'sent', label: t('friends.sentTab'), icon: Clock, count: sentRequests.length },
  ];

  return (
    <div className="w-full flex flex-col h-full min-h-0 bg-transparent">
      <div className="px-5 pt-5 pb-4 space-y-3.5 border-b border-border/60">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[22px] font-extrabold tracking-tight text-foreground leading-none truncate">{t('friends.title')}</h2>
            {friends.length > 0 && (
              <span className="shrink-0 rounded-full bg-surface-subtle border border-border/60 px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
                {friends.length}
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={fetchData}
            disabled={loading}
            className="h-9 w-9 rounded-xl bg-surface-subtle border border-border/60 text-muted-foreground hover:text-primary-soft-foreground hover:bg-primary-soft hover:border-primary/20"
            aria-label={t('friends.refresh')}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Animated segmented tabs */}
        <div className="flex items-center gap-1 rounded-2xl bg-surface-subtle/85 p-1 border border-border/40">
          {tabs.map((tab) => {
            const active = activeView === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`relative cursor-pointer flex-1 flex items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 min-h-9 text-xs font-semibold transition-colors ${
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="friends-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-card shadow-xs border border-border/55"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10 truncate">{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`relative z-10 text-[10px] font-bold px-1.5 py-px rounded-md tabular-nums ${
                      tab.alert
                        ? 'bg-brand-gradient text-primary-foreground shadow-xs'
                        : active
                        ? 'bg-primary-soft text-primary-soft-foreground'
                        : 'text-muted-foreground/80'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeView === 'friends' && (
          <div className="relative group">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
            <Input
              placeholder={t('friends.searchFriends')}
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
        )}
      </div>

      <ScrollArea className="flex-1 min-h-0 pb-24 md:pb-2">
        <div className="p-2.5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={loading ? 'loading' : activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              {loading ? (
                <div className="space-y-1.5">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-2xl animate-pulse">
                      <div className="w-11 h-11 rounded-full bg-muted shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-28 rounded-full bg-muted" />
                        <div className="h-3 w-20 rounded-full bg-muted/70" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activeView === 'friends' ? (
                <FriendsView
                  friends={filteredFriends}
                  onSelectUser={onSelectUser}
                  onStartChat={onStartChat}
                  onRemove={handleRemoveFriend}
                  actionLoading={actionLoading}
                  formatLastSeen={formatLastSeen}
                  searchTerm={searchTerm}
                  t={t}
                />
              ) : activeView === 'requests' ? (
                <RequestsView
                  requests={pendingRequests}
                  onAccept={handleAccept}
                  onReject={handleReject}
                  onBlock={handleBlockUser}
                  actionLoading={actionLoading}
                  t={t}
                />
              ) : (
                <SentRequestsView
                  requests={sentRequests}
                  onCancel={handleCancel}
                  actionLoading={actionLoading}
                  t={t}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </ScrollArea>
    </div>
  );
};

const FriendsView = ({ friends, onSelectUser, onStartChat, onRemove, actionLoading, formatLastSeen, searchTerm, t }) => {
  if (friends.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
        <div className="relative mb-4">
          <span aria-hidden="true" className="absolute -inset-2 rounded-[26px] bg-primary/15 blur-lg" />
          <div className="relative w-14 h-14 rounded-2xl bg-primary-soft text-primary-soft-foreground border border-primary/15 flex items-center justify-center shadow-xs">
            <Users className="h-6 w-6" />
          </div>
        </div>
        <h3 className="font-bold text-foreground text-sm mb-1.5">
          {searchTerm ? t('friends.noFriendsFound') : t('friends.noFriendsYet')}
        </h3>
        <p className="text-xs text-muted-foreground max-w-[220px] leading-relaxed">
          {searchTerm ? t('friends.tryDifferentSearch') : t('friends.addFriendsToStart')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {friends.map((friend) => (
        <div
          key={friend._id}
          className="group flex items-center gap-2 rounded-2xl px-3 py-3 hover:bg-accent/60 transition-all"
        >
          <button
            type="button"
            onClick={() => onSelectUser(friend)}
            className="cursor-pointer flex items-center gap-3 flex-1 min-w-0 text-start"
          >
            <div className="relative w-12 h-12 shrink-0 flex items-center justify-center overflow-visible">
              {friend.avatarDecoration && <AvatarDecoration decorationId={friend.avatarDecoration} size="md" />}
              <div className="relative w-12 h-12 rounded-full avatar-soft overflow-hidden flex items-center justify-center ring-1 ring-border/70">
                <span className="text-[15px] font-bold">
                  {(friend.username?.charAt(0) || 'U').toUpperCase()}
                </span>
                {friend.profilePic && (
                  <img
                    src={toAbsoluteUrl(friend.profilePic)}
                    alt={friend.username}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </div>
              <span
                className={`absolute bottom-0 end-0 w-3.5 h-3.5 rounded-full z-20 ${
                  friend.isOnline ? 'status-online' : 'status-offline'
                }`}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground text-sm truncate">
                {friend.displayName || friend.username}
              </p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {friend.isOnline ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{t('chat.online')}</span>
                ) : (
                  formatLastSeen(friend.lastSeen)
                )}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {onStartChat && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onStartChat(friend)}
                className="h-9 w-9 rounded-full bg-primary-soft text-primary-soft-foreground hover:bg-brand-gradient hover:text-primary-foreground shadow-xs transition-all"
                title={t('chat.message')}
              >
                <MessageCircle className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onRemove(friend._id)}
              disabled={actionLoading[friend._id] === 'remove'}
              className="h-9 w-9 rounded-full opacity-70 lg:opacity-0 lg:group-hover:opacity-100 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
              title="Remove friend"
            >
              {actionLoading[friend._id] === 'remove' ? (
                <div className="animate-spin h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full" />
              ) : (
                <UserMinus className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};

const RequestsView = ({ requests, onAccept, onReject, onBlock, actionLoading, t }) => {
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
        <div className="relative mb-4">
          <span aria-hidden="true" className="absolute -inset-2 rounded-[26px] bg-primary/15 blur-lg" />
          <div className="relative w-14 h-14 rounded-2xl bg-primary-soft text-primary-soft-foreground border border-primary/15 flex items-center justify-center shadow-xs">
            <Bell className="h-6 w-6" />
          </div>
        </div>
        <h3 className="font-bold text-foreground text-sm mb-1.5">{t('friends.noPendingRequests')}</h3>
        <p className="text-xs text-muted-foreground max-w-[220px] leading-relaxed">{t('friends.requestsWillAppear')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {requests.map((request) => {
        const rejectionCount = request.rejectionCount || 0;
        const showBlockOption = rejectionCount >= 3;
        return (
          <div key={request._id} className="rounded-2xl border border-border/60 bg-card p-3.5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-full avatar-soft overflow-hidden flex items-center justify-center ring-1 ring-border/70 shrink-0">
                <span className="text-[15px] font-bold">
                  {(request.from?.username?.charAt(0) || 'U').toUpperCase()}
                </span>
                {request.from?.profilePic && (
                  <img
                    src={toAbsoluteUrl(request.from.profilePic)}
                    alt={request.from.username}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground text-sm truncate">
                  {request.from?.displayName || request.from?.username}
                </p>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                  {rejectionCount > 0
                    ? t('friends.requestNumber', { number: rejectionCount + 1 })
                    : t('friends.wantsToBeFriend')}
                </p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <Button
                  size="icon"
                  onClick={() => onAccept(request._id)}
                  disabled={!!actionLoading[request._id]}
                  className="h-9 w-9 rounded-xl bg-brand-gradient text-primary-foreground border-0 shadow-xs hover:brightness-105"
                  title={t('friends.accept')}
                >
                  {actionLoading[request._id] === 'accept' ? (
                    <div className="animate-spin h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => onReject(request._id)}
                  disabled={!!actionLoading[request._id]}
                  className="h-9 w-9 rounded-xl bg-card"
                  title={t('friends.reject')}
                >
                  {actionLoading[request._id] === 'reject' ? (
                    <div className="animate-spin h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full" />
                  ) : (
                    <X className="h-4 w-4" />
                  )}
                </Button>
                {showBlockOption && (
                  <Button
                    variant="destructive"
                    size="icon"
                    onClick={() => onBlock(request.from?._id)}
                    disabled={actionLoading[request.from?._id] === 'block'}
                    className="h-9 w-9 rounded-xl"
                    title={t('friends.block')}
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const SentRequestsView = ({ requests, onCancel, actionLoading, t }) => {
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
        <div className="relative mb-4">
          <span aria-hidden="true" className="absolute -inset-2 rounded-[26px] bg-primary/15 blur-lg" />
          <div className="relative w-14 h-14 rounded-2xl bg-primary-soft text-primary-soft-foreground border border-primary/15 flex items-center justify-center shadow-xs">
            <Clock className="h-6 w-6" />
          </div>
        </div>
        <h3 className="font-bold text-foreground text-sm mb-1.5">{t('friends.noSentRequests')}</h3>
        <p className="text-xs text-muted-foreground max-w-[220px] leading-relaxed">{t('friends.sentRequestsWillAppear')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {requests.map((request) => (
        <div key={request._id} className="rounded-2xl border border-border/60 bg-card p-3.5 shadow-xs flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-full avatar-soft overflow-hidden flex items-center justify-center ring-1 ring-border/70 shrink-0">
            <span className="text-[15px] font-bold">
              {(request.to?.username?.charAt(0) || 'U').toUpperCase()}
            </span>
            {request.to?.profilePic && (
              <img
                src={toAbsoluteUrl(request.to.profilePic)}
                alt={request.to.username}
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-foreground text-sm truncate">
              {request.to?.displayName || request.to?.username}
            </p>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{t('friends.requestPending')}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onCancel(request._id)}
            disabled={actionLoading[request._id] === 'cancel'}
            className="h-9 rounded-xl text-xs bg-card hover:border-destructive/40 hover:text-destructive"
          >
            {actionLoading[request._id] === 'cancel' ? (
              <div className="animate-spin h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full" />
            ) : (
              t('users.cancelRequest')
            )}
          </Button>
        </div>
      ))}
    </div>
  );
};

export default FriendsList;
