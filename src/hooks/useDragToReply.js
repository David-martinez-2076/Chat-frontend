import { useCallback, useEffect, useRef, useState } from 'react';

const DRAG_THRESHOLD = 60; // Minimum drag distance to trigger reply
const MOBILE_BREAKPOINT = 768; // Matches Tailwind `md:` breakpoint (split layout unlocks at md)

const isMobileViewport = () =>
  typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT;

/**
 * Swipe/slide a message horizontally to reply — enabled only on phone/tablet touch viewports.
 */
export const useDragToReply = ({ messages, isRTL, setReplyingTo }) => {
  const [draggingMessage, setDraggingMessage] = useState(null);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartRef = useRef({ x: 0, y: 0, messageId: null, isOwn: false, startTime: 0, active: false });
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);
  const dragThreshold = DRAG_THRESHOLD;

  const handleDragStart = useCallback(
    (e, message, isOwn) => {
      // Disabled on desktop/computer resolutions or when using a mouse
      if (!isMobileViewport() || isImagePreviewOpen) return;
      if (e.pointerType === 'mouse') return;
      if (!e.touches || e.touches.length === 0) return;

      const target = e.target;
      if (
        target.closest(
          'button, a, [role="button"], textarea, input, [data-audio-progress], .audio-progress-bar, [data-image-stack], .stack-container, .card-rotate, .card'
        )
      ) {
        return;
      }

      const touch = e.touches[0];
      if (touch.clientX == null || touch.clientY == null) return;

      dragStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        messageId: message._id || message.id,
        isOwn,
        startTime: Date.now(),
        active: true,
      };

      setDraggingMessage(message._id || message.id);
      setDragOffset(0);
    },
    [isImagePreviewOpen]
  );

  useEffect(() => {
    const handleMove = (e) => {
      if (!dragStartRef.current.active || !dragStartRef.current.messageId) return;
      if (!isMobileViewport()) {
        setDragOffset(0);
        setDraggingMessage(null);
        dragStartRef.current.active = false;
        return;
      }

      if (!e.touches || e.touches.length === 0) return;
      const touch = e.touches[0];
      if (touch.clientX == null) return;

      const { x: startX, y: startY, isOwn } = dragStartRef.current;
      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY != null ? Math.abs(touch.clientY - startY) : 0;
      const absDeltaX = Math.abs(deltaX);

      // Cancel swipe if user is scrolling vertically
      if (deltaY > absDeltaX * 1.5 && deltaY > 15) {
        setDragOffset(0);
        setDraggingMessage(null);
        dragStartRef.current.active = false;
        return;
      }

      const validDirection = isRTL
        ? isOwn
          ? deltaX > 0
          : deltaX < 0
        : isOwn
        ? deltaX < 0
        : deltaX > 0;

      if (validDirection && absDeltaX > 3) {
        e.preventDefault();
        setDragOffset(Math.min(absDeltaX, 100));
      } else if (absDeltaX <= 3) {
        setDragOffset(0);
      }
    };

    const handleEnd = (e) => {
      if (!dragStartRef.current.active || !dragStartRef.current.messageId) return;

      const { messageId, isOwn, x: startX, startTime } = dragStartRef.current;
      const clientX = e.changedTouches?.[0]?.clientX ?? null;
      const duration = Date.now() - startTime;
      let shouldReply = false;

      if (clientX != null && isMobileViewport()) {
        const deltaX = clientX - startX;
        const absDeltaX = Math.abs(deltaX);
        const validDirection = isRTL
          ? isOwn
            ? deltaX > 0
            : deltaX < 0
          : isOwn
          ? deltaX < 0
          : deltaX > 0;

        if (validDirection) {
          const velocity = absDeltaX / Math.max(duration, 1);
          if (absDeltaX >= dragThreshold || (velocity > 0.4 && absDeltaX > 25)) {
            shouldReply = true;
          }
        }
      }

      if (shouldReply) {
        const msg = messages.find((m) => (m._id || m.id) === messageId);
        if (msg) {
          try {
            navigator.vibrate?.(10);
          } catch {
            /* ignore */
          }
          setReplyingTo(msg);
          setTimeout(() => {
            document.querySelector('textarea')?.focus();
          }, 100);
        }
      }

      setDragOffset(0);
      setDraggingMessage(null);
      dragStartRef.current = { x: 0, y: 0, messageId: null, isOwn: false, startTime: 0, active: false };
    };

    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchcancel', handleEnd);

    return () => {
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
    };
  }, [messages, isRTL, dragThreshold, setReplyingTo]);

  return {
    draggingMessage,
    dragOffset,
    dragThreshold,
    handleDragStart,
    setIsImagePreviewOpen,
  };
};
