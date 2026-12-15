import { useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';

/** Calm staggered entrance for elements marked with data-reveal; skipped under reduced motion. */
export function usePageEntrance(ref: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    if (!ref.current) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(ref.current!.querySelectorAll('[data-reveal]'), {
        y: 16,
        autoAlpha: 0,
        duration: 0.5,
        ease: 'power2.out',
        stagger: 0.08,
        clearProps: 'all',
      });
    });
    return () => mm.revert();
  }, [ref]);
}
