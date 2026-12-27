import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';

const SlideOver = ({
  open,
  onClose,
  side = 'right',
  width = 'w-full sm:w-[440px]',
  className = '',
  overlayClassName = '',
  children,
  showClose = true,
  title,
  description,
}) => {
  const [isRtl, setIsRtl] = useState(document.documentElement.dir === 'rtl');

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    if (open) document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  useEffect(() => {
    const checkRtl = () => setIsRtl(document.documentElement.dir === 'rtl');
    const observer = new MutationObserver(checkRtl);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });
    return () => observer.disconnect();
  }, []);

  const isRightSide = side === 'right';
  const hiddenX = isRightSide ? (isRtl ? '-100%' : '100%') : isRtl ? '100%' : '-100%';
  const anchorClass = isRightSide
    ? isRtl
      ? 'left-0 border-e'
      : 'right-0 border-s'
    : isRtl
    ? 'right-0 border-s'
    : 'left-0 border-e';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]" onClick={(e) => e.stopPropagation()}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`absolute inset-0 bg-foreground/20 backdrop-blur-[3px] ${overlayClassName}`}
            onClick={onClose}
            role="button"
            aria-label="Close overlay"
            tabIndex={-1}
          />

          <motion.div
            initial={side === 'bottom' ? { y: '100%' } : { x: hiddenX }}
            animate={side === 'bottom' ? { y: 0 } : { x: 0 }}
            exit={side === 'bottom' ? { y: '100%' } : { x: hiddenX }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className={`absolute ${
              side === 'bottom' ? 'left-0 bottom-0 w-full max-h-[92vh] rounded-t-3xl border-t' : `${anchorClass} top-0 h-full ${width}`
            } bg-card border-border/80 shadow-card flex flex-col ${className}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-4 border-b border-border/70 shrink-0">
              <div className="min-w-0">
                {title && <h3 className="text-base font-bold tracking-tight text-foreground truncate">{title}</h3>}
                {description && (
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{description}</p>
                )}
              </div>
              {showClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  aria-label="Close panel"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom,0px)]">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default SlideOver;
