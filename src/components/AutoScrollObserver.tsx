"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { scrollElementIntoView } from "@/lib/auto-scroll";

const NOTICE_SELECTOR = '[data-auto-scroll="true"], [role="alert"]';

export function AutoScrollObserver() {
  const pathname = usePathname();
  const readyAtRef = useRef<number>(0);
  const lastSeenMapRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());

  useEffect(() => {
    // Ignore initial mount / route transition elements to prevent unwanted jumps
    readyAtRef.current = Date.now() + 350;
  }, [pathname]);

  useEffect(() => {
    let invalidScrollPending = false;

    const handleInvalid = (e: Event) => {
      if (invalidScrollPending) return;
      const target = e.target;
      if (target instanceof HTMLElement) {
        invalidScrollPending = true;
        scrollElementIntoView(target, { focus: true });
        setTimeout(() => {
          invalidScrollPending = false;
        }, 250);
      }
    };

    document.addEventListener("invalid", handleInvalid, true);

    const checkAndScroll = (node: HTMLElement) => {
      if (Date.now() < readyAtRef.current) return;
      const text = (node.textContent || "").trim();
      if (!text) return;
      if (lastSeenMapRef.current.get(node) === text) return;
      lastSeenMapRef.current.set(node, text);
      scrollElementIntoView(node);
    };

    const observer = new MutationObserver((mutations) => {
      let newestTarget: HTMLElement | null = null;

      for (const mut of mutations) {
        if (mut.type === "childList") {
          for (const added of mut.addedNodes) {
            if (!(added instanceof HTMLElement)) continue;
            if (added.matches(NOTICE_SELECTOR)) {
              newestTarget = added;
            } else {
              const nested = added.querySelectorAll<HTMLElement>(NOTICE_SELECTOR);
              if (nested.length > 0) {
                newestTarget = nested[nested.length - 1];
              }
            }
          }
        }
        if (mut.target instanceof HTMLElement) {
          const noticeAncestor = mut.target.closest<HTMLElement>(NOTICE_SELECTOR);
          if (noticeAncestor) {
            newestTarget = noticeAncestor;
          }
        }
      }

      if (newestTarget) {
        checkAndScroll(newestTarget);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      document.removeEventListener("invalid", handleInvalid, true);
      observer.disconnect();
    };
  }, []);

  return null;
}
