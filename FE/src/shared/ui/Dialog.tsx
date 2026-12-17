import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import type { ComponentProps, HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/utils';

export const Dialog = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;
export const DialogPortal = BaseDialog.Portal;
export const DialogClose = BaseDialog.Close;

export type DialogBackdropProps = ComponentProps<typeof BaseDialog.Backdrop>;

export function DialogBackdrop({ className, ...props }: DialogBackdropProps) {
  return (
    <BaseDialog.Backdrop
      data-slot="dialog-backdrop"
      className={cn(
        'fixed inset-0 z-50 bg-ink-primary/45 backdrop-blur-[1px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
        className,
      )}
      {...props}
    />
  );
}

export type DialogContentProps = ComponentProps<typeof BaseDialog.Popup> & {
  showCloseButton?: boolean;
  overlayClassName?: string;
};

export function DialogContent({
  className,
  children,
  showCloseButton = true,
  overlayClassName,
  ...props
}: DialogContentProps) {
  return (
    <BaseDialog.Portal>
      <DialogBackdrop className={overlayClassName} />
      <BaseDialog.Viewport
        className={cn(
          'fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto',
          overlayClassName,
        )}
      >
        <BaseDialog.Popup
          data-slot="dialog-content"
          className={cn(
            'relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[var(--radius-lg)] border border-border bg-surface p-6 text-ink-primary shadow-[var(--shadow-lg)] outline-none transition-all duration-200 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
            className,
          )}
          {...props}
        >
          {children}
          {showCloseButton ? (
            <BaseDialog.Close
              aria-label="Tutup dialog"
              className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors hover:bg-primary-tint hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 cursor-pointer"
            >
              <X className="size-4" aria-hidden="true" />
            </BaseDialog.Close>
          ) : null}
        </BaseDialog.Popup>
      </BaseDialog.Viewport>
    </BaseDialog.Portal>
  );
}

export function DialogHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-1.5 pr-8 pb-4', className)}
      {...props}
    />
  );
}

export function DialogFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end sm:gap-3',
        className,
      )}
      {...props}
    />
  );
}

export type DialogTitleProps = ComponentProps<typeof BaseDialog.Title>;

export function DialogTitle({ className, ...props }: DialogTitleProps) {
  return (
    <BaseDialog.Title
      data-slot="dialog-title"
      className={cn(
        'm-0 font-heading text-[length:var(--text-h6-size)] leading-[var(--text-h6-lh)] font-bold tracking-[-0.02em] text-ink-primary',
        className,
      )}
      {...props}
    />
  );
}

export type DialogDescriptionProps = ComponentProps<
  typeof BaseDialog.Description
>;

export function DialogDescription({
  className,
  ...props
}: DialogDescriptionProps) {
  return (
    <BaseDialog.Description
      data-slot="dialog-description"
      className={cn(
        'm-0 text-[length:var(--text-body-sm-size)] leading-[var(--text-body-sm-lh)] text-ink-secondary',
        className,
      )}
      {...props}
    />
  );
}
