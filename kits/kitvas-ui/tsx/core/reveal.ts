import { type RefObject, useEffect } from 'react';

/**
 * Shows an element with an entrance when it scrolls into view. It stays visible until a person
 * scrolls, so a page shot without scrolling is whole: at the first scroll an element still below
 * the viewport gets `kit-reveal--waiting`, then `kit-reveal--in` once it is seen. Under reduced
 * motion, or when the element already played on load, it does nothing.
 */
export function useRevealOnScroll(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      element.classList.contains('kit-reveal--in') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    let observer: IntersectionObserver | undefined;
    const onScroll = () => {
      if (element.getBoundingClientRect().top <= window.innerHeight) return;
      element.classList.add('kit-reveal--waiting');
      observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) return;
        element.classList.remove('kit-reveal--waiting');
        element.classList.add('kit-reveal--in');
        observer?.disconnect();
      });
      observer.observe(element);
    };
    window.addEventListener('scroll', onScroll, { passive: true, once: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, [ref]);
}
