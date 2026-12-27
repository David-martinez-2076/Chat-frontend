import React from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';

const languages = [
  { code: 'en', nativeName: 'English', short: 'EN' },
  { code: 'ar', nativeName: 'العربية', short: 'AR' },
];

const LanguageSelector = ({ compact = false }) => {
  const { i18n } = useTranslation();
  const currentLang = i18n.language?.split('-')[0] || 'en';

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-border/80 bg-surface-subtle p-1 ${
        compact ? 'gap-0.5' : 'gap-1 w-full'
      }`}
    >
      {languages.map((lang) => {
        const isActive = currentLang === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => i18n.changeLanguage(lang.code)}
            className={`relative cursor-pointer rounded-lg font-medium transition-colors ${
              compact ? 'px-2.5 py-2 min-h-9 min-w-9 text-xs' : 'flex-1 px-4 py-2 text-sm'
            } ${isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {isActive && (
              <motion.span
                layoutId={compact ? 'lang-pill-compact' : 'lang-pill'}
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-card shadow-xs border border-border/60"
              />
            )}
            <span className="relative z-10">{compact ? lang.short : lang.nativeName}</span>
          </button>
        );
      })}
    </div>
  );
};

export default LanguageSelector;
