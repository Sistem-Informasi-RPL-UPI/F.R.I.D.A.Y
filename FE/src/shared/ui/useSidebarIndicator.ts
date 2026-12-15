import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Tracks `.mhs-sidebar__nav-item--active` inside `<nav>` and updates the
 * persistent sliding indicator element directly via DOM refs (zero extra React
 * re-renders on route change or sidebar resize).
 */
export function useSidebarIndicator(deps: readonly unknown[]) {
  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const hasMeasuredRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  const measure = useCallback((allowAnimation: boolean) => {
    const navEl = navRef.current;
    const indicatorEl = indicatorRef.current;
    if (!navEl || !indicatorEl) return;

    const activeEl = navEl.querySelector<HTMLElement>(
      '.mhs-sidebar__nav-item--active',
    );

    if (!activeEl) {
      indicatorEl.classList.remove('mhs-sidebar__active-indicator--visible');
      return;
    }

    const nextTop = activeEl.offsetTop;
    const nextHeight = activeEl.offsetHeight;
    const shouldAnimate = allowAnimation && hasMeasuredRef.current;
    hasMeasuredRef.current = true;

    indicatorEl.classList.toggle(
      'mhs-sidebar__active-indicator--animated',
      shouldAnimate,
    );
    indicatorEl.style.transform = `translate3d(0, ${nextTop}px, 0)`;
    indicatorEl.style.height = `${nextHeight}px`;
    indicatorEl.classList.add('mhs-sidebar__active-indicator--visible');
  }, []);

  useLayoutEffect(() => {
    measure(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        measure(false);
      });
    });

    observer.observe(navEl);
    return () => {
      observer.disconnect();
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [measure]);

  return { navRef, indicatorRef };
}
