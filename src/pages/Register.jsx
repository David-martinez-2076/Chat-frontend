import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import LanguageSelector from '@/components/ui/LanguageSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  MessageCircle,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  Zap,
} from 'lucide-react';

const Register = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [touched, setTouched] = useState({});
  const { register } = useAuth();
  const navigate = useNavigate();

  const validateForm = () => {
    const newErrors = {};

    if (!formData.username.trim()) {
      newErrors.username = t('validation.usernameRequired');
    } else if (formData.username.length < 3) {
      newErrors.username = t('validation.usernameMinLength');
    } else if (!/^[\u0600-\u06FFa-zA-Z0-9_]+$/.test(formData.username)) {
      newErrors.username = t('validation.usernameFormat');
    }

    if (!formData.email.trim()) {
      newErrors.email = t('validation.emailRequired');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = t('validation.emailInvalid');
    }

    if (!formData.password) {
      newErrors.password = t('validation.passwordRequired');
    } else if (formData.password.length < 6) {
      newErrors.password = t('validation.passwordMinLength');
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      newErrors.password = t('validation.passwordStrength');
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = t('validation.confirmPasswordRequired');
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = t('validation.passwordsDontMatch');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setTouched({ username: true, email: true, password: true, confirmPassword: true });

    if (!validateForm()) return;

    setLoading(true);
    try {
      const res = await register({
        username: formData.username,
        email: formData.email,
        password: formData.password,
      });

      if (res?.status === 'success') {
        navigate('/chat');
      } else {
        setSubmitError(t('validation.unexpectedError'));
      }
    } catch (error) {
      setSubmitError(error.response?.data?.message || t('validation.registrationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (submitError) setSubmitError('');
  };

  const handleBlur = (e) => {
    setTouched((prev) => ({ ...prev, [e.target.name]: true }));
  };

  const shouldShowError = (field) => touched[field] && errors[field];

  const getPasswordStrength = () => {
    if (!formData.password) return 0;
    let strength = 0;
    if (formData.password.length >= 6) strength += 1;
    if (/(?=.*[a-z])/.test(formData.password)) strength += 1;
    if (/(?=.*[A-Z])/.test(formData.password)) strength += 1;
    if (/(?=.*\d)/.test(formData.password)) strength += 1;
    return strength;
  };

  const passwordStrength = getPasswordStrength();
  const strengthColors = ['', 'bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500'];

  return (
    <div className="min-h-dvh ambient-mesh flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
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

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-10 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left editorial highlight */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="hidden lg:flex lg:col-span-5 flex-col gap-7"
        >
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Takes less than a minute
            </span>
            <h1 className="text-4xl font-bold tracking-tight text-foreground leading-[1.15]">
              Create your space on {t('app.name')}.
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Personalize your profile card, connect with friends, build group rooms, and enjoy smooth real-time chat across any device.
            </p>
          </div>

          <div className="space-y-3">
            {[
              { icon: Zap, title: t('features.realTimeChat'), desc: 'Instant delivery, seen indicators, and live typing.' },
              { icon: Sparkles, title: t('features.smartThemes'), desc: 'Switch between Light, Sand, and Midnight anytime.' },
              { icon: ShieldCheck, title: t('features.secure'), desc: 'Private blocking controls and protected accounts.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-border/70 bg-card/80 p-3.5 shadow-xs"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* Form card */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 w-full max-w-md mx-auto"
        >
          <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-card">
            <div className="space-y-1.5 mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {t('auth.signUp')}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t('auth.createAccountDesc')}
              </p>
            </div>

            {submitError && (
              <div className="mb-4 rounded-xl border border-destructive/25 bg-destructive/8 p-3 flex items-center gap-2.5 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Username */}
              <div className="space-y-1.5">
                <label htmlFor="reg-username" className="text-xs font-medium text-foreground">
                  {t('auth.username')}
                </label>
                <div className="relative">
                  <User
                    className={`pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 ${
                      shouldShowError('username') ? 'text-destructive' : 'text-muted-foreground'
                    }`}
                  />
                  <Input
                    id="reg-username"
                    name="username"
                    placeholder={t('auth.chooseUsername')}
                    value={formData.username}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    disabled={loading}
                    className={`h-11 rounded-xl ps-10 pe-4 bg-surface-subtle/60 focus-visible:bg-card ${
                      shouldShowError('username') ? 'border-destructive' : 'border-border'
                    }`}
                  />
                </div>
                {shouldShowError('username') && (
                  <p className="text-xs text-destructive flex items-center gap-1.5">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.username}</span>
                  </p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="text-xs font-medium text-foreground">
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail
                    className={`pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 ${
                      shouldShowError('email') ? 'text-destructive' : 'text-muted-foreground'
                    }`}
                  />
                  <Input
                    id="reg-email"
                    name="email"
                    type="email"
                    placeholder={t('auth.enterEmail')}
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    disabled={loading}
                    className={`h-11 rounded-xl ps-10 pe-4 bg-surface-subtle/60 focus-visible:bg-card ${
                      shouldShowError('email') ? 'border-destructive' : 'border-border'
                    }`}
                  />
                </div>
                {shouldShowError('email') && (
                  <p className="text-xs text-destructive flex items-center gap-1.5">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.email}</span>
                  </p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="text-xs font-medium text-foreground">
                  {t('auth.password')}
                </label>
                <div className="relative">
                  <Lock
                    className={`pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 ${
                      shouldShowError('password') ? 'text-destructive' : 'text-muted-foreground'
                    }`}
                  />
                  <Input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={t('auth.createPassword')}
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    disabled={loading}
                    className={`h-11 rounded-xl ps-10 pe-11 bg-surface-subtle/60 focus-visible:bg-card ${
                      shouldShowError('password') ? 'border-destructive' : 'border-border'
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

                {formData.password && (
                  <div className="space-y-1 pt-0.5">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((level) => (
                        <div
                          key={level}
                          className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                            level <= passwordStrength ? strengthColors[passwordStrength] : 'bg-muted'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {passwordStrength === 0 && t('passwordStrength.enter')}
                      {passwordStrength === 1 && t('passwordStrength.weak')}
                      {passwordStrength === 2 && t('passwordStrength.fair')}
                      {passwordStrength === 3 && t('passwordStrength.good')}
                      {passwordStrength === 4 && t('passwordStrength.strong')}
                    </p>
                  </div>
                )}

                {shouldShowError('password') && (
                  <p className="text-xs text-destructive flex items-center gap-1.5">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.password}</span>
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <label htmlFor="reg-confirm" className="text-xs font-medium text-foreground">
                  {t('auth.confirmPassword')}
                </label>
                <div className="relative">
                  <Lock
                    className={`pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 ${
                      shouldShowError('confirmPassword') ? 'text-destructive' : 'text-muted-foreground'
                    }`}
                  />
                  <Input
                    id="reg-confirm"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder={t('auth.confirmYourPassword')}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    disabled={loading}
                    className={`h-11 rounded-xl ps-10 pe-11 bg-surface-subtle/60 focus-visible:bg-card ${
                      shouldShowError('confirmPassword') ? 'border-destructive' : 'border-border'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="cursor-pointer absolute end-1 top-1/2 -translate-y-1/2 rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {formData.confirmPassword && formData.password && (
                  <div className="flex items-center gap-1.5 text-xs">
                    {formData.password === formData.confirmPassword ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-600 dark:text-emerald-400">{t('validation.passwordsMatch')}</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                        <span className="text-destructive">{t('validation.passwordsDontMatch')}</span>
                      </>
                    )}
                  </div>
                )}

                {shouldShowError('confirmPassword') && (
                  <p className="text-xs text-destructive flex items-center gap-1.5">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.confirmPassword}</span>
                  </p>
                )}
              </div>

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
                    {t('auth.creatingAccount')}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    {t('auth.signUp')}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </span>
                )}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-border/70 text-center">
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 flex-wrap">
                <span>{t('auth.hasAccount')}</span>
                <Link
                  to="/login"
                  className="inline-flex min-h-9 items-center rounded-lg px-2 font-semibold text-primary hover:bg-primary-soft/60 hover:underline underline-offset-4 transition-colors"
                >
                  {t('auth.signInHere')}
                </Link>
              </p>
            </div>
          </div>
        </motion.section>
      </main>
    </div>
  );
};

export default Register;
