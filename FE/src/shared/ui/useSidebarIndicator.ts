import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface SidebarIndicatorStyle {
  top: number;
  height: number;
  visible: boolean;
  animated: boolean;
}

/**
 * Tracks the currently active `.mhs-sidebar__nav-item--active` inside a sidebar `<nav>`
 * so a single persistent pill indicator can glide smoothly with GPU transforms.
 */
export function useSidebarIndicator(deps: readonly unknown[]) {
  const navRef = useRef<HTMLElement | null>(null);
  const hasMeasuredRef = useRef(false);
  const [indicator, setIndicator] = useState<SidebarIndicatorStyle>({
    top: 0,
    height: 0,
    visible: false,
    animated: false,
  });

  const measure = useCallback((allowAnimation: boolean) => {
    const navEl = navRef.current;
    if (!navEl) return;

    const activeEl = navEl.querySelector<HTMLElement>(
      '.mhs-sidebar__nav-item--active',
    );

    if (!activeEl) {
      setIndicator((prev) =>
        prev.visible ? { ...prev, visible: false } : prev,
      );
      return;
    }

    const navRect = navEl.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const nextTop = Math.round(activeRect.top - navRect.top + navEl.scrollTop);
    const nextHeight = Math.round(activeRect.height);

    const shouldAnimate = allowAnimation && hasMeasuredRef.current;
    hasMeasuredRef.current = true;

    setIndicator((prev) => {
      if (
        prev.top === nextTop &&
        prev.height === nextHeight &&
        prev.visible &&
        prev.animated === shouldAnimate
      ) {
        return prev;
      }
      return {
        top: nextTop,
        height: nextHeight,
        visible: true,
        animated: shouldAnimate,
      };
    });
  }, []);

  useLayoutEffect(() => {
    measure(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      measure(false);
    });
    observer.observe(navEl);
    return () => observer.disconnect();
  }, [measure]);

  return { navRef, indicator };
}
