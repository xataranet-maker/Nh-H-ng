import React, { useEffect, useRef } from 'react';
import { Coffee, Croissant, CupSoda, UtensilsCrossed } from 'lucide-react';
import { MenuCategory } from '../../types';
import { sanitizeMenuImageUrl } from '../../data/fnbData';

export interface FlyingCartItemData {
  id: string;
  imageUrl?: string;
  name: string;
  category: MenuCategory;
  startRect: { left: number; top: number; width: number; height: number };
  targetPoint: { x: number; y: number };
}

interface FlyingItemSpriteProps {
  item: FlyingCartItemData;
  onComplete: (id: string) => void;
}

const FlyingItemSprite: React.FC<FlyingItemSpriteProps> = ({ item, onComplete }) => {
  const elRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const { startRect, targetPoint } = item;
    const startCenterX = startRect.left + startRect.width / 2;
    const startCenterY = startRect.top + startRect.height / 2;
    const endCenterX = targetPoint.x;
    const endCenterY = targetPoint.y;

    // Parabolic upward arc control point matching smooth product-to-cart motion
    const arcLift = Math.max(105, Math.abs(endCenterX - startCenterX) * 0.24);
    const controlX = startCenterX + (endCenterX - startCenterX) * 0.45;
    const controlY = Math.min(startCenterY, endCenterY) - arcLift;

    const durationMs = 620;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / durationMs);

      // Ease-in-out cubic for natural lift + snappy drop into cart
      const e =
        rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      const oneMinusE = 1 - e;
      const curX =
        oneMinusE * oneMinusE * startCenterX +
        2 * oneMinusE * e * controlX +
        e * e * endCenterX;
      const curY =
        oneMinusE * oneMinusE * startCenterY +
        2 * oneMinusE * e * controlY +
        e * e * endCenterY;

      const scale = 1 - 0.8 * e;
      const tiltDeg = Math.sin(e * Math.PI) * (endCenterX >= startCenterX ? 9 : -9);
      const opacity = e > 0.85 ? Math.max(0, 1 - (e - 0.85) / 0.15) : 1;
      const radiusPx = Math.round(14 + 34 * e);

      const tx = curX - startRect.width / 2;
      const ty = curY - startRect.height / 2;

      el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale}) rotate(${tiltDeg}deg)`;
      el.style.opacity = String(opacity);
      el.style.borderRadius = `${radiusPx}px`;

      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!completedRef.current) {
        completedRef.current = true;
        onComplete(item.id);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [item, onComplete]);

  const safeImg = sanitizeMenuImageUrl(item.imageUrl);
  const FallbackIcon =
    item.category === 'COFFEE'
      ? Coffee
      : item.category === 'TEA'
      ? CupSoda
      : item.category === 'FOOD'
      ? UtensilsCrossed
      : Croissant;

  return (
    <div
      ref={elRef}
      style={{
        width: `${item.startRect.width}px`,
        height: `${item.startRect.height}px`,
        transform: `translate3d(${item.startRect.left}px, ${item.startRect.top}px, 0) scale(1)`,
        transformOrigin: 'center center',
      }}
      className="fixed top-0 left-0 z-[120] pointer-events-none overflow-hidden rounded-[14px] ring-2 ring-emerald-400/85 shadow-[0_16px_38px_rgba(16,185,129,0.55)] bg-white dark:bg-slate-900 will-change-transform"
    >
      {safeImg ? (
        <img
          src={safeImg}
          alt={item.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-950 flex items-center justify-center text-emerald-300">
          <FallbackIcon className="w-10 h-10" />
        </div>
      )}
    </div>
  );
};

interface FlyingCartItemOverlayProps {
  items: FlyingCartItemData[];
  onComplete: (id: string) => void;
}

export const FlyingCartItemOverlay: React.FC<FlyingCartItemOverlayProps> = ({
  items,
  onComplete,
}) => {
  if (items.length === 0) return null;
  return (
    <>
      {items.map((item) => (
        <FlyingItemSprite key={item.id} item={item} onComplete={onComplete} />
      ))}
    </>
  );
};
