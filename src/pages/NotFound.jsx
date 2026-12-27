import React from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../components/ui/theme-provider';
import { Button } from '../components/ui/button';
import { Link } from 'react-router-dom';
import { Home, ArrowRight } from 'lucide-react';
import { PulseMarkTile } from '@/components/brand/PulseMark';

export default function NotFound() {
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const src = resolvedTheme === 'dark' ? '/404-dark.svg' : '/404.svg';

  return (
    <div className="min-h-dvh ambient-mesh flex items-center justify-center px-6 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-xl text-center flex flex-col items-center gap-6"
      >
        <div className="w-full max-w-[420px] rounded-3xl border border-border/70 bg-card/85 p-5 shadow-card">
          <PulseMarkTile className="mx-auto h-14 w-14" />
          <img
            src={src}
            alt="404 - Not Found"
            className="w-full h-auto max-h-[40vh] object-contain mx-auto"
          />
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {t('notFound.title')}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto">
            {t('notFound.description')}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            asChild
            size="lg"
            className="rounded-xl"
            style={{
              background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)',
            }}
          >
            <Link to="/">
              <Home className="h-4 w-4" />
              {t('notFound.backToHome')}
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-xl bg-card">
            <Link to="/chat">
              {t('notFound.openChat')}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
