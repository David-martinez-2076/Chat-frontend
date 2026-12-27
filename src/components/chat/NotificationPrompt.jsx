import { memo, useEffect, useState } from 'react';
import { Bell, BellRing, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { isPushSupported, getPermissionState, subscribeToPush, syncPushSubscription } from '@/services/push';
import { Button } from '@/components/ui/button';

const DISMISS_KEY = 'pulse-notif-prompt-dismissed';

export default memo(function NotificationPrompt() {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState(() => getPermissionState());

  useEffect(() => {
    if (!isPushSupported()) return;
    const perm = getPermissionState();
    setState(perm);
    if (perm === 'granted') {
      // ensure subscription is synced
      syncPushSubscription().catch(() => {});
      return;
    }
    if (perm === 'denied') return;
    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (dismissed) return;
    // show after a short delay so it feels intentional
    const t = setTimeout(() => setVisible(true), 2200);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setVisible(false);
  };

  const enable = async () => {
    setLoading(true);
    try {
      const res = await subscribeToPush();
      const perm = getPermissionState();
      setState(perm);
      if (res?.ok || perm === 'granted') {
        localStorage.setItem(DISMISS_KEY, '1');
        setVisible(false);
      } else if (res?.permission === 'denied' || perm === 'denied') {
        localStorage.setItem(DISMISS_KEY, '1');
        setVisible(false);
      }
    } catch {
      // If permission was granted but something else failed, still dismiss.
      const perm = getPermissionState();
      setState(perm);
      if (perm === 'granted' || perm === 'denied') {
        localStorage.setItem(DISMISS_KEY, '1');
        setVisible(false);
      }
      // otherwise keep prompt visible so user can retry
    } finally {
      setLoading(false);
    }
  };

  if (!isPushSupported() || state !== 'default') return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: 16, scale: 0.96, filter: 'blur(4px)' }}
          transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.9 }}
          className="fixed bottom-5 right-5 z-[70] w-[min(360px,calc(100vw-24px))] max-[640px]:left-3 max-[640px]:right-3 max-[640px]:bottom-3 max-[640px]:w-auto"
        >
          <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/92 backdrop-blur-xl shadow-xl shadow-black/8 p-4">
            <div className="absolute -top-10 -right-10 h-28 w-28 rounded-full bg-primary/10 blur-2xl pointer-events-none" />
            <button
              type="button"
              aria-label="Dismiss"
              onClick={dismiss}
              className="absolute top-3 right-3 rounded-full p-1 text-muted-foreground/70 hover:text-foreground hover:bg-muted/70 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-3 pr-6">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <BellRing className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 flex h-4 w-4">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/40" />
                  <span className="relative inline-flex h-4 w-4 rounded-full bg-primary/70" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Turn on notifications</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Get a gentle nudge when new messages arrive, even when Pulse is in the background.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={enable}
                disabled={loading}
                className="rounded-full px-4"
              >
                <Bell className="h-3.5 w-3.5 mr-1.5" />
                {loading ? 'Enabling...' : 'Enable'}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={dismiss} className="rounded-full text-muted-foreground">
                Not now
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
