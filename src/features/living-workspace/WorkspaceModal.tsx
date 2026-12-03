import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

const tabStops = 'button, a[href], input, select, textarea, summary, [tabindex]';

export function WorkspaceModal({ label, dismiss, returnFocusTo, focusStep, disconnected, children }: {
  label: string;
  dismiss?: () => void;
  returnFocusTo: HTMLElement | null;
  focusStep: string;
  disconnected?: boolean;
  children: ReactNode;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const step = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      dialog.close();
      if (returnFocusTo?.isConnected) returnFocusTo.focus({ preventScroll: true });
    };
  }, [returnFocusTo]);

  useLayoutEffect(() => {
    const target = step.current;
    if (target) {
      target.scrollTop = 0;
      target.focus({ preventScroll: true });
    }
  }, [focusStep]);

  function keepFocusInside(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(tabStops))
      .filter(element => element.tabIndex >= 0 && !element.matches(':disabled, input[type="hidden"]') &&
        !element.closest('[inert], [aria-hidden="true"]') && element.getClientRects().length &&
        getComputedStyle(element).visibility === 'visible');
    const current = controls.indexOf(document.activeElement as HTMLElement);
    const edge = event.shiftKey ? 0 : controls.length - 1;
    if (current !== -1 && current !== edge) return;
    event.preventDefault();
    (controls[event.shiftKey ? controls.length - 1 : 0] ?? step.current)?.focus();
  }

  return (
    <dialog
      ref={modal}
      aria-label={label}
      aria-modal="true"
      data-gate-d-identity-not-connected={disconnected || undefined}
      onCancel={event => { event.preventDefault(); dismiss?.(); }}
      onKeyDown={keepFocusInside}
      className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-[780px] overflow-hidden rounded-2xl border border-cream-200 bg-white p-0 text-forest-900 shadow-2xl backdrop:bg-forest-950/50"
    >
      <div ref={step} tabIndex={-1} className="max-h-[calc(100dvh-1rem)] overflow-y-auto outline-none">
        {children}
      </div>
    </dialog>
  );
}
