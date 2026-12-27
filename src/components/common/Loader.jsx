import React from 'react';
import { motion } from 'motion/react';
import { MessageCircle } from 'lucide-react';

const Loader = ({
  title = 'Loading Pulse...',
  subtitle = 'Getting your conversations ready',
  fullScreen = true,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center bg-background text-foreground ${
        fullScreen ? 'fixed inset-0 z-50 min-h-dvh w-full ambient-mesh' : 'relative py-12 px-6'
      } ${className}`}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <motion.span
            className="absolute inset-0 rounded-2xl bg-primary/15"
            animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="relative flex h-14 w-14 items-center justify-center rounded-2xl text-primary-foreground shadow-card"
            style={{
              background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
            }}
          >
            <MessageCircle className="h-7 w-7 stroke-[2.2]" />
          </motion.div>
        </div>

        <div className="flex flex-col items-center gap-1.5 text-center">
          <p className="text-sm font-semibold tracking-tight text-foreground">{title}</p>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-1.5">
          {[0, 0.16, 0.32].map((delay, idx) => (
            <motion.span
              key={idx}
              className="h-1.5 w-1.5 rounded-full bg-primary"
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.85, 1.2, 0.85] }}
              transition={{ duration: 1.1, repeat: Infinity, delay, ease: 'easeInOut' }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Loader;
