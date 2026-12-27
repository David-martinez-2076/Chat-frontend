import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import api, { toAbsoluteUrl, getFriendshipStatus, sendFriendRequest, cancelFriendRequest } from '@/services/api';
import { UserPlus, UserCheck, Clock, Loader2, Search, X, RefreshCw, Users } from 'lucide-react';
import { useSocket } from '@/context/SocketContext';
import AvatarDecoration from './AvatarDecoration';

const REFRESH_COOLDOWN = 2500;

const UsersList = ({ onSelectUser, archivedUserIds = [] }) => {
  const { t } = useTranslation();
  const { socket } = useSocket();
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [friendshipStatuses, setFriendshipStatuses] = useState({});
  const [friendActionLoading, setFriendActionLoading] = useState({});
  const lastFetchRef = useRef(0);
  const fetchControllerRef = useRef(null);

  const fetchFriendshipStatuses = useCallback(async (userList) => {
    const statuses = {};
    await Promise.all(
      userList.map(async (u) => {
        try {
          statuses[u._id] = await getFriendshipStatus(u._id);
        } catch {
          statuses[u._id] = { status: 'none' };
        }
      })
    );
    setFriendshipStatuses(statuses);
  }, []);

  const fetchUsers = useCallback(
    async (force = false) => {
      const now = Date.now();
      if (!force && now - lastFetchRef.current < REFRESH_COOLDOWN) return;

      if (fetchControllerRef.current) fetchControllerRef.current.abort();
      fetchControllerRef.current = new AbortController();

      try {
        setLoading(true);
        setError('');
        lastFetchRef.current = now;
        const response = await api.get('/users', { signal: fetchControllerRef.current.signal });
        const list = response.data || [];
        setUsers(list);
        fetchFriendshipStatuses(list);
      } catch (err) {
        if (err.name === 'AbortError' || err.name === 'CanceledError') return;
        setError(t('errors.failedToLoad'));
      } finally {
        setLoading(false);
      }
    },
    [fetchFriendshipStatuses, t]
  );

  useEffect(() => {
    fetchUsers(true);
    return () => fetchControllerRef.current?.abort();
  }, [fetchUsers]);

  // Real-time friendship status updates for UsersList
  useEffect(() => {
    if (!socket) return;

    const onReceived = (request) => {
      const fromId = request?.from?._id || request?.from;
      if (fromId) {
        setFriendshipStatuses((prev) => ({
          ...prev,
          [fromId]: { status: 'request_received', requestId: request._id },
        }));
      }
    };
    const onAccepted = (request) => {
      const toId = request?.to?._id || request?.to;
      const fromId = request?.from?._id || request?.from;
      setFriendshipStatuses((prev) => {
        const next = { ...prev };
        if (toId && next[toId]) next[toId] = { status: 'friends' };
        if (fromId && next[fromId]) next[fromId] = { status: 'friends' };
        return next;
      });
    };
    const onRejected = ({ to }) => {
      if (to) setFriendshipStatuses((prev) => ({ ...prev, [to]: { status: 'none' } }));
    };
    const onCancelled = ({ from }) => {
      if (from) setFriendshipStatuses((prev) => ({ ...prev, [from]: { status: 'none' } }));
    };
    const onRemoved = ({ userId }) => {
      if (userId) setFriendshipStatuses((prev) => ({ ...prev, [userId]: { status: 'none' } }));
    };
    const onBlockedBy = ({ userId }) => {
      if (userId) setUsers((prev) => prev.filter((u) => u._id !== userId));
    };
    const onBlocked = ({ targetUserId }) => {
      if (targetUserId) setUsers((prev) => prev.filter((u) => u._id !== targetUserId));
    };
    const onUnblocked = () => {
      fetchUsers(true);
    };

    socket.on('friend_request_received', onReceived);
    socket.on('friend_request_accepted', onAccepted);
    socket.on('friend_request_rejected', onRejected);
    socket.on('friend_request_cancelled', onCancelled);
    socket.on('friend_removed', onRemoved);
    socket.on('user_blocked_by', onBlockedBy);
    socket.on('user_blocked', onBlocked);
    socket.on('user_unblocked_by', onUnblocked);
    socket.on('user_unblocked', onUnblocked);
    return () => {
      socket.off('friend_request_received', onReceived);
      socket.off('friend_request_accepted', onAccepted);
      socket.off('friend_request_rejected', onRejected);
      socket.off('friend_request_cancelled', onCancelled);
      socket.off('friend_removed', onRemoved);
      socket.off('user_blocked_by', onBlockedBy);
      socket.off('user_blocked', onBlocked);
      socket.off('user_unblocked_by', onUnblocked);
      socket.off('user_unblocked', onUnblocked);
    };
  }, [socket, fetchUsers]);

  const handleAddFriend = async (e, userId) => {
    e.stopPropagation();
    setFriendActionLoading((prev) => ({ ...prev, [userId]: true }));
    try {
      const result = await sendFriendRequest(userId);
      setFriendshipStatuses((prev) => ({
        ...prev,
        [userId]: { status: 'request_sent', requestId: result._id },
      }));
    } catch (err) {
      console.error('Error sending friend request:', err);
    } finally {
      setFriendActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleCancelRequest = async (e, userId, requestId) => {
    e.stopPropagation();
    setFriendActionLoading((prev) => ({ ...prev, [userId]: true }));
    try {
      await cancelFriendRequest(requestId);
      setFriendshipStatuses((prev) => ({ ...prev, [userId]: { status: 'none' } }));
    } catch (err) {
      console.error('Error cancelling request:', err);
    } finally {
      setFriendActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      fetchUsers(true);
      return;
    }
    try {
      setLoading(true);
      const response = await api.get(`/users/search?query=${encodeURIComponent(searchTerm)}`);
      const list = response.data || [];
      setUsers(list);
      fetchFriendshipStatuses(list);
    } catch {
      setError(t('errors.searchFailed'));
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!u) return false;
    if (archivedUserIds?.includes?.(u._id)) return false;
    const q = searchTerm.toLowerCase();
    return (
      (u.username || '').toLowerCase().includes(q) ||
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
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

  const getActiveNoteText = (note) => {
    if (!note || !note.text) return '';
    if (!note.expiresAt) return note.text;
    try {
      return new Date(note.expiresAt) <= new Date() ? '' : note.text;
    } catch {
      return note.text;
    }
  };

  return (
    <div className="w-full flex flex-col h-full min-h-0 bg-transparent">
      <div className="px-5 pt-5 pb-4 space-y-3.5 border-b border-border/60">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[22px] font-extrabold tracking-tight text-foreground leading-none truncate">{t('users.allUsers')}</h2>
            <span className="shrink-0 rounded-full bg-surface-subtle border border-border/60 px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
              {filteredUsers.length}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fetchUsers(true)}
            disabled={loading}
            className="h-9 w-9 rounded-xl bg-surface-subtle border border-border/60 text-muted-foreground hover:text-primary-soft-foreground hover:bg-primary-soft hover:border-primary/20"
            aria-label={t('users.refresh')}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <div className="relative group">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
          <Input
            placeholder={t('users.search')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
      </div>

      <ScrollArea className="flex-1 min-h-0 pb-24 md:pb-2">
        <div className="p-2.5 space-y-0.5">
          {error && (
            <div className="mx-1 mb-2 rounded-xl border border-destructive/20 bg-destructive/8 px-3 py-2 text-xs text-destructive text-center">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-1.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-2xl animate-pulse">
                  <div className="w-11 h-11 rounded-full bg-muted shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-28 rounded-full bg-muted" />
                    <div className="h-3 w-40 rounded-full bg-muted/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
              <div className="relative mb-4">
                <span aria-hidden="true" className="absolute -inset-2 rounded-[26px] bg-primary/15 blur-lg" />
                <div className="relative w-14 h-14 rounded-2xl bg-primary-soft text-primary-soft-foreground border border-primary/15 flex items-center justify-center shadow-xs">
                  <Users className="h-6 w-6" />
                </div>
              </div>
              <h3 className="font-bold text-foreground text-sm mb-1.5">
                {searchTerm ? t('users.noUsersFound') : t('users.noUsersAvailable')}
              </h3>
              <p className="text-xs text-muted-foreground max-w-[220px] leading-relaxed">
                {searchTerm ? t('chat.tryDifferentName') : t('users.usersWillAppear')}
              </p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const noteText = getActiveNoteText(u.note);
              const status = friendshipStatuses[u._id]?.status;
              return (
                <div
                  key={u._id}
                  onClick={() => onSelectUser(u)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onSelectUser(u)}
                  className="cursor-pointer group flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-accent/60 active:scale-[0.995] transition-all"
                >
                  <div className="relative w-12 h-12 shrink-0 flex items-center justify-center overflow-visible">
                    {u.avatarDecoration && <AvatarDecoration decorationId={u.avatarDecoration} size="md" />}
                    <div className="relative w-12 h-12 rounded-full avatar-soft overflow-hidden flex items-center justify-center ring-1 ring-border/70">
                      <span className="text-[15px] font-bold">
                        {(u.displayName?.charAt(0) || u.username?.charAt(0) || 'U').toUpperCase()}
                      </span>
                      {u.profilePic && (
                        <img
                          src={toAbsoluteUrl(u.profilePic)}
                          alt={u.username}
                          className="absolute inset-0 w-full h-full object-cover"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`absolute bottom-0 end-0 w-3.5 h-3.5 rounded-full z-20 ${
                        u.isOnline ? 'status-online' : 'status-offline'
                      }`}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground text-sm truncate">
                      {u.displayName || u.username || t('chat.unknownUser')}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {u.isOnline ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{t('chat.online')}</span>
                      ) : (
                        formatLastSeen(u.lastSeen)
                      )}
                      {u.username ? ` · @${u.username}` : ''}
                    </p>
                    {noteText && (
                      <span className="mt-1.5 block w-fit max-w-full truncate rounded-full bg-primary-soft/80 px-2 py-0.5 text-[10.5px] font-medium text-primary-soft-foreground">
                        {noteText}
                      </span>
                    )}
                  </div>

                  <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                    {friendActionLoading[u._id] ? (
                      <div className="h-8 w-8 flex items-center justify-center">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    ) : status === 'friends' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 text-[11px] font-medium">
                        <UserCheck className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{t('users.friends')}</span>
                      </span>
                    ) : status === 'request_sent' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => handleCancelRequest(e, u._id, friendshipStatuses[u._id].requestId)}
                        className="h-8 rounded-full px-2.5 text-[11px] hover:border-destructive/40 hover:text-destructive hover:bg-destructive/8"
                        title={t('users.cancelRequest')}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{t('users.pending')}</span>
                      </Button>
                    ) : status === 'request_received' ? (
                      <span className="text-[11px] font-medium text-primary-soft-foreground bg-primary-soft px-2.5 py-1 rounded-full">
                        {t('users.pending')}
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={(e) => handleAddFriend(e, u._id)}
                        className="h-8 rounded-full px-3 text-xs bg-primary-soft text-primary-soft-foreground hover:bg-primary hover:text-primary-foreground shadow-none transition-colors"
                        title={t('users.addFriend')}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default UsersList;
