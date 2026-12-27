import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext({
  toast: () => {},
});

const VARIANT_STYLES = {
  success: {
    icon: CheckCircle2,
    className: 'border-emerald-500/25 bg-card text-foreground',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  },
  error: {
    icon: AlertCircle,
    className: 'border-destructive/30 bg-card text-foreground',
    iconClass: 'text-destructive',
  },
  info: {
    icon: Info,
    className: 'border-primary/25 bg-card text-foreground',
    iconClass: 'text-primary',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message, { variant = 'info', duration = 3000 } = {}) => {
    if (!message) return;
    const id = ++idRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
  }, [dismiss]);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[140] flex flex-col items-center gap-2 px-4 w-full max-w-sm"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((item) => {
            const config = VARIANT_STYLES[item.variant] || VARIANT_STYLES.info;
            const Icon = config.icon;
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-lg shadow-black/8 ${config.className}`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${config.iconClass}`} />
                <span className="text-sm font-medium leading-snug">{item.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="ms-1 rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);
