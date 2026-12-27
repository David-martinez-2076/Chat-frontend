import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Users,
  Crown,
  Loader2,
  Shield,
  UserMinus,
  UserPlus,
  Link2,
  Check,
  Bell,
  BellOff,
  Archive,
  ArchiveRestore,
  Ban,
  Trash2,
  Image as ImageIcon,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import AvatarDecoration from '@/components/chat/AvatarDecoration';
import api, { addGroupMembers } from '@/services/api';

export const ConversationDetails = ({
  detailsOpen,
  setDetailsOpen,
  t,
  selectedUser,
  selectedGroup,
  conversation,
  messages = [],
  user,
  toAbsoluteUrlFn,
  groupMembers,
  setGroupMembers,
  groupMembersLoading,
  groupMembersError,
  groupDetails,
  setGroupDetails,
  setSelectedGroup,
  isMemberAdmin,
  isCurrentUserAdmin,
  isCurrentUserOwner,
  handleMakeAdmin,
  handleRemoveAdmin,
  handleKickMember,
  blockedUsers,
  blockUserApi,
  unblockUserApi,
  getBlockRelationshipApi,
  setBlockedUsers,
  setBlockedRelationship,
  setIsFriendWithSelected,
  getFriendshipStatus,
  isCurrentUserBlockingSelected,
  handleArchiveToggle,
  setDeleteChatDialogOpen,
  isMuted,
  onToggleMute,
  makingAdminIds,
  removingAdminIds,
  removingMemberIds,
  showArchived,
  onViewProfile,
}) => {
  const toAbsoluteUrl = toAbsoluteUrlFn;
  const { toast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [addingId, setAddingId] = useState(null);

  const isGroup = conversation?.isGroup === true || !!conversation?.groupName;

  useEffect(() => {
    if (!detailsOpen) {
      setShowAddMembers(false);
      setMemberSearch('');
    }
  }, [detailsOpen]);

  useEffect(() => {
    if (!showAddMembers || !isGroup) return;
    api
      .get('/users')
      .then((res) => setAllUsers(Array.isArray(res.data) ? res.data : res.data?.users || []))
      .catch(() => setAllUsers([]));
  }, [showAddMembers, isGroup]);

  const sharedImages = useMemo(() => {
    return (messages || [])
      .filter((m) => m?.attachment?.fileType === 'image' && m.attachment.fileUrl)
      .slice(-9)
      .reverse();
  }, [messages]);

  const existingMemberIds = useMemo(() => {
    return new Set(
      (groupMembers || []).map((m) => (m._id || m.user?._id || m)?.toString()).filter(Boolean)
    );
  }, [groupMembers]);

  const candidateUsers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (!u?._id || existingMemberIds.has(u._id.toString())) return false;
      if (!q) return true;
      return (
        (u.username || '').toLowerCase().includes(q) ||
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, existingMemberIds, memberSearch]);

  const handleCopyShareLink = async () => {
    if (!conversation?._id) return;
    const url = `${window.location.origin}/chat/conversation/${conversation._id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast('Conversation link copied', { variant: 'success' });
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast('Could not copy link', { variant: 'error' });
    }
  };

  const handleAddSingleMember = async (targetUserId) => {
    if (!conversation?._id || addingId) return;
    setAddingId(targetUserId);
    try {
      const updated = await addGroupMembers(conversation._id, [targetUserId]);
      setGroupDetails?.(updated);
      setGroupMembers?.(updated?.participants || []);
      setSelectedGroup?.((prev) =>
        prev ? { ...prev, participants: updated?.participants || [] } : prev
      );
      toast('Member added', { variant: 'success' });
    } catch (e) {
      toast(e?.response?.data?.message || 'Failed to add member', { variant: 'error' });
    } finally {
      setAddingId(null);
    }
  };

  const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  return (
    <AnimatePresence>
      {detailsOpen && (
        <div className="fixed inset-0 z-[65]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-foreground/20 backdrop-blur-[3px]"
            onClick={() => setDetailsOpen(false)}
          />

          <motion.aside
            initial={{ x: isRtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '-100%' : '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className={`absolute top-0 ${
              isRtl ? 'left-0 border-e' : 'right-0 border-s'
            } h-full w-full sm:w-[380px] bg-card border-border/80 shadow-card flex flex-col`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-4 border-b border-border/70 shrink-0">
              <h3 className="text-base font-bold tracking-tight text-foreground">
                {t('chat.details')}
              </h3>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                className="cursor-pointer rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-6">
              {/* Identity Hero */}
              <div className="flex flex-col items-center text-center gap-3">
                {isGroup ? (
                  <div className="w-20 h-20 rounded-3xl avatar-soft border border-border/70 overflow-hidden flex items-center justify-center shadow-sm">
                    {selectedGroup?.photo ? (
                      <img
                        src={toAbsoluteUrl(selectedGroup.photo)}
                        alt={selectedGroup.name || 'Group'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-bold">
                        {(selectedGroup?.name?.[0] || conversation?.groupName?.[0] || 'G').toUpperCase()}
                      </span>
                    )}
                  </div>
                ) : selectedUser ? (
                  <div className="relative w-20 h-20 flex items-center justify-center overflow-visible">
                    {selectedUser.avatarDecoration && (
                      <AvatarDecoration decorationId={selectedUser.avatarDecoration} size="xl" />
                    )}
                    <div className="relative w-20 h-20 rounded-full avatar-soft border border-border/70 overflow-hidden flex items-center justify-center shadow-sm">
                      {selectedUser.profilePic ? (
                        <img
                          src={toAbsoluteUrl(selectedUser.profilePic)}
                          alt={selectedUser.username}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl font-bold">
                          {(selectedUser.username?.[0] || 'U').toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-0.5">
                  <h4 className="text-lg font-bold text-foreground">
                    {isGroup
                      ? selectedGroup?.name || conversation?.groupName
                      : selectedUser?.displayName || selectedUser?.username}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {isGroup
                      ? `${groupMembers.length || selectedGroup?.participants?.length || 0} members`
                      : selectedUser?.email || (selectedUser?.username ? `@${selectedUser.username}` : '')}
                  </p>
                </div>

                {/* Quick actions */}
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyShareLink}
                    className="rounded-xl text-xs h-9"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    {copiedLink ? 'Copied' : 'Copy link'}
                  </Button>

                  {!isGroup && selectedUser && onViewProfile && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDetailsOpen(false);
                        onViewProfile(selectedUser);
                      }}
                      className="rounded-xl text-xs h-9"
                    >
                      View profile
                    </Button>
                  )}
                </div>
              </div>

              {/* Mute notifications toggle */}
              <div className="rounded-2xl border border-border/70 bg-surface-subtle/50 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-card border border-border/60 text-muted-foreground">
                    {isMuted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t('chat.muteNotifications')}</p>
                    <p className="text-[11px] text-muted-foreground">{t('chat.silenceAlerts')}</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isMuted}
                  onClick={onToggleMute}
                  className={`cursor-pointer w-11 h-6 rounded-full relative transition-colors ${
                    isMuted ? 'bg-primary' : 'bg-muted-foreground/30'
                  }`}
                >
                  <span
                    className={`absolute top-1 start-1 w-4 h-4 bg-white rounded-full shadow-xs transition-transform ${
                      isMuted ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Shared Media */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Shared photos
                  </h4>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {sharedImages.length}
                  </span>
                </div>
                {sharedImages.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border/80 bg-surface-subtle/30 py-5 text-center text-xs text-muted-foreground">
                    Photos shared here will appear here
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {sharedImages.map((img) => (
                      <div
                        key={img._id}
                        className="aspect-square rounded-xl overflow-hidden bg-surface-subtle border border-border/60"
                      >
                        <img
                          src={toAbsoluteUrl(img.attachment.fileUrl)}
                          alt={img.attachment.fileName || 'Shared'}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Group Members */}
              {isGroup && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      {t('chat.members')} ({groupMembers.length})
                    </h4>
                    {isCurrentUserAdmin() && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAddMembers((v) => !v)}
                        className="h-7 rounded-lg text-xs text-primary hover:bg-primary-soft"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {showAddMembers ? 'Done' : 'Add'}
                      </Button>
                    )}
                  </div>

                  <AnimatePresence>
                    {showAddMembers && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-2xl border border-border/80 bg-surface-subtle/40 p-2.5 space-y-2 mb-2">
                          <div className="relative">
                            <Search className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                              value={memberSearch}
                              onChange={(e) => setMemberSearch(e.target.value)}
                              placeholder="Search users to add..."
                              className="h-8 rounded-lg ps-8 text-xs bg-card"
                            />
                          </div>
                          <div className="max-h-40 overflow-y-auto space-y-1">
                            {candidateUsers.length === 0 ? (
                              <p className="text-[11px] text-muted-foreground text-center py-3">
                                No more users found
                              </p>
                            ) : (
                              candidateUsers.map((u) => (
                                <div
                                  key={u._id}
                                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-accent/60"
                                >
                                  <span className="text-xs font-medium truncate">
                                    {u.displayName || u.username}
                                  </span>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={addingId === u._id}
                                    onClick={() => handleAddSingleMember(u._id)}
                                    className="h-7 rounded-lg text-[11px] px-2.5"
                                  >
                                    {addingId === u._id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      'Add'
                                    )}
                                  </Button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {groupMembersLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : groupMembersError ? (
                    <div className="text-xs text-destructive text-center py-4">{groupMembersError}</div>
                  ) : groupMembers.length === 0 ? (
                    <div className="text-xs text-muted-foreground text-center py-4">
                      No members found
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {groupMembers.map((member) => {
                        const memberId = member._id || member.user?._id;
                        const memberIdStr = memberId?.toString();
                        const memberUsername = member.username || member.user?.username;
                        const memberDisplay = member.displayName || member.user?.displayName || memberUsername;
                        const memberEmail = member.email || member.user?.email;
                        const memberProfilePic = member.profilePic || member.user?.profilePic;
                        const memberIsOnline =
                          member.isOnline !== undefined ? member.isOnline : member.user?.isOnline;
                        const isAdmin = isMemberAdmin(memberId);
                        const isCurrentUser = user?._id?.toString() === memberIdStr;
                        const canManage = isCurrentUserAdmin() && !isCurrentUser;
                        const ownerId =
                          groupDetails?.groupAdmin?._id?.toString() ||
                          groupDetails?.groupAdmin?.toString();

                        return (
                          <div
                            key={memberIdStr}
                            className="flex items-center gap-3 p-2 rounded-2xl hover:bg-accent/55 transition-colors"
                          >
                            <div className="relative w-10 h-10 rounded-full avatar-soft overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 border border-border/60">
                              {memberProfilePic ? (
                                <img
                                  src={toAbsoluteUrl(memberProfilePic)}
                                  alt={memberUsername}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (memberUsername?.[0] || 'U').toUpperCase()
                              )}
                              {memberIsOnline !== undefined && (
                                <span
                                  className={`absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full ${
                                    memberIsOnline ? 'status-online' : 'status-offline'
                                  }`}
                                />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-foreground text-sm truncate">
                                  {memberDisplay || 'Unknown User'}
                                </span>
                                {isAdmin && (
                                  <Crown
                                    className="h-3.5 w-3.5 text-amber-500 shrink-0"
                                    title={ownerId === memberIdStr ? 'Owner' : 'Moderator'}
                                  />
                                )}
                              </div>
                              {memberEmail && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {memberEmail}
                                </p>
                              )}
                            </div>

                            {canManage && (
                              <div className="flex items-center gap-1 shrink-0">
                                {!isAdmin ? (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg"
                                    onClick={() => handleMakeAdmin(memberIdStr)}
                                    title="Make moderator"
                                    disabled={makingAdminIds.has(memberIdStr)}
                                  >
                                    {makingAdminIds.has(memberIdStr) ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Shield className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                ) : (
                                  isCurrentUserOwner() && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 rounded-lg"
                                      onClick={() => handleRemoveAdmin(memberIdStr)}
                                      title="Remove moderator"
                                      disabled={removingAdminIds.has(memberIdStr)}
                                    >
                                      {removingAdminIds.has(memberIdStr) ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Shield className="h-3.5 w-3.5 text-amber-500" />
                                      )}
                                    </Button>
                                  )
                                )}
                                {ownerId !== memberIdStr && (isCurrentUserOwner() || !isAdmin) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10"
                                    onClick={() => handleKickMember(memberIdStr)}
                                    title="Remove member"
                                    disabled={removingMemberIds.has(memberIdStr)}
                                  >
                                    {removingMemberIds.has(memberIdStr) ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <UserMinus className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer danger/archive actions */}
            {conversation && (
              <div className="px-5 py-4 border-t border-border/70 space-y-2 shrink-0 bg-card">
                <Button
                  variant="outline"
                  onClick={handleArchiveToggle}
                  className="w-full h-10 rounded-xl justify-start gap-2.5 text-sm"
                >
                  {conversation?.archived || showArchived ? (
                    <ArchiveRestore className="h-4 w-4 text-primary" />
                  ) : (
                    <Archive className="h-4 w-4 text-muted-foreground" />
                  )}
                  {conversation?.archived || showArchived
                    ? t('chat.unarchiveChat')
                    : t('chat.archiveChat')}
                </Button>

                {!isGroup && selectedUser && (
                  <Button
                    variant="outline"
                    className="w-full h-10 rounded-xl justify-start gap-2.5 text-sm border-amber-500/35 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                    onClick={async () => {
                      try {
                        const currentlyBlocked = blockedUsers?.some((id) => id === selectedUser._id);
                        if (currentlyBlocked) {
                          const res = await unblockUserApi(selectedUser._id);
                          setBlockedUsers(res.blockedUsers || []);
                          const rel = await getBlockRelationshipApi(selectedUser._id);
                          setBlockedRelationship(rel);
                          if (getFriendshipStatus && setIsFriendWithSelected) {
                            const fs = await getFriendshipStatus(selectedUser._id);
                            setIsFriendWithSelected(fs?.status === 'friends');
                          }
                          toast('User unblocked', { variant: 'success' });
                        } else {
                          const res = await blockUserApi(selectedUser._id);
                          setBlockedUsers(res.blockedUsers || []);
                          const rel = await getBlockRelationshipApi(selectedUser._id);
                          setBlockedRelationship(rel);
                          setIsFriendWithSelected?.(false);
                          toast('User blocked', { variant: 'info' });
                        }
                      } catch {
                        toast('Failed to update block status', { variant: 'error' });
                      }
                    }}
                  >
                    <Ban className="h-4 w-4" />
                    {isCurrentUserBlockingSelected() ? t('chat.unblock') : t('chat.block')}
                  </Button>
                )}

                <Button
                  variant="outline"
                  className="w-full h-10 rounded-xl justify-start gap-2.5 text-sm border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
                  onClick={() => setDeleteChatDialogOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  {t('chat.deleteChat')}
                </Button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
