import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import AvatarDecoration from '@/components/chat/AvatarDecoration';
import { toAbsoluteUrl } from '@/services/api';
import { MessageSquare, Users, UserPlus, Crown, Settings } from 'lucide-react';
import { PulseMarkTile } from '@/components/brand/PulseMark';

export const ChatSidebar = ({
  activeTab,
  setActiveTab,
  showArchived,
  setShowArchived,
  setIsMobileSidebarOpen,
  viewingUserProfile,
  setViewingUserProfile,
  setSidebarLoading,
  user,
  avatarDecoration,
  navigate,
  t,
  isChatsActive,
  isUsersActive,
  isFriendsActive,
  isProfileActive,
  isSettingsActive,
  isAdminActive,
  setSettingsOpen,
  totalUnread = 0,
  pendingRequestsCount = 0,
  hideMobileNav = false,
}) => {
  const goToConversations = () => {
    const isAlreadyActive = activeTab === 'conversations' && showArchived === false;
    if (!isAlreadyActive) {
      setSidebarLoading(true);
    }
    setActiveTab('conversations');
    setShowArchived(false);
    setIsMobileSidebarOpen(false);
    setViewingUserProfile(null);
    navigate('/chat/conversations');
  };

  const goToUsers = () => {
    setActiveTab('users');
    setShowArchived(false);
    setIsMobileSidebarOpen(false);
    setViewingUserProfile(null);
    navigate('/chat/users');
  };

  const goToFriends = () => {
    setActiveTab('friends');
    setShowArchived(false);
    setIsMobileSidebarOpen(false);
    setViewingUserProfile(null);
    navigate('/chat/friends');
  };

  const goToProfile = () => {
    setActiveTab('profile');
    setShowArchived(false);
    setIsMobileSidebarOpen(false);
    setViewingUserProfile(null);
    navigate('/chat/profile');
  };

  const goToSettings = () => {
    setSettingsOpen(true);
    navigate('/chat/settings');
  };

  const navItems = [
    {
      id: 'chats',
      label: t('nav.chats'),
      icon: MessageSquare,
      active: isChatsActive && !isSettingsActive && !viewingUserProfile,
      badge: totalUnread,
      onClick: goToConversations,
    },
    {
      id: 'users',
      label: t('nav.users'),
      icon: Users,
      active: isUsersActive && !isSettingsActive && !viewingUserProfile,
      badge: 0,
      onClick: goToUsers,
    },
    {
      id: 'friends',
      label: t('nav.friends'),
      icon: UserPlus,
      active: isFriendsActive && !isSettingsActive && !viewingUserProfile,
      badge: pendingRequestsCount,
      onClick: goToFriends,
    },
  ];

  const isOwnProfileActive = activeTab === 'profile' && !viewingUserProfile && !isSettingsActive;

  return (
    <>
      {/* Desktop vertical navigation rail */}
      <aside className="hidden md:flex relative flex-col items-center justify-between w-[76px] shrink-0 border-e border-border/70 rail-surface py-4 select-none">
        <TooltipProvider delayDuration={180}>
          <div className="flex flex-col items-center gap-5 w-full">
            {/* Brand mark */}
            <button
              type="button"
              onClick={goToConversations}
              aria-label={t('app.name')}
              className="group relative cursor-pointer flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-gradient text-primary-foreground shadow-brand transition-transform duration-200 hover:scale-[1.06] active:scale-95"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2 -z-10 rounded-[22px] bg-primary/25 blur-xl opacity-70 transition-opacity duration-300 group-hover:opacity-100"
              />
              <PulseMarkTile className="h-8 w-8" />
            </button>

            <div className="h-px w-8 bg-gradient-to-r from-transparent via-border to-transparent" />

            {/* Primary nav icons */}
            <nav className="flex flex-col items-center gap-2 w-full px-3" aria-label="Main navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={item.onClick}
                        aria-label={item.label}
                        aria-current={item.active ? 'page' : undefined}
                        className={`group relative cursor-pointer flex items-center justify-center w-11 h-11 rounded-[15px] transition-all duration-200 ${
                          item.active
                            ? 'text-primary-soft-foreground'
                            : 'text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75'
                        }`}
                      >
                        {item.active && (
                          <>
                            <motion.span
                              layoutId="desktop-rail-pill"
                              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                              className="absolute inset-0 rounded-[15px] bg-primary-soft border border-primary/15 shadow-xs"
                            />
                            <motion.span
                              layoutId="desktop-rail-bar"
                              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                              className="absolute -start-[13px] top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-full bg-brand-gradient"
                            />
                          </>
                        )}
                        <Icon
                          className={`relative z-10 h-[20px] w-[20px] ${
                            item.active ? 'stroke-[2.2]' : 'stroke-[1.9]'
                          }`}
                        />
                        {item.badge > 0 && (
                          <span className="absolute -top-1 -end-1 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-gradient text-primary-foreground text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-sidebar">
                            {item.badge > 9 ? '9+' : item.badge}
                          </span>
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              })}

              {user?.role === 'admin' && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => navigate('/admin')}
                      aria-label={t('admin.title')}
                      aria-current={isAdminActive ? 'page' : undefined}
                      className={`relative cursor-pointer flex items-center justify-center w-11 h-11 rounded-[15px] transition-all duration-200 ${
                        isAdminActive
                          ? 'text-primary-soft-foreground bg-primary-soft border border-primary/15'
                          : 'text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75'
                      }`}
                    >
                      {isAdminActive && (
                        <motion.span
                          layoutId="desktop-rail-bar-admin"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute -start-[13px] top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-full bg-brand-gradient"
                        />
                      )}
                      <Crown className="relative z-10 h-[20px] w-[20px]" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{t('admin.title')}</TooltipContent>
                </Tooltip>
              )}
            </nav>
          </div>

          {/* Bottom utilities + profile avatar */}
          <div className="flex flex-col items-center gap-2">
            <div className="flex flex-col items-center gap-1 rounded-2xl bg-sidebar-accent/45 p-1 border border-border/50">
              <ThemeToggle className="w-9 h-9 rounded-xl border-transparent bg-transparent hover:bg-sidebar-accent shadow-none" />

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={goToSettings}
                    aria-label={t('nav.settings')}
                    className={`relative cursor-pointer flex items-center justify-center w-9 h-9 rounded-xl transition-colors ${
                      isSettingsActive
                        ? 'bg-primary-soft text-primary-soft-foreground border border-primary/15'
                        : 'text-muted-foreground hover:text-foreground hover:bg-sidebar-accent'
                    }`}
                  >
                    <Settings className="h-[18px] w-[18px]" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">{t('nav.settings')}</TooltipContent>
              </Tooltip>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={goToProfile}
                  aria-label={t('nav.profile')}
                  className={`relative cursor-pointer w-11 h-11 rounded-full overflow-visible flex items-center justify-center transition-transform duration-200 hover:scale-105 active:scale-95 ${
                    isOwnProfileActive
                      ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar'
                      : 'ring-1 ring-border/70 ring-offset-2 ring-offset-sidebar hover:ring-primary/40'
                  }`}
                >
                  {avatarDecoration && <AvatarDecoration decorationId={avatarDecoration} size="sm" />}
                  <div className="w-11 h-11 rounded-full overflow-hidden avatar-soft flex items-center justify-center">
                    {user?.profilePic ? (
                      <img
                        src={toAbsoluteUrl(user.profilePic)}
                        alt={user.username || t('nav.profile')}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <span className={`text-sm font-bold ${isProfileActive ? 'text-primary' : ''}`}>
                        {(user?.username?.[0] || 'U').toUpperCase()}
                      </span>
                    )}
                  </div>
                  <span className="absolute -bottom-0.5 -end-0.5 w-3 h-3 rounded-full status-online z-20" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">{t('nav.profile')}</TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      </aside>

      {/* Mobile floating bottom dock — hidden when inside an open chat or profile view so composer never collides */}
      <AnimatePresence>
        {!hideMobileNav && (
          <motion.div
            initial={{ y: 76, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 76, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="md:hidden fixed inset-x-0 bottom-0 z-40 px-3 pt-1 pb-[max(env(safe-area-inset-bottom,0px),0.625rem)] pointer-events-none"
          >
            <nav
              aria-label="Mobile navigation"
              className="pointer-events-auto mx-auto flex max-w-lg items-center justify-between gap-0.5 rounded-[26px] border border-border/70 glass-dock px-1.5 py-1.5"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    aria-label={item.label}
                    aria-current={item.active ? 'page' : undefined}
                    className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-2 transition-colors duration-200 ${
                      item.active ? 'text-primary-soft-foreground' : 'text-muted-foreground active:text-foreground'
                    }`}
                  >
                    {item.active && (
                      <motion.span
                        layoutId="mobile-nav-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="absolute inset-0 rounded-[20px] bg-primary-soft border border-primary/10"
                      />
                    )}
                    <span className="relative z-10">
                      <Icon className={`h-[20px] w-[20px] ${item.active ? 'stroke-[2.2]' : 'stroke-[1.9]'}`} />
                      {item.badge > 0 && (
                        <span className="absolute -top-1.5 -end-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-brand-gradient text-primary-foreground text-[9px] font-bold flex items-center justify-center ring-2 ring-card">
                          {item.badge > 9 ? '9+' : item.badge}
                        </span>
                      )}
                    </span>
                    <span className="relative z-10 text-[10px] font-semibold leading-none truncate max-w-full">
                      {item.label}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={goToSettings}
                aria-label={t('nav.settings')}
                className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-2 transition-colors duration-200 ${
                  isSettingsActive ? 'text-primary-soft-foreground bg-primary-soft border border-primary/10' : 'text-muted-foreground active:text-foreground'
                }`}
              >
                <Settings className="h-[20px] w-[20px] stroke-[1.9]" />
                <span className="text-[10px] font-semibold leading-none truncate max-w-full">{t('nav.settings')}</span>
              </button>

              <button
                type="button"
                onClick={goToProfile}
                aria-label={t('nav.profile')}
                className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-2 transition-colors duration-200 ${
                  isOwnProfileActive ? 'text-primary-soft-foreground bg-primary-soft border border-primary/10' : 'text-muted-foreground active:text-foreground'
                }`}
              >
                <div className="relative w-[22px] h-[22px] rounded-full overflow-hidden avatar-soft flex items-center justify-center ring-1 ring-border/70">
                  {user?.profilePic ? (
                    <img
                      src={toAbsoluteUrl(user.profilePic)}
                      alt={user.username || t('nav.profile')}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <span className="text-[10px] font-bold">
                      {(user?.username?.[0] || 'U').toUpperCase()}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-semibold leading-none truncate max-w-full">{t('nav.profile')}</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
