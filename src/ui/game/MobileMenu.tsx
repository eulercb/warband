/** Keep the walking space clear on touch devices, with an explicit menu fallback. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export default function MobileMenu({
  mobile,
  open,
  setOpen,
  label,
  collapsible = false,
  children,
}: {
  mobile: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  label: string;
  collapsible?: boolean;
  children: ReactNode;
}) {
  const dialogId = useId();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', escape);
    const toggle = toggleRef.current;
    return () => {
      document.removeEventListener('keydown', escape);
      toggle?.focus();
    };
  }, [open, setOpen]);
  if (!mobile) {
    if (!collapsible) return children;
    return (
      <>
        <button
          type="button"
          className="wb-btn wb-btn-ghost wb-desktop-room-toggle"
          aria-expanded={desktopOpen}
          aria-controls={dialogId}
          onClick={() => setDesktopOpen((shown) => !shown)}
        >
          {desktopOpen ? 'Hide menu' : 'Show menu'}
        </button>
        <div id={dialogId} hidden={!desktopOpen} className="wb-desktop-room-menu">
          {desktopOpen ? children : null}
        </div>
      </>
    );
  }
  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        className="wb-btn wb-btn-ghost wb-mobile-menu-toggle"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Close menu' : label}
      </button>
      {open ? (
        <div
          id={dialogId}
          ref={dialogRef}
          className="wb-overlay wb-mobile-menu"
          role="dialog"
          aria-label={label}
        >
          {children}
        </div>
      ) : null}
    </>
  );
}
