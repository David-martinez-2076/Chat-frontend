import React, { Suspense, useRef, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import AvatarDecoration from './AvatarDecoration';
import GradientPicker from '@/components/ui/GradientPicker';
import api, { toAbsoluteUrl } from '@/services/api';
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
  ArrowLeft,
  Trash2,
  Palette,
  Pencil,
  X,
  Check,
  MapPin,
  Camera,
  Mail,
  Sparkles,
  Music,
  Link2,
  MessageSquareQuote,
  Users,
} from 'lucide-react';

const ProfilePictureUpload = React.lazy(() => import('./ProfilePictureUpload'));
const SongPreviewModal = React.lazy(() => import('./SongPreviewModal'));

const TIER_NAMES = {
  1: 'Newcomer',
  2: 'Friendly',
  3: 'Social',
  4: 'Popular',
  5: 'Influencer',
  6: 'Star',
  7: 'Legend',
  8: 'Champion',
  9: 'Ultimate',
};

const ProfileView = ({
  user,
  isProfileEditing,
  setIsProfileEditing,
  profileLoading,
  profileData,
  profileEditData,
  setProfileEditData,
  handleProfileSave,
  handleProfileCancel,
  friendsCount,
  avatarDecoration,
  showProfilePicUpload,
  setShowProfilePicUpload,
  setShowDecorationPicker,
  setShowSongPicker,
  profileSong,
  noteText = '',
  noteSaving = false,
  onSaveNote,
  onBack,
}) => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isRTL = i18n.language === 'ar';
  const bannerFileInputRef = useRef(null);
  const [showBannerEditDialog, setShowBannerEditDialog] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [showSongPreview, setShowSongPreview] = useState(false);
  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState(noteText);
  const [copiedLink, setCopiedLink] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    setDraftNote(noteText);
  }, [noteText]);

  const fetchFreshPreviewUrl = (trackId) =>
    new Promise((resolve) => {
      const callbackName = `deezerTrack_${Date.now()}`;
      const timeout = setTimeout(() => {
        delete window[callbackName];
        resolve(null);
      }, 5000);
      window[callbackName] = (data) => {
        clearTimeout(timeout);
        delete window[callbackName];
        document.getElementById(callbackName)?.remove();
        resolve(data?.preview || null);
      };
      const script = document.createElement('script');
      script.id = callbackName;
      script.src = `https://api.deezer.com/track/${trackId}?output=jsonp&callback=${callbackName}`;
      script.onerror = () => {
        clearTimeout(timeout);
        delete window[callbackName];
        resolve(null);
      };
      document.body.appendChild(script);
    });

  const handlePlaySong = async (e) => {
    e.stopPropagation();
    if (!profileSong?.id || !audioRef.current) return;
    if (isPlayingSong) {
      audioRef.current.pause();
      setIsPlayingSong(false);
    } else {
      const url = await fetchFreshPreviewUrl(profileSong.id);
      if (!url) return;
      audioRef.current.src = url;
      audioRef.current.play().catch(() => setIsPlayingSong(false));
      setIsPlayingSong(true);
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handleEnded = () => setIsPlayingSong(false);
    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, []);

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('Banner must be smaller than 5MB', { variant: 'error' });
      return;
    }
    setBannerUploading(true);
    try {
      const formData = new FormData();
      formData.append('banner', file);
      const res = await api.post('/upload/banner', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.bannerImage) {
        setProfileEditData((prev) => ({ ...prev, bannerImage: res.data.bannerImage }));
      }
    } catch {
      toast('Failed to upload banner image', { variant: 'error' });
    } finally {
      setBannerUploading(false);
      if (bannerFileInputRef.current) bannerFileInputRef.current.value = '';
    }
  };

  const handleCopyProfileLink = async () => {
    const id = user?._id || user?.id;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/chat/profile/${id}`);
      setCopiedLink(true);
      toast('Profile link copied', { variant: 'success' });
      setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      toast('Could not copy link', { variant: 'error' });
    }
  };

  const activeData = isProfileEditing ? profileEditData : profileData;
  const currentBannerImage = activeData.bannerImage;
  const currentBannerColor = activeData.bannerColor || '#4f46e5';
  const currentBannerColorEnd = activeData.bannerColorEnd || '#06b6d4';
  const currentBannerOpacity = activeData.bannerOpacity ?? 100;
  const cardColor = activeData.cardColor || '#4f46e5';
  const cardColorEnd = activeData.cardColorEnd || '#06b6d4';
  const cardOpacity = activeData.cardOpacity ?? 80;

  const tierLevel = user?.role === 'admin' ? 9 : Math.min(friendsCount + 1, 9);
  const tierProgress = tierLevel >= 9 ? 100 : Math.min(((friendsCount) / tierLevel) * 100, 100);

  return (
    <div className="flex-1 overflow-y-auto bg-background">
      {/* Sticky top bar */}
      <header className="sticky top-0 z-30 border-b border-border/75 bg-card/88 backdrop-blur-md px-4 sm:px-6 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onBack}
                className="md:hidden h-9 w-9 rounded-xl shrink-0"
                aria-label="Back"
              >
                <ArrowLeft className={`h-5 w-5 ${isRTL ? 'rotate-180' : ''}`} />
              </Button>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight text-foreground truncate">
                {t('profile.yourProfile')}
              </h1>
              <p className="text-xs text-muted-foreground truncate">@{user?.username}</p>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {isProfileEditing ? (
              <motion.div
                key="editing"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="flex items-center gap-2"
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleProfileCancel}
                  disabled={profileLoading}
                  className="rounded-xl h-9 text-xs"
                >
                  <X className="h-3.5 w-3.5" />
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleProfileSave}
                  disabled={profileLoading}
                  className="rounded-xl h-9 text-xs px-4"
                  style={{
                    background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
                  }}
                >
                  {profileLoading ? (
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-primary-foreground/40 border-t-primary-foreground animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  {t('common.save')}
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="view"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="flex items-center gap-2"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleCopyProfileLink}
                  className="rounded-xl h-9 w-9"
                  title="Copy profile link"
                >
                  {copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Link2 className="h-4 w-4" />}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsProfileEditing(true)}
                  className="rounded-xl h-9 text-xs px-3.5"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {t('profile.editProfile')}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-12">
        {/* Main Profile Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl border border-border/80 bg-card shadow-card overflow-hidden relative"
        >
          {/* Subtle accent tint wash reflecting user's chosen card colors */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-full opacity-[0.09] dark:opacity-[0.14]"
            style={{
              background: `linear-gradient(155deg, ${cardColor} 0%, ${cardColorEnd} 55%, transparent 100%)`,
              opacity: Math.min(0.22, (cardOpacity / 100) * 0.14),
            }}
          />

          {/* Banner */}
          <div className="relative h-40 sm:h-48 w-full overflow-hidden">
            <div
              className="absolute inset-0"
              style={{
                background: currentBannerImage
                  ? undefined
                  : `linear-gradient(135deg, ${currentBannerColor} 0%, ${currentBannerColorEnd} 100%)`,
                opacity: currentBannerOpacity / 100,
              }}
            >
              {currentBannerImage && (
                <img
                  src={toAbsoluteUrl(currentBannerImage)}
                  alt="Profile banner"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {isProfileEditing && (
              <button
                type="button"
                onClick={() => setShowBannerEditDialog(true)}
                className="cursor-pointer absolute inset-0 bg-black/35 hover:bg-black/45 transition-colors flex items-center justify-center"
              >
                <span className="inline-flex items-center gap-2 rounded-xl bg-white/90 text-slate-900 px-4 py-2 text-xs font-semibold shadow-sm">
                  <Pencil className="h-3.5 w-3.5" />
                  {t('profile.editBanner')}
                </span>
              </button>
            )}

            {!isProfileEditing && (
              <div className="absolute top-4 end-4 inline-flex items-center gap-1.5 rounded-full bg-black/35 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-white">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {t('admin.activeNow')}
              </div>
            )}
          </div>

          {/* Avatar & Identity */}
          <div className="relative px-5 sm:px-7 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 mb-5">
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center overflow-visible">
                {avatarDecoration && <AvatarDecoration decorationId={avatarDecoration} size="xl" />}
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-card bg-surface-subtle overflow-hidden shadow-md flex items-center justify-center avatar-soft">
                  {user?.profilePic ? (
                    <img
                      src={toAbsoluteUrl(user.profilePic)}
                      alt={user.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-3xl font-bold">
                      {(user?.username?.[0] || 'U').toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {isProfileEditing && (
                  <GradientPicker
                    startColor={profileEditData.cardColor}
                    endColor={profileEditData.cardColorEnd}
                    opacity={profileEditData.cardOpacity ?? 80}
                    onChange={(start, end, opacity) =>
                      setProfileEditData({
                        ...profileEditData,
                        cardColor: start,
                        cardColorEnd: end,
                        cardOpacity: opacity,
                      })
                    }
                    className="h-9 rounded-xl text-xs w-auto"
                  />
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDecorationPicker(true)}
                  className="rounded-xl h-9 text-xs bg-card"
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {t('profile.decoration')}
                </Button>
                <Suspense fallback={null}>
                  <ProfilePictureUpload
                    open={showProfilePicUpload}
                    onOpenChange={setShowProfilePicUpload}
                    customTrigger={
                      <Button type="button" variant="outline" size="sm" className="rounded-xl h-9 text-xs bg-card">
                        <Camera className="h-3.5 w-3.5" />
                        {t('profile.avatar')}
                      </Button>
                    }
                  />
                </Suspense>
              </div>
            </div>

            {/* Name & username */}
            {isProfileEditing ? (
              <div className="space-y-1.5 mb-5">
                <label className="text-xs font-medium text-muted-foreground">{t('profile.displayName')}</label>
                <Input
                  value={profileEditData.displayName}
                  onChange={(e) => setProfileEditData({ ...profileEditData, displayName: e.target.value })}
                  maxLength={50}
                  placeholder={t('profile.displayName')}
                  className="h-11 rounded-xl text-base font-semibold bg-surface-subtle/60"
                />
              </div>
            ) : (
              <div className="mb-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">
                    {profileData.displayName || user?.username}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft text-primary-soft-foreground px-2.5 py-0.5 text-[11px] font-semibold">
                    Tier {tierLevel} · {TIER_NAMES[tierLevel]}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-0.5" dir="ltr">
                  @{user?.username}
                </p>
              </div>
            )}

            {/* Status Note (live 24h note using existing backend API!) */}
            <div className="mb-5 rounded-2xl border border-border/75 bg-surface-subtle/50 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <MessageSquareQuote className="h-3.5 w-3.5 text-primary" />
                  Status note
                </span>
                {!editingNote && (
                  <button
                    type="button"
                    onClick={() => setEditingNote(true)}
                    className="cursor-pointer inline-flex min-h-9 items-center rounded-lg px-2 -my-2 -me-2 text-xs font-medium text-primary hover:bg-primary-soft/60 transition-colors"
                  >
                    {noteText ? 'Edit' : 'Add note'}
                  </button>
                )}
              </div>

              {editingNote ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    maxLength={60}
                    placeholder="What's on your mind? (up to 60 chars)"
                    className="h-9 rounded-xl text-sm bg-card flex-1"
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={noteSaving}
                    onClick={async () => {
                      await onSaveNote?.(draftNote);
                      setEditingNote(false);
                    }}
                    className="h-9 rounded-xl text-xs"
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setDraftNote(noteText);
                      setEditingNote(false);
                    }}
                    className="h-9 w-9 rounded-xl"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <p className={`text-sm ${noteText ? 'text-foreground' : 'text-muted-foreground italic'}`}>
                  {noteText || 'Share a short note that appears next to your name in chats.'}
                </p>
              )}
            </div>

            {/* Bio */}
            <div className="space-y-2 mb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('profile.aboutMe')}
              </h3>
              {isProfileEditing ? (
                <div>
                  <textarea
                    placeholder={t('profile.bioPlaceholder')}
                    value={profileEditData.bio}
                    onChange={(e) => setProfileEditData({ ...profileEditData, bio: e.target.value })}
                    maxLength={200}
                    rows={3}
                    className="w-full rounded-2xl border border-border bg-surface-subtle/60 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground resize-none outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                  <p className="text-[11px] text-muted-foreground text-end mt-1 tabular-nums">
                    {profileEditData.bio.length}/200
                  </p>
                </div>
              ) : (
                <p className={`text-sm leading-relaxed ${profileData.bio ? 'text-foreground/90' : 'text-muted-foreground italic'}`}>
                  {profileData.bio || t('profile.noBioYet')}
                </p>
              )}
            </div>

            {/* Info tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Location */}
              {(isProfileEditing || profileData.location) && (
                <div className="rounded-2xl border border-border/70 bg-surface-subtle/40 p-3.5 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-card border border-border/60 text-primary shrink-0">
                    <MapPin className="h-4.5 w-4.5" />
                  </span>
                  {isProfileEditing ? (
                    <Input
                      placeholder={t('profile.yourLocation')}
                      value={profileEditData.location}
                      onChange={(e) => setProfileEditData({ ...profileEditData, location: e.target.value })}
                      className="h-9 rounded-xl bg-card text-sm"
                    />
                  ) : (
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">{t('profile.location')}</p>
                      <p className="text-sm font-semibold text-foreground truncate">{profileData.location}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Email */}
              <div className="rounded-2xl border border-border/70 bg-surface-subtle/40 p-3.5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-card border border-border/60 text-primary shrink-0">
                  <Mail className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">{t('auth.email')}</p>
                  <p className="text-sm font-semibold text-foreground truncate">{user?.email}</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Secondary cards grid: Tier Progress + Profile Song */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Friends & Tier progress card */}
          <div className="rounded-3xl border border-border/80 bg-card p-5 shadow-soft flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('userProfile.currentTier')}
                </p>
                <p className="text-lg font-bold text-foreground mt-0.5">
                  Level {tierLevel} · {TIER_NAMES[tierLevel]}
                </p>
              </div>
              <img
                src={`/badges/level-${tierLevel}.svg`}
                alt={`Level ${tierLevel}`}
                className="w-12 h-12 shrink-0"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
                  <Users className="h-3.5 w-3.5" />
                  {friendsCount} {t('profile.friendsCount').toLowerCase()}
                </span>
                <span className="font-semibold text-primary tabular-nums">
                  {tierLevel >= 9 ? 'Max level' : `${Math.round(tierProgress)}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${tierProgress}%` }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{
                    background: 'linear-gradient(90deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Profile Song card */}
          <div
            onClick={() => {
              if (isProfileEditing) setShowSongPicker(true);
              else if (profileSong?.id) setShowSongPreview(true);
              else setShowSongPicker(true);
            }}
            className="cursor-pointer rounded-3xl border border-border/80 bg-card hover:border-primary/35 p-5 shadow-soft transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Profile song
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowSongPicker(true);
                }}
                className="cursor-pointer inline-flex min-h-9 items-center rounded-lg px-2 -my-2 -me-2 text-xs font-medium text-primary hover:bg-primary-soft/60 transition-colors"
              >
                {profileSong?.id ? 'Change' : 'Choose'}
              </button>
            </div>

            {profileSong?.id ? (
              <div className="flex items-center gap-3.5">
                <img
                  src={profileSong.cover}
                  alt={profileSong.title}
                  className="w-12 h-12 rounded-2xl object-cover shadow-xs shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{profileSong.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{profileSong.artist}</p>
                </div>
                {isPlayingSong && (
                  <div className="flex items-end gap-[2px] h-4 me-1">
                    {[0, 0.2, 0.4].map((d, i) => (
                      <span
                        key={i}
                        className="w-[3px] h-full rounded-full bg-primary eq-bar"
                        style={{ animationDelay: `${d}s` }}
                      />
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handlePlaySong}
                  className="cursor-pointer h-9 w-9 rounded-full bg-primary-soft text-primary-soft-foreground hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition-colors shrink-0"
                  title={isPlayingSong ? 'Pause' : 'Play'}
                >
                  <div className={`play_contain_xs ${isPlayingSong ? 'trigger' : ''}`}>
                    <div className="play_btn_xs">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-muted-foreground">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-subtle">
                  <Music className="h-5 w-5" />
                </span>
                <p className="text-xs">Add a soundtrack that plays right on your profile card.</p>
              </div>
            )}

            <audio ref={audioRef} className="hidden" />
          </div>
        </div>
      </div>

      {/* Banner edit dialog */}
      <AlertDialog open={showBannerEditDialog} onOpenChange={setShowBannerEditDialog}>
        <AlertDialogContent className="max-w-md rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t('profile.editBanner')}</AlertDialogTitle>
            <AlertDialogDescription>{t('profile.bannerDescription')}</AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div
                className={`aspect-video rounded-2xl border-2 ${
                  profileEditData.bannerImage ? 'border-primary' : 'border-dashed border-border'
                } flex flex-col items-center justify-center cursor-pointer relative overflow-hidden bg-surface-subtle/50`}
                onClick={() => !bannerUploading && bannerFileInputRef.current?.click()}
              >
                {bannerUploading ? (
                  <span className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
                ) : profileEditData.bannerImage ? (
                  <img
                    src={toAbsoluteUrl(profileEditData.bannerImage)}
                    alt="Banner preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-muted-foreground mb-1" />
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {t('profile.uploadImage')}
                    </span>
                  </>
                )}
                <input
                  ref={bannerFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleBannerUpload}
                />
              </div>

              <div
                className={`aspect-video rounded-2xl border-2 ${
                  !profileEditData.bannerImage ? 'border-primary' : 'border-border'
                } flex flex-col items-center justify-center cursor-pointer relative overflow-hidden`}
                style={{
                  background: `linear-gradient(135deg, ${profileEditData.bannerColor}, ${profileEditData.bannerColorEnd || '#06b6d4'})`,
                }}
                onClick={() => setProfileEditData((prev) => ({ ...prev, bannerImage: '' }))}
              >
                <Palette className="h-6 w-6 text-white mb-1 drop-shadow" />
                <span className="text-[11px] font-semibold text-white drop-shadow">
                  {t('profile.useGradient')}
                </span>
              </div>
            </div>

            {!profileEditData.bannerImage && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">{t('profile.startColor')}</label>
                  <input
                    type="color"
                    value={profileEditData.bannerColor}
                    onChange={(e) => setProfileEditData((prev) => ({ ...prev, bannerColor: e.target.value }))}
                    className="h-9 w-full p-1 cursor-pointer rounded-xl border border-border bg-card"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">{t('profile.endColor')}</label>
                  <input
                    type="color"
                    value={profileEditData.bannerColorEnd || '#06b6d4'}
                    onChange={(e) => setProfileEditData((prev) => ({ ...prev, bannerColorEnd: e.target.value }))}
                    className="h-9 w-full p-1 cursor-pointer rounded-xl border border-border bg-card"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t('profile.bannerOpacity')}</span>
                <span>{profileEditData.bannerOpacity ?? 100}%</span>
              </div>
              <input
                type="range"
                min="30"
                max="100"
                value={profileEditData.bannerOpacity ?? 100}
                onChange={(e) =>
                  setProfileEditData((prev) => ({ ...prev, bannerOpacity: parseInt(e.target.value, 10) }))
                }
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            {profileEditData.bannerImage && (
              <Button
                variant="outline"
                size="sm"
                className="w-full rounded-xl"
                onClick={() => setProfileEditData((prev) => ({ ...prev, bannerImage: '' }))}
              >
                <Trash2 className="h-4 w-4" />
                {t('profile.removeImage')}
              </Button>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl" onClick={() => setShowBannerEditDialog(false)}>
              {t('common.done')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Suspense fallback={null}>
        <SongPreviewModal
          open={showSongPreview}
          onOpenChange={setShowSongPreview}
          song={profileSong}
          onOpen={() => {
            if (audioRef.current && isPlayingSong) {
              audioRef.current.pause();
              setIsPlayingSong(false);
            }
          }}
        />
      </Suspense>
    </div>
  );
};

export default ProfileView;
