import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, MessageCircle } from 'lucide-react';
import { toAbsoluteUrl } from '@/services/api';

const MAX_VISIBLE = 3;
const AUTO_DISMISS_MS = 4200;

function getSender(message) {
  const s = message?.sender;
  if (!s) return { name: 'New message', avatar: '' };
  return {
    name: s.displayName || s.username || 'New message',
    avatar: s.profilePic || ''
  };
}

function getPreview(message) {
  const text = (message?.content || '').trim();
  if (text) return text.length > 90 ? text.slice(0, 87) + '...' : text;
  const a = message?.attachment;
  if (!a) return 'Sent you a message';
  if (a.fileType === 'image') return 'Sent a photo';
  if (a.fileType === 'audio') return 'Sent a voice message';
  if (a.fileType === 'video') return 'Sent a video';
  return 'Sent an attachment';
}

const BannerItem = memo(function BannerItem({ item, depth, spread, onOpen, onDismiss }) {
  const { name, avatar } = getSender(item.message);
  const preview = getPreview(item.message);
  const avatarUrl = avatar ? toAbsoluteUrl(avatar) : '';
  const scale = 1 - depth * 0.05;
  const y = spread ? depth * 84 : depth * 10;
  const opacity = depth === 0 ? 1 : Math.max(0.45, 1 - depth * 0.28);
  const blur = depth === 0 ? 0 : depth * 0.2;

  return (
    <div
      className="pointer-events-auto absolute top-0 right-0 w-[min(360px,calc(100vw-24px))]"
      style={{
        transform: `translateY(${y}px) scale(${scale})`,
        transformOrigin: 'top right',
        opacity,
        filter: blur ? `blur(${blur}px)` : undefined,
        zIndex: 30 - depth,
        transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, filter 280ms ease'
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(item)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(item); }}
        className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-card/92 backdrop-blur-xl p-3.5 shadow-lg shadow-black/5 hover:shadow-xl hover:bg-card/96 transition-[box-shadow,background-color] duration-200 cursor-pointer"
        style={{
          animation: item.entering ? 'pulse-banner-in 340ms cubic-bezier(0.22, 1, 0.36, 1) both' : undefined
        }}
      >
        <div className="relative h-10 w-10 shrink-0 rounded-full bg-primary/10 overflow-hidden ring-1 ring-border/60">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-primary">
              <MessageCircle className="h-4.5 w-4.5" />
            </div>
          )}
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-card" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-foreground truncate">{name}</p>
            <span className="text-[10px] text-muted-foreground shrink-0">now</span>
          </div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground line-clamp-2">{preview}</p>
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={(e) => { e.stopPropagation(); onDismiss(item.id); }}
          className="mt-0.5 shrink-0 rounded-full p-1 text-muted-foreground/70 hover:text-foreground hover:bg-muted/70 transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
});

export default function MessageBanners({
  mutedConversationIds = [],
  enabled = true,
  activeConversationId = null
}) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [spread, setSpread] = useState(false);
  const timersRef = useRef(new Map());
  const mutedRef = useRef(mutedConversationIds);
  const enabledRef = useRef(enabled);
  const activeRef = useRef(activeConversationId);

  useEffect(() => { mutedRef.current = mutedConversationIds; }, [mutedConversationIds]);
  useEffect(() => { enabledRef.current = enabled; }, [enabled]);
  useEffect(() => { activeRef.current = activeConversationId; }, [activeConversationId]);

  const dismiss = useCallback((id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    const t = timersRef.current.get(id);
    if (t) { clearTimeout(t); timersRef.current.delete(id); }
  }, []);

  const open = useCallback((item) => {
    dismiss(item.id);
    if (item.conversationId) {
      navigate(`/chat/conversation/${item.conversationId}`);
    }
  }, [dismiss, navigate]);

  useEffect(() => {
    const timers = timersRef.current;
    const onMessage = (e) => {
      const detail = e.detail || {};
      const { message, conversationId } = detail;
      if (!enabledRef.current) return;
      if (!message || !conversationId) return;
      if (mutedRef.current?.includes?.(String(conversationId))) return;

      // If user is actively viewing this conversation and tab is visible, skip banner
      const activeId = activeRef.current ? String(activeRef.current) : null;
      const sameActive = activeId && String(conversationId) === activeId;
      if (sameActive && document.visibilityState === 'visible') return;

      const id = String(message._id || message.id || `${conversationId}-${Date.now()}`);
      const item = { id, message, conversationId: String(conversationId), createdAt: Date.now(), entering: true };

      setItems((prev) => {
        if (prev.some((p) => p.id === id)) return prev;
        const next = [item, ...prev].slice(0, 6);
        return next;
      });

      // remove entering flag after animation
      setTimeout(() => {
        setItems((prev) => prev.map((p) => (p.id === id ? { ...p, entering: false } : p)));
      }, 380);

      const timer = setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);
    };

    window.addEventListener('pulse:message', onMessage);
    return () => {
      window.removeEventListener('pulse:message', onMessage);
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, [dismiss]);

  // Also react to SW notification click messages
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onSwMessage = (event) => {
      const data = event.data || {};
      if (data.type === 'PUSH_NOTIFICATION_CLICK' && data.conversationId) {
        navigate(`/chat/conversation/${data.conversationId}`);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [navigate]);

  const visible = useMemo(() => items.slice(0, MAX_VISIBLE), [items]);
  if (visible.length === 0) return null;

  const stackHeight = (visible.length - 1) * (spread ? 84 : 10) + 88;

  return (
    <div
      className="pointer-events-none fixed top-4 right-4 z-[80] max-[640px]:right-3 max-[640px]:left-3 max-[640px]:top-3"
      style={{ height: stackHeight }}
      onMouseEnter={() => setSpread(true)}
      onMouseLeave={() => setSpread(false)}
    >
      <div className="relative ml-auto w-[min(360px,calc(100vw-24px))] max-[640px]:mx-auto">
        {visible.map((item, index) => (
          <BannerItem
            key={item.id}
            item={item}
            depth={index}
            spread={spread}
            onOpen={open}
            onDismiss={dismiss}
          />
        ))}
      </div>
      <style>{`
        @keyframes pulse-banner-in {
          0% { opacity: 0; transform: translateY(-14px) scale(0.96); filter: blur(4px); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
      `}</style>
    </div>
  );
}
