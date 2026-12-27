import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import SlideOver from './SlideOver';
import {
  Palette,
  User,
  ChevronLeft,
  Ban,
  UserX,
  Sun,
  Sunrise,
  Moon,
  Monitor,
  ShieldCheck,
  LogOut,
  Check,
} from 'lucide-react';
import { useTheme } from '@/components/ui/theme-provider';
import { useToast } from '@/components/ui/toast';
import ThemeColorSelector from '@/components/ui/ThemeColorSelector';
import LanguageSelector from '@/components/ui/LanguageSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AnimatePresence, motion } from 'motion/react';
import api, { toAbsoluteUrl, getBlockedUsers, unblockUser } from '@/services/api';

const MODE_OPTIONS = [
  {
    id: 'light',
    labelKey: 'settings.modes.light',
    fallback: 'Light',
    icon: Sun,
    previewBg: '#f7f8fb',
    previewCard: '#ffffff',
    previewLine: '#cbd5e1',
  },
  {
    id: 'sand',
    labelKey: 'settings.modes.sand',
    fallback: 'Sand',
    icon: Sunrise,
    previewBg: '#f5efe6',
    previewCard: '#fffdf9',
    previewLine: '#d6c9b8',
  },
  {
    id: 'dark',
    labelKey: 'settings.modes.dark',
    fallback: 'Midnight',
    icon: Moon,
    previewBg: '#0f1623',
    previewCard: '#1b2434',
    previewLine: '#38465e',
  },
  {
    id: 'system',
    labelKey: 'settings.modes.system',
    fallback: 'System',
    icon: Monitor,
    previewBg: 'linear-gradient(135deg, #f7f8fb 50%, #0f1623 50%)',
    previewCard: '#e2e8f0',
    previewLine: '#94a3b8',
  },
];

const AppearanceTab = ({ currentTheme, onThemeChange }) => {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">{t('settings.theme')}</h4>
          <p className="text-xs text-muted-foreground mt-0.5">{t('settings.themeDesc')}</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isActive = theme === opt.id;
            return (
              <motion.button
                key={opt.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setTheme(opt.id)}
                className={`cursor-pointer relative flex flex-col gap-2.5 rounded-2xl border p-3 text-start transition-all ${
                  isActive
                    ? 'border-primary bg-primary-soft/50 ring-2 ring-primary/15 shadow-xs'
                    : 'border-border bg-surface-subtle/40 hover:border-primary/35 hover:bg-accent/50'
                }`}
              >
                {/* Mini preview swatch */}
                <div
                  className="h-12 w-full rounded-xl border border-black/10 p-2 flex flex-col justify-between overflow-hidden"
                  style={{ background: opt.previewBg }}
                >
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-8 rounded-full" style={{ background: opt.previewLine }} />
                  </div>
                  <div className="flex justify-end">
                    <span className="h-3.5 w-12 rounded-md bg-primary/85" />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    {t(opt.labelKey, opt.fallback)}
                  </span>
                  {isActive && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-border/70" />

      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">{t('settings.colorTheme')}</h4>
          <p className="text-xs text-muted-foreground mt-0.5">{t('settings.colorThemeDesc')}</p>
        </div>
        <ThemeColorSelector currentTheme={currentTheme} onThemeChange={onThemeChange} />
      </section>

      <div className="h-px bg-border/70" />

      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">{t('settings.language')}</h4>
          <p className="text-xs text-muted-foreground mt-0.5">{t('settings.languageDesc')}</p>
        </div>
        <LanguageSelector />
      </section>
    </div>
  );
};

const PasswordResetForm = ({ form, errors, submitting, handleChange, onSubmitReset, passwordStrength, t }) => {
  const barColors = ['', 'bg-rose-500', 'bg-rose-400', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500'];
  return (
    <form onSubmit={onSubmitReset} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">{t('settings.currentPassword')}</label>
        <Input
          type="password"
          name="current"
          value={form.current}
          onChange={handleChange}
          placeholder={t('settings.currentPasswordPlaceholder')}
          autoComplete="current-password"
          className={`h-10 rounded-xl bg-surface-subtle/60 ${errors.current ? 'border-destructive' : ''}`}
        />
        {errors.current && <p className="text-xs text-destructive">{errors.current}</p>}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">{t('settings.newPassword')}</label>
        <Input
          type="password"
          name="next"
          value={form.next}
          onChange={handleChange}
          placeholder={t('settings.newPasswordPlaceholder')}
          autoComplete="new-password"
          className={`h-10 rounded-xl bg-surface-subtle/60 ${errors.next ? 'border-destructive' : ''}`}
        />
        <div className="flex gap-1 pt-0.5">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <div
              key={lvl}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                passwordStrength >= lvl ? barColors[passwordStrength] : 'bg-muted'
              }`}
            />
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">{t('settings.passwordHint')}</p>
        {errors.next && <p className="text-xs text-destructive">{errors.next}</p>}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">{t('settings.confirmPassword')}</label>
        <Input
          type="password"
          name="confirm"
          value={form.confirm}
          onChange={handleChange}
          placeholder={t('settings.confirmPasswordPlaceholder')}
          autoComplete="new-password"
          className={`h-10 rounded-xl bg-surface-subtle/60 ${errors.confirm ? 'border-destructive' : ''}`}
        />
        {errors.confirm && <p className="text-xs text-destructive">{errors.confirm}</p>}
      </div>

      {errors.form && (
        <div className="rounded-xl border border-destructive/25 bg-destructive/8 px-3 py-2 text-xs text-destructive">
          {errors.form}
        </div>
      )}

      <Button
        type="submit"
        disabled={submitting}
        className="w-full h-10 rounded-xl"
        style={{
          background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
        }}
      >
        {submitting ? t('settings.updating') : t('settings.updatePassword')}
      </Button>
    </form>
  );
};

const SettingsPanel = ({ open, onClose, currentTheme, onThemeChange, user, onLogout, onUnblockUser }) => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isRTL = i18n.language === 'ar';
  const [tab, setTab] = useState('appearance');
  const [accountView, setAccountView] = useState('main');

  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({ current: '', next: '', confirm: '', form: '' });
  const [submitting, setSubmitting] = useState(false);

  const [blockedUsers, setBlockedUsers] = useState([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const [unblockingIds, setUnblockingIds] = useState(new Set());

  const fetchBlockedUsers = useCallback(async () => {
    setBlockedLoading(true);
    try {
      const data = await getBlockedUsers();
      const blockedIds = data.blockedUsers || [];
      if (blockedIds.length > 0) {
        const userDetails = await Promise.all(
          blockedIds.map(async (id) => {
            try {
              const res = await api.get(`/users/${id}`);
              return res.data;
            } catch {
              return { _id: id, username: 'Unknown User' };
            }
          })
        );
        setBlockedUsers(userDetails);
      } else {
        setBlockedUsers([]);
      }
    } catch (error) {
      console.error('Error fetching blocked users:', error);
    } finally {
      setBlockedLoading(false);
    }
  }, []);

  const handleUnblock = async (userId) => {
    setUnblockingIds((prev) => new Set([...prev, userId]));
    try {
      const res = await unblockUser(userId);
      setBlockedUsers((prev) => prev.filter((u) => u._id !== userId));
      onUnblockUser?.(res.blockedUsers || []);
      toast('User unblocked', { variant: 'success' });
    } catch (error) {
      console.error('Error unblocking user:', error);
      toast('Could not unblock user', { variant: 'error' });
    } finally {
      setUnblockingIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    }
  };

  useEffect(() => {
    if (accountView === 'blocked' && open) {
      fetchBlockedUsers();
    }
  }, [accountView, open, fetchBlockedUsers]);

  const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '', form: '' }));
  };

  const validate = () => {
    const e = { current: '', next: '', confirm: '', form: '' };
    if (!form.current) e.current = t('errors.currentPasswordRequired');
    if (!form.next) e.next = t('errors.newPasswordRequired');
    else if (!strongRegex.test(form.next)) e.next = t('errors.passwordNotStrong');
    if (!form.confirm) e.confirm = t('errors.confirmPasswordRequired');
    else if (form.next !== form.confirm) e.confirm = t('errors.passwordsDontMatch');
    setErrors(e);
    return !e.current && !e.next && !e.confirm;
  };

  const onSubmitReset = async (e) => {
    e?.preventDefault?.();
    if (!validate()) return;
    try {
      setSubmitting(true);
      setErrors((prev) => ({ ...prev, form: '' }));
      const { authService } = await import('@/services/auth');
      await authService.resetPassword(form.current, form.next);
      setForm({ current: '', next: '', confirm: '' });
      setAccountView('main');
      toast('Password updated successfully', { variant: 'success' });
    } catch (err) {
      const msg = err?.response?.data?.message || t('errors.failedToLoad');
      if (/current password/i.test(msg)) {
        setErrors((prev) => ({ ...prev, current: t('errors.currentPasswordIncorrect'), form: '' }));
      } else if (/complexity|strong|requirements/i.test(msg)) {
        setErrors((prev) => ({ ...prev, next: t('errors.passwordNotStrongEnough'), form: '' }));
      } else {
        setErrors((prev) => ({ ...prev, form: msg }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const passwordStrength = (() => {
    const p = form.next || '';
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s += 1;
    if (/[a-z]/.test(p)) s += 1;
    if (/[A-Z]/.test(p)) s += 1;
    if (/\d/.test(p)) s += 1;
    if (/[^A-Za-z0-9]/.test(p)) s += 1;
    return s;
  })();

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      side="right"
      width="w-full sm:w-[440px]"
      title={t('settings.title')}
      description={t('settings.description')}
    >
      <div className="p-5 space-y-5">
        {/* Segmented tabs */}
        <div className="flex items-center gap-1 rounded-xl bg-surface-subtle p-1">
          {[
            { id: 'appearance', label: t('settings.appearance'), icon: Palette },
            { id: 'account', label: t('settings.account'), icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setAccountView('main');
                }}
                className={`relative cursor-pointer flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 min-h-9 text-xs font-semibold transition-colors ${
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="settings-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-card shadow-xs border border-border/60"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {tab === 'appearance' ? (
            <motion.div
              key="appearance"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              <AppearanceTab currentTheme={currentTheme} onThemeChange={onThemeChange} />
            </motion.div>
          ) : accountView === 'main' ? (
            <motion.div
              key="account-main"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              {/* User summary card */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-border/70 bg-surface-subtle/60 p-4">
                <div className="w-12 h-12 rounded-full avatar-soft overflow-hidden flex items-center justify-center border border-border/70 shrink-0 font-bold">
                  {user?.profilePic ? (
                    <img
                      src={toAbsoluteUrl(user.profilePic)}
                      alt={user?.username || 'User'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (user?.username?.[0] || 'U').toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-foreground truncate">
                    {user?.displayName || user?.username}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{user?.email || ''}</p>
                </div>
              </div>

              {/* Action cards */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setAccountView('reset')}
                  className="cursor-pointer w-full flex items-center gap-3.5 rounded-2xl border border-border/70 bg-card hover:bg-accent/55 p-3.5 text-start transition-colors"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground shrink-0">
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{t('settings.resetPassword')}</p>
                    <p className="text-xs text-muted-foreground truncate">{t('settings.resetPasswordDesc')}</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountView('blocked')}
                  className="cursor-pointer w-full flex items-center gap-3.5 rounded-2xl border border-border/70 bg-card hover:bg-accent/55 p-3.5 text-start transition-colors"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 shrink-0">
                    <Ban className="h-4.5 w-4.5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{t('settings.blockedUsers')}</p>
                    <p className="text-xs text-muted-foreground truncate">{t('settings.blockedUsersDesc')}</p>
                  </div>
                </button>
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onLogout}
                  className="w-full h-11 rounded-xl border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  {t('settings.logout')}
                </Button>
              </div>
            </motion.div>
          ) : accountView === 'reset' ? (
            <motion.div
              key="account-reset"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => setAccountView('main')}
                className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
                {t('settings.back')}
              </button>
              <h4 className="text-sm font-semibold text-foreground">{t('settings.resetPassword')}</h4>
              <PasswordResetForm
                form={form}
                errors={errors}
                submitting={submitting}
                handleChange={handleChange}
                onSubmitReset={onSubmitReset}
                passwordStrength={passwordStrength}
                t={t}
              />
            </motion.div>
          ) : (
            <motion.div
              key="account-blocked"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => setAccountView('main')}
                className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
                {t('settings.back')}
              </button>
              <div>
                <h4 className="text-sm font-semibold text-foreground">{t('settings.blockedUsers')}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">{t('settings.blockedUsersInfo')}</p>
              </div>

              {blockedLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary/25 border-t-primary" />
                </div>
              ) : blockedUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="w-12 h-12 bg-surface-subtle rounded-2xl flex items-center justify-center mb-3 text-muted-foreground">
                    <UserX className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-muted-foreground">{t('settings.noBlockedUsers')}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {blockedUsers.map((blockedUser) => (
                    <div
                      key={blockedUser._id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-border/70 bg-surface-subtle/40"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full avatar-soft flex items-center justify-center overflow-hidden relative shrink-0 font-bold text-xs">
                          {(blockedUser.username?.charAt(0) || 'U').toUpperCase()}
                          {blockedUser.profilePic && (
                            <img
                              src={toAbsoluteUrl(blockedUser.profilePic)}
                              alt={blockedUser.username}
                              className="absolute inset-0 w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{blockedUser.displayName || blockedUser.username}</p>
                          {blockedUser.email && (
                            <p className="text-xs text-muted-foreground truncate">{blockedUser.email}</p>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUnblock(blockedUser._id)}
                        disabled={unblockingIds.has(blockedUser._id)}
                        className="rounded-xl text-xs h-8 shrink-0"
                      >
                        {t('settings.unblock')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </SlideOver>
  );
};

export default SettingsPanel;
