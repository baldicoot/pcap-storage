import { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface SliderCaptchaProps {
  onVerified: (verified: boolean) => void;
}

const SLIDER_WIDTH = 44;
const TOLERANCE = 6;

export function SliderCaptcha({ onVerified }: SliderCaptchaProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [verified, setVerified] = useState(false);
  const [targetPos, setTargetPos] = useState(0);
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);

  useEffect(() => {
    if (trackRef.current) {
      const trackWidth = trackRef.current.offsetWidth;
      const min = trackWidth * 0.55;
      const max = trackWidth - SLIDER_WIDTH - 10;
      setTargetPos(Math.floor(min + Math.random() * (max - min)));
    }
  }, []);

  const getMaxOffset = useCallback(() => {
    if (!trackRef.current) return 200;
    return trackRef.current.offsetWidth - SLIDER_WIDTH;
  }, []);

  const handleStart = useCallback((clientX: number) => {
    if (verified) return;
    draggingRef.current = true;
    startXRef.current = clientX - offset;
    setDragging(true);
  }, [verified, offset]);

  const handleMove = useCallback((clientX: number) => {
    if (!draggingRef.current || verified) return;
    const raw = clientX - startXRef.current;
    const clamped = Math.max(0, Math.min(raw, getMaxOffset()));
    setOffset(clamped);
  }, [verified, getMaxOffset]);

  const handleEnd = useCallback(() => {
    if (!draggingRef.current || verified) return;
    draggingRef.current = false;
    setDragging(false);

    if (Math.abs(offset - targetPos) <= TOLERANCE) {
      setVerified(true);
      setOffset(targetPos);
      onVerified(true);
    } else {
      setOffset(0);
    }
  }, [verified, offset, targetPos, onVerified]);

  // Mouse events
  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    handleStart(e.clientX);
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX);
    const onMouseUp = () => handleEnd();
    if (dragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [dragging, handleMove, handleEnd]);

  // Touch events
  const onTouchStart = (e: React.TouchEvent) => {
    handleStart(e.touches[0].clientX);
  };

  useEffect(() => {
    const onTouchMove = (e: TouchEvent) => handleMove(e.touches[0].clientX);
    const onTouchEnd = () => handleEnd();
    if (dragging) {
      window.addEventListener('touchmove', onTouchMove);
      window.addEventListener('touchend', onTouchEnd);
    }
    return () => {
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [dragging, handleMove, handleEnd]);

  const progressWidth = offset + SLIDER_WIDTH / 2;

  return (
    <div className="space-y-1.5">
      <div className="text-xs text-slate-500 dark:text-slate-400 select-none">
        {verified ? '✓ 验证成功' : '拖动滑块到指定位置完成验证'}
      </div>
      <div
        ref={trackRef}
        className={cn(
          "relative w-full h-11 rounded-lg select-none overflow-hidden",
          verified
            ? "bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700"
            : "bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        )}
      >
        {/* Filled progress */}
        <div
          className={cn(
            "absolute top-0 left-0 h-full transition-colors",
            verified
              ? "bg-emerald-200 dark:bg-emerald-900/50"
              : "bg-cyan-100 dark:bg-cyan-950/40"
          )}
          style={{ width: `${progressWidth}px` }}
        />

        {/* Target zone indicator */}
        {!verified && (
          <div
            className="absolute top-1 bottom-1 w-12 rounded border-2 border-dashed border-cyan-400/60 dark:border-cyan-500/50 bg-cyan-200/30 dark:bg-cyan-800/20"
            style={{ left: `${targetPos}px` }}
          />
        )}

        {/* Hint text */}
        {!verified && offset === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-slate-400 dark:text-slate-500 tracking-wider">
              向右拖动滑块 →
            </span>
          </div>
        )}

        {/* Slider thumb */}
        <div
          onMouseDown={onMouseDown}
          onTouchStart={onTouchStart}
          className={cn(
            "absolute top-0.5 bottom-0.5 rounded-md flex items-center justify-center",
            "transition-shadow duration-150",
            verified
              ? "bg-emerald-500 cursor-default shadow-emerald-500/30 shadow-md"
              : dragging
                ? "bg-cyan-500 cursor-grabbing shadow-cyan-500/30 shadow-lg"
                : "bg-slate-700 dark:bg-cyan-600 cursor-grab shadow-md hover:bg-slate-600 dark:hover:bg-cyan-500"
          )}
          style={{
            width: `${SLIDER_WIDTH}px`,
            left: `${offset}px`,
            transition: dragging || verified ? 'none' : 'left 0.3s ease',
          }}
        >
          {verified ? (
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
