import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import LanguageSelector from '@/components/ui/LanguageSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  MessageCircle,
  ArrowRight,
  CheckCheck,
  ShieldCheck,
  Zap,
  Palette,
} from 'lucide-react';

const Login = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ email: '', password: '', form: '' });
  const { login } = useAuth();
  const navigate = useNavigate();

  const validate = () => {
    const newErrors = { email: '', password: '', form: '' };
    if (!formData.email) newErrors.email = t('validation.emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = t('validation.emailInvalid');
    }
    if (!formData.password) newErrors.password = t('validation.passwordRequired');
    setErrors(newErrors);
    return !newErrors.email && !newErrors.password;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({ email: '', password: '', form: '' });
    if (!validate()) return;

    setLoading(true);
    try {
      await login(formData.email, formData.password);
      navigate('/chat');
    } catch {
      setErrors((prev) => ({ ...prev, form: t('validation.invalidCredentials') }));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '', form: '' }));
  };

  return (
    <div className="min-h-dvh ambient-mesh flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Top utility bar */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between px-5 sm:px-8 pt-5 pb-2">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-primary-foreground shadow-sm"
            style={{
              background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
            }}
          >
            <MessageCircle className="h-5 w-5 stroke-[2.2]" />
          </div>
          <span className="text-lg font-bold tracking-tight text-foreground">
            {t('app.name')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSelector compact />
          <ThemeToggle />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left editorial showcase (desktop) */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="hidden lg:flex lg:col-span-6 flex-col gap-8"
        >
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Real-time messaging, reimagined
            </span>
            <h1 className="text-4xl xl:text-5xl font-bold tracking-tight text-foreground leading-[1.12]">
              Quietly fast conversations, designed to feel effortless.
            </h1>
            <p className="text-base text-muted-foreground max-w-md leading-relaxed">
              Send messages instantly, share rich media, customize your profile with songs and frames, and switch between Light, Sand, and Midnight modes.
            </p>
          </div>

          {/* Live conversation preview card */}
          <div className="rounded-3xl border border-border/80 bg-card/90 p-5 shadow-card space-y-3.5 max-w-md">
            <div className="flex items-center gap-3 pb-3 border-b border-border/60">
              <div className="relative">
                <div className="h-10 w-10 rounded-full avatar-soft flex items-center justify-center font-semibold text-sm">
                  L
                </div>
                <span className="absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full status-online" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground leading-tight">Layla & Team</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400">Online · typing...</p>
              </div>
            </div>

            <div className="space-y-2">
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25, duration: 0.35 }}
                className="flex justify-start"
              >
                <div className="rounded-2xl rounded-bl-md message-other px-3.5 py-2 text-sm max-w-[85%]">
                  Hey! Did you try the new Sand mode?
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.45, duration: 0.35 }}
                className="flex flex-col items-end gap-1"
              >
                <div className="rounded-2xl rounded-br-md message-own px-3.5 py-2 text-sm max-w-[85%]">
                  Yes, it looks so clean and calm.
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground pe-1">
                  Seen <CheckCheck className="h-3.5 w-3.5 text-primary" />
                </span>
              </motion.div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <span>{t('features.realTimeChat')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-primary" />
              <span>{t('features.smartThemes')}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>{t('features.secure')}</span>
            </div>
          </div>
        </motion.section>

        {/* Sign-in card */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 w-full max-w-md mx-auto"
        >
          <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-card">
            <div className="space-y-2 mb-7">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {t('auth.signIn')}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t('auth.welcomeBack')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-xs font-medium text-foreground">
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.enterEmail')}
                    value={formData.email}
                    onChange={handleChange}
                    disabled={loading}
                    aria-invalid={Boolean(errors.email)}
                    className={`h-11 rounded-xl ps-10 pe-4 bg-surface-subtle/60 focus-visible:bg-card transition-colors ${
                      errors.email ? 'border-destructive focus-visible:ring-destructive/20' : 'border-border'
                    }`}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-xs font-medium text-foreground">
                  {t('auth.password')}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t('auth.enterPassword')}
                    value={formData.password}
                    onChange={handleChange}
                    disabled={loading}
                    aria-invalid={Boolean(errors.password)}
                    className={`h-11 rounded-xl ps-10 pe-11 bg-surface-subtle/60 focus-visible:bg-card transition-colors ${
                      errors.password ? 'border-destructive focus-visible:ring-destructive/20' : 'border-border'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="cursor-pointer absolute end-1 top-1/2 -translate-y-1/2 rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password}</p>
                )}
              </div>

              {errors.form && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive"
                >
                  {errors.form}
                </motion.div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all active:scale-[0.99] mt-2"
                style={{
                  background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
                }}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-primary-foreground/40 border-t-primary-foreground animate-spin" />
                    {t('auth.signingIn')}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    {t('auth.signIn')}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </span>
                )}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-border/70 text-center">
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 flex-wrap">
                <span>{t('auth.noAccount')}</span>
                <Link
                  to="/register"
                  className="inline-flex min-h-9 items-center rounded-lg px-2 font-semibold text-primary hover:bg-primary-soft/60 hover:underline underline-offset-4 transition-colors"
                >
                  {t('auth.createOne')}
                </Link>
              </p>
            </div>
          </div>
        </motion.section>
      </main>
    </div>
  );
};

export default Login;
