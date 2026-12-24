import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  GripHorizontal,
  Lightbulb,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { OnboardingTourMode } from './OnboardingContext';
import type { OnboardingStep } from './tourSteps';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface OnboardingTourOverlayProps {
  steps: OnboardingStep[];
  stepIndex: number;
  tourMode: OnboardingTourMode;
  hasPageTour: boolean;
  pageLabel: string | null;
  onChangeMode: (mode: OnboardingTourMode) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
  onGoToStep: (index: number) => void;
}

function getViewportSize() {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

function resolveSelector(
  step: OnboardingStep | undefined,
  isMobile: boolean,
): string | undefined {
  if (!step) return undefined;
  if (isMobile && step.mobileTargetSelector) {
    return step.mobileTargetSelector;
  }
  return step.targetSelector;
}

function measureTarget(
  selector: string | undefined,
  viewportW: number,
  viewportH: number,
  isMobile: boolean,
): TargetRect | null {
  if (!selector || typeof document === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const pad = 6;
  const top = Math.max(pad, Math.min(rect.top, viewportH - 40));
  const left = Math.max(pad, Math.min(rect.left, viewportW - 40));
  const maxAllowedH = isMobile
    ? Math.max(80, Math.floor(viewportH * 0.42))
    : Math.max(120, viewportH - top - 16);
  const width = Math.min(rect.width, viewportW - left - pad);
  const height = Math.min(rect.height, maxAllowedH);

  if (width <= 0 || height <= 0) return null;
  return { top, left, width, height };
}

export function OnboardingTourOverlay({
  steps,
  stepIndex,
  tourMode,
  hasPageTour,
  pageLabel,
  onChangeMode,
  onNext,
  onPrev,
  onClose,
  onGoToStep,
}: OnboardingTourOverlayProps) {
  const step = steps[stepIndex] ?? steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;
  const [viewport, setViewport] = useState(getViewportSize);
  const isMobile = viewport.width < 768;
  const activeSelector = resolveSelector(step, isMobile);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState({ width: 400, height: 360 });
  const [dragPos, setDragPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const [isDragging, setIsDragging] = useState(false);

  const [targetRect, setTargetRect] = useState<TargetRect | null>(() =>
    measureTarget(activeSelector, viewport.width, viewport.height, isMobile),
  );

  // Measure actual rendered card size so clamping never clips bottom/right edges
  useLayoutEffect(() => {
    const node = cardRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCardSize((prev) =>
        Math.abs(prev.width - rect.width) > 2 ||
        Math.abs(prev.height - rect.height) > 2
          ? { width: rect.width, height: rect.height }
          : prev,
      );
    }
  }, [stepIndex, tourMode, isMobile, hasPageTour]);

  // Auto-scroll target into view if out of viewport, then re-measure
  useEffect(() => {
    const update = () => {
      const vp = getViewportSize();
      setViewport(vp);
      const mobile = vp.width < 768;
      const sel = resolveSelector(step, mobile);
      setTargetRect(measureTarget(sel, vp.width, vp.height, mobile));
    };

    if (activeSelector && typeof document !== 'undefined') {
      const el = document.querySelector(activeSelector);
      if (el && typeof el.scrollIntoView === 'function') {
        const rect = el.getBoundingClientRect();
        const outOfView =
          rect.top < 64 ||
          rect.bottom > window.innerHeight - (isMobile ? 260 : 80);
        if (outOfView) {
          el.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        }
      }
    }

    update();
    const timer = window.setTimeout(update, 260);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [activeSelector, isMobile, step]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNext();
      } else if (event.key === 'ArrowLeft' && !isFirst) {
        event.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFirst, onClose, onNext, onPrev]);

  if (!step) return null;

  const margin = 16;
  const cardWidth = Math.min(400, viewport.width - margin * 2);
  const measuredH = Math.min(cardSize.height || 360, viewport.height - margin * 2);

  // Compute auto desktop position with strict clamping using actual card height
  let autoTop = Math.max(margin, (viewport.height - measuredH) / 2);
  let autoLeft = Math.max(margin, (viewport.width - cardWidth) / 2);

  if (!isMobile && targetRect) {
    const gap = 16;
    const spaceRight =
      viewport.width - (targetRect.left + targetRect.width) - gap;
    const spaceLeft = targetRect.left - gap;
    const spaceBelow =
      viewport.height - (targetRect.top + targetRect.height) - gap;
    const spaceAbove = targetRect.top - gap;

    if (spaceRight >= cardWidth + margin) {
      autoLeft = targetRect.left + targetRect.width + gap;
      autoTop = targetRect.top;
    } else if (spaceBelow >= measuredH + margin) {
      autoTop = targetRect.top + targetRect.height + gap;
      autoLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    } else if (spaceAbove >= measuredH + margin) {
      autoTop = targetRect.top - measuredH - gap;
      autoLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    } else if (spaceLeft >= cardWidth + margin) {
      autoLeft = targetRect.left - cardWidth - gap;
      autoTop = targetRect.top;
    } else {
      autoLeft = viewport.width - cardWidth - margin;
      autoTop = viewport.height - measuredH - margin;
    }
  }

  const clampedTop = Math.max(
    margin,
    Math.min(dragPos ? dragPos.top : autoTop, viewport.height - measuredH - margin),
  );
  const clampedLeft = Math.max(
    margin,
    Math.min(dragPos ? dragPos.left : autoLeft, viewport.width - cardWidth - margin),
  );

  const placementClass = isMobile
    ? 'onboarding-card--mobile-sheet'
    : 'onboarding-card--anchored';

  const cardStyle: React.CSSProperties | undefined = isMobile
    ? undefined
    : {
        position: 'fixed',
        top: clampedTop,
        left: clampedLeft,
        width: cardWidth,
      };

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isMobile) return;
    if ((event.target as HTMLElement).closest('button')) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const originLeft = clampedLeft;
    const originTop = clampedTop;
    const rect = cardRef.current?.getBoundingClientRect();
    const currentW = rect?.width ?? cardWidth;
    const currentH = rect?.height ?? measuredH;

    setIsDragging(true);

    const handleMove = (moveEvent: PointerEvent) => {
      const nextLeft = Math.max(
        margin,
        Math.min(
          originLeft + (moveEvent.clientX - startX),
          window.innerWidth - currentW - margin,
        ),
      );
      const nextTop = Math.max(
        margin,
        Math.min(
          originTop + (moveEvent.clientY - startY),
          window.innerHeight - currentH - margin,
        ),
      );
      setDragPos({ top: nextTop, left: nextLeft });
    };

    const handleUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  return (
    <div
      className="onboarding-root"
      role="region"
      aria-label="Panduan Penggunaan Aplikasi"
      data-testid="onboarding-tour"
      data-mobile={isMobile ? 'true' : 'false'}
    >
      {targetRect ? (
        <>
          <div
            className="onboarding-click-catcher"
            aria-hidden="true"
            onClick={onClose}
          />
          <div
            className="onboarding-spotlight"
            data-testid="onboarding-spotlight"
            aria-hidden="true"
            style={{
              top: Math.max(4, targetRect.top - 6),
              left: Math.max(4, targetRect.left - 6),
              width: targetRect.width + 12,
              height: targetRect.height + 12,
            }}
          />
        </>
      ) : (
        <div
          className="onboarding-backdrop"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <div
        ref={cardRef}
        className={`onboarding-card ${placementClass} ${
          isDragging ? 'onboarding-card--dragging' : ''
        }`}
        style={cardStyle}
      >
        {isMobile ? (
          <div className="onboarding-sheet-handle" aria-hidden="true" />
        ) : (
          <div
            className="onboarding-drag-bar"
            onPointerDown={handleDragStart}
            title="Tahan & geser untuk memindahkan pop-up panduan"
            data-testid="onboarding-drag-handle"
          >
            <GripHorizontal size={15} strokeWidth={2} aria-hidden="true" />
            <span>Geser panduan</span>
          </div>
        )}

        {hasPageTour ? (
          <div
            className="onboarding-mode-tabs"
            role="tablist"
            aria-label="Mode panduan"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tourMode === 'page'}
              title={pageLabel ? `Panduan khusus halaman ${pageLabel}` : 'Panduan Halaman Ini'}
              className={`onboarding-mode-tab ${
                tourMode === 'page' ? 'onboarding-mode-tab--active' : ''
              }`}
              onClick={() => onChangeMode('page')}
            >
              <BookOpen size={13} strokeWidth={2} aria-hidden="true" />
              <span>Halaman Ini</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tourMode === 'portal'}
              className={`onboarding-mode-tab ${
                tourMode === 'portal' ? 'onboarding-mode-tab--active' : ''
              }`}
              onClick={() => onChangeMode('portal')}
            >
              <Compass size={13} strokeWidth={2} aria-hidden="true" />
              <span>Pengenalan Portal</span>
            </button>
          </div>
        ) : null}

        <div className="onboarding-card__top">
          <span className="onboarding-card__badge">
            <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
            <span>{step.badge}</span>
          </span>
          <button
            type="button"
            className="onboarding-card__close"
            onClick={onClose}
            aria-label="Tutup panduan"
            title="Lewati panduan (Esc)"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <h3 className="onboarding-card__title">{step.title}</h3>
        <p className="onboarding-card__desc">{step.description}</p>

        {step.tip ? (
          <div className="onboarding-card__tip">
            <Lightbulb size={15} strokeWidth={2} aria-hidden="true" />
            <span>{step.tip}</span>
          </div>
        ) : null}

        <div className="onboarding-card__footer">
          <div className="onboarding-card__progress">
            <span className="onboarding-card__counter">
              Langkah {stepIndex + 1} dari {steps.length}
            </span>
            <div
              className="onboarding-card__dots"
              role="tablist"
              aria-label="Langkah panduan"
            >
              {steps.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === stepIndex}
                  aria-label={`Ke langkah ${idx + 1}: ${item.title}`}
                  className={`onboarding-card__dot ${
                    idx === stepIndex ? 'onboarding-card__dot--active' : ''
                  }`}
                  onClick={() => onGoToStep(idx)}
                />
              ))}
            </div>
          </div>

          <div className="onboarding-card__actions">
            {isFirst ? (
              <button
                type="button"
                className="onboarding-btn onboarding-btn--ghost"
                onClick={onClose}
              >
                Lewati
              </button>
            ) : (
              <button
                type="button"
                className="onboarding-btn onboarding-btn--ghost"
                onClick={onPrev}
              >
                <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
            )}

            <button
              type="button"
              className="onboarding-btn onboarding-btn--primary"
              onClick={onNext}
            >
              {isLast ? (
                <>
                  <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Selesai</span>
                </>
              ) : (
                <>
                  <span>Lanjut</span>
                  <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
