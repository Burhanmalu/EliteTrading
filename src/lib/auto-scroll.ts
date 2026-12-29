"use client";

import { useEffect, useRef } from "react";

const DEFAULT_HEADER_OFFSET = 84;

function getScrollParent(el: HTMLElement): HTMLElement | null {
  let parent = el.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    const overflowY = style.overflowY;
    if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

export function isElementClearlyInView(
  el: HTMLElement,
  headerOffset = DEFAULT_HEADER_OFFSET
): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return true;
  if (window.getComputedStyle(el).position === "fixed") return true;

  const scrollParent = getScrollParent(el);
  if (scrollParent) {
    const pRect = scrollParent.getBoundingClientRect();
    const visibleInParent =
      rect.top >= pRect.top + 12 &&
      rect.bottom <= pRect.bottom - 12;
    if (!visibleInParent) return false;
  }

  return rect.top >= headerOffset && rect.bottom <= window.innerHeight - 16;
}

export function scrollElementIntoView(
  el: HTMLElement | null | undefined,
  options?: { headerOffset?: number; focus?: boolean }
): void {
  if (!el || typeof window === "undefined") return;
  const headerOffset = options?.headerOffset ?? DEFAULT_HEADER_OFFSET;

  window.requestAnimationFrame(() => {
    if (!el.isConnected) return;

    if (isElementClearlyInView(el, headerOffset)) {
      if (options?.focus && typeof el.focus === "function") {
        el.focus({ preventScroll: true });
      }
      return;
    }

    const scrollParent = getScrollParent(el);
    if (scrollParent) {
      const elRect = el.getBoundingClientRect();
      const pRect = scrollParent.getBoundingClientRect();
      const topPadding = pRect.top <= 10 ? headerOffset : 16;
      const targetTop = scrollParent.scrollTop + (elRect.top - pRect.top) - topPadding;
      scrollParent.scrollTo({
        top: Math.max(0, targetTop),
        behavior: "smooth",
      });

      // Also ensure the modal/drawer itself isn't clipped by the window
      if (pRect.top < headerOffset || pRect.bottom > window.innerHeight) {
        const winTarget = Math.max(0, window.scrollY + pRect.top - headerOffset);
        window.scrollTo({ top: winTarget, behavior: "smooth" });
      }
    } else {
      const rect = el.getBoundingClientRect();
      const targetY = Math.max(0, window.scrollY + rect.top - headerOffset);
      window.scrollTo({
        top: targetY,
        behavior: "smooth",
      });
    }

    if (options?.focus && typeof el.focus === "function") {
      el.focus({ preventScroll: true });
    }
  });
}

export function useAutoScrollRef<T extends HTMLElement = HTMLDivElement>(
  trigger: unknown,
  options?: { headerOffset?: number }
) {
  const ref = useRef<T | null>(null);
  const lastTriggerRef = useRef<unknown>(undefined);

  useEffect(() => {
    const hasValue = Boolean(trigger);
    if (!hasValue) {
      lastTriggerRef.current = trigger;
      return;
    }
    if (lastTriggerRef.current === trigger) return;
    lastTriggerRef.current = trigger;
    scrollElementIntoView(ref.current, options);
  }, [trigger, options]);

  return ref;
}
