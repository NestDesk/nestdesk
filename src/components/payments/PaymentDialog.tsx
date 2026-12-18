import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/button";

export function PaymentDialog({ open, onClose, title, description, busy, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  busy?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open, title]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (!busy) onClose();
        }
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-xl backdrop:bg-slate-950/55 sm:inset-0 sm:m-auto sm:max-w-lg sm:rounded-2xl sm:p-6"
    >
      {open && (
        <>
          <header className="mb-5 flex items-start justify-between gap-3">
            <div className="min-w-0 self-center">
              <h2 ref={heading} tabIndex={-1} id={`${id}-title`} className="break-words text-lg font-semibold outline-none">{title}</h2>
              {description && <p id={`${id}-description`} className="mt-1 text-sm text-muted-foreground">{description}</p>}
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Close dialog" disabled={busy} onClick={onClose}>
              <X aria-hidden="true" />
            </Button>
          </header>
          {children}
        </>
      )}
    </dialog>
  );
}
