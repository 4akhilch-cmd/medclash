// Shared hook for every popover, dropdown, disclosure, and menu:
// outside tap/click closes, Escape closes and returns focus, and opening one closes peers.
import { useCallback, useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';

export interface DismissableEntry {
  id: symbol;
  contains: (target: EventTarget | null) => boolean;
  getElement: () => HTMLElement | null;
  close: (restoreFocus: boolean) => void;
}

const openStack = new Map<symbol, DismissableEntry>();
let listenersBound = false;

function onDocPointerDown(e: PointerEvent): void {
  handleOutsidePointer(e.target);
}

function onDocKeyDown(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  const openDialog = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[role="dialog"]') : null;
  if (openDialog) {
    const top = [...openStack.values()].at(-1);
    if (!top || !openDialog.contains(top.getElement())) return;
  }
  if (dismissTopByEscape()) {
    e.preventDefault();
  }
}

function syncGlobalListeners(): void {
  if (typeof document === 'undefined') return;
  if (openStack.size > 0 && !listenersBound) {
    document.addEventListener('pointerdown', onDocPointerDown, true);
    document.addEventListener('keydown', onDocKeyDown, true);
    listenersBound = true;
  } else if (openStack.size === 0 && listenersBound) {
    document.removeEventListener('pointerdown', onDocPointerDown, true);
    document.removeEventListener('keydown', onDocKeyDown, true);
    listenersBound = false;
  }
}

export function closeOtherDismissables(exceptId: symbol, myEl: HTMLElement | null): void {
  for (const [id, entry] of [...openStack.entries()]) {
    if (id === exceptId) continue;
    const otherEl = entry.getElement();
    if (myEl && otherEl && otherEl.contains(myEl)) continue;
    openStack.delete(id);
    entry.close(false);
  }
  syncGlobalListeners();
}

export function closeAllDismissables(): void {
  for (const [id, entry] of [...openStack.entries()]) {
    openStack.delete(id);
    entry.close(false);
  }
  syncGlobalListeners();
}

export function registerDismissable(entry: DismissableEntry, evictOthers = true): void {
  if (evictOthers) closeOtherDismissables(entry.id, entry.getElement());
  openStack.delete(entry.id);
  openStack.set(entry.id, entry);
  syncGlobalListeners();
}

export function unregisterDismissable(id: symbol): void {
  openStack.delete(id);
  syncGlobalListeners();
}

export function handleOutsidePointer(target: EventTarget | null): void {
  if (typeof Element !== 'undefined' && target instanceof Element && target.closest('[data-testid="spotlight-tour"]')) {
    return;
  }
  for (const [id, entry] of [...openStack.entries()]) {
    if (!entry.contains(target)) {
      openStack.delete(id);
      entry.close(false);
    }
  }
  syncGlobalListeners();
}

export function dismissTopByEscape(): boolean {
  const entries = [...openStack.values()];
  const top = entries[entries.length - 1];
  if (!top) return false;
  openStack.delete(top.id);
  syncGlobalListeners();
  top.close(true);
  return true;
}

export function openDismissableCount(): number {
  return openStack.size;
}

export function resetDismissableRegistry(): void {
  openStack.clear();
  syncGlobalListeners();
}

export interface UseDismissableOptions {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** External trigger CSS selector (ignored on outside click; receives focus on Escape). */
  triggerSelector?: string;
  /** Optional scroll container whose scroll events dismiss the popover. */
  scrollContainerRef?: RefObject<HTMLElement | null>;
}

function resolveTriggerEl(
  triggerRef: RefObject<HTMLElement | null>,
  triggerSelector?: string
): HTMLElement | null {
  if (triggerRef.current) return triggerRef.current;
  if (triggerSelector && typeof document !== 'undefined') {
    return document.querySelector<HTMLElement>(triggerSelector);
  }
  return null;
}

function targetIsInside(
  target: EventTarget | null,
  container: HTMLElement | null,
  trigger: HTMLElement | null
): boolean {
  if (!target || typeof Node === 'undefined' || !(target instanceof Node)) return false;
  return Boolean(container?.contains(target) || trigger?.contains(target));
}

function useScrollDismiss(
  isOpen: boolean,
  scrollContainerRef: RefObject<HTMLElement | null> | undefined,
  onClose: () => void
): void {
  useEffect(() => {
    const scroller = scrollContainerRef?.current;
    if (!isOpen || !scroller) return;
    const onScroll = () => onClose();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [isOpen, scrollContainerRef, onClose]);
}

function useDismissableRegistration(
  id: symbol,
  isOpen: boolean,
  defaultOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  triggerRef: RefObject<HTMLElement | null>,
  triggerSelector: string | undefined,
  close: (restoreFocus: boolean) => void
): void {
  const skipFirstEvict = useRef(defaultOpen);
  useEffect(() => {
    if (!isOpen) {
      skipFirstEvict.current = false;
      unregisterDismissable(id);
      return;
    }
    const evict = !skipFirstEvict.current;
    skipFirstEvict.current = false;
    registerDismissable(
      {
        id,
        getElement: () => containerRef.current,
        contains: (target) =>
          targetIsInside(target, containerRef.current, resolveTriggerEl(triggerRef, triggerSelector)),
        close,
      },
      evict
    );
    return () => unregisterDismissable(id);
  }, [id, isOpen, containerRef, triggerRef, triggerSelector, close]);
}

export function useDismissable<
  T extends HTMLElement = HTMLElement,
  B extends HTMLElement = HTMLElement,
>(options: UseDismissableOptions = {}) {
  const { open: controlled, defaultOpen = false, onOpenChange, triggerSelector, scrollContainerRef } = options;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [id] = useState(() => Symbol('dismissable'));
  const isOpen = controlled !== undefined ? controlled : internalOpen;
  const containerRef = useRef<T | null>(null);
  const triggerRef = useRef<B | null>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const setOpen = useCallback(
    (next: boolean) => {
      if (controlled === undefined) setInternalOpen(next);
      onOpenChangeRef.current?.(next);
    },
    [controlled]
  );

  const close = useCallback(
    (restoreFocus = false) => {
      setOpen(false);
      if (restoreFocus) {
        const focusEl = resolveTriggerEl(triggerRef, triggerSelector);
        requestAnimationFrame(() => focusEl?.focus());
      }
    },
    [setOpen, triggerSelector]
  );

  const setContainer = useCallback((el: T | null) => {
    containerRef.current = el;
  }, []);
  const setTrigger = useCallback((el: B | null) => {
    triggerRef.current = el;
  }, []);
  const focusTrigger = useCallback(() => {
    triggerRef.current?.focus();
  }, []);

  const toggle = useCallback(() => setOpen(!isOpen), [isOpen, setOpen]);
  const onSummaryClick = useCallback((e: MouseEvent<B>) => {
    e.preventDefault();
    toggle();
  }, [toggle]);

  useDismissableRegistration(id, isOpen, defaultOpen, containerRef, triggerRef, triggerSelector, close);
  useScrollDismiss(isOpen, scrollContainerRef, useCallback(() => close(false), [close]));

  return {
    isOpen,
    setOpen,
    open: useCallback(() => setOpen(true), [setOpen]),
    close,
    toggle,
    focusTrigger,
    setContainer,
    setTrigger,
    summaryProps: { ref: setTrigger, 'aria-expanded': isOpen, onClick: onSummaryClick },
    triggerProps: { ref: setTrigger, 'aria-expanded': isOpen, onClick: toggle },
  };
}
