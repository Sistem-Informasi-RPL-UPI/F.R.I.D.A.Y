import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import type { ComponentProps, HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/utils';
import { buttonVariants, type ButtonVariant } from './Button';

export const AlertDialog = BaseAlertDialog.Root;
export const AlertDialogTrigger = BaseAlertDialog.Trigger;
export const AlertDialogPortal = BaseAlertDialog.Portal;

export type AlertDialogBackdropProps = ComponentProps<
  typeof BaseAlertDialog.Backdrop
>;

export function AlertDialogBackdrop({
  className,
  ...props
}: AlertDialogBackdropProps) {
  return (
    <BaseAlertDialog.Backdrop
      data-slot="alert-dialog-backdrop"
      className={cn(
        'fixed inset-0 z-50 bg-ink-primary/45 backdrop-blur-[1px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
        className,
      )}
      {...props}
    />
  );
}

export type AlertDialogContentProps = ComponentProps<
  typeof BaseAlertDialog.Popup
>;

export function AlertDialogContent({
  className,
  children,
  ...props
}: AlertDialogContentProps) {
  return (
    <BaseAlertDialog.Portal>
      <AlertDialogBackdrop />
      <BaseAlertDialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
        <BaseAlertDialog.Popup
          data-slot="alert-dialog-content"
          className={cn(
            'relative w-full max-w-md rounded-[var(--radius-lg)] border border-border bg-surface p-6 text-ink-primary shadow-[var(--shadow-lg)] outline-none transition-all duration-200 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
            className,
          )}
          {...props}
        >
          {children}
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Viewport>
    </BaseAlertDialog.Portal>
  );
}

export function AlertDialogHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('flex flex-col gap-2 pb-4', className)}
      {...props}
    />
  );
}

export function AlertDialogFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end sm:gap-3',
        className,
      )}
      {...props}
    />
  );
}

export type AlertDialogTitleProps = ComponentProps<
  typeof BaseAlertDialog.Title
>;

export function AlertDialogTitle({
  className,
  ...props
}: AlertDialogTitleProps) {
  return (
    <BaseAlertDialog.Title
      data-slot="alert-dialog-title"
      className={cn(
        'm-0 font-heading text-[length:var(--text-h6-size)] leading-[var(--text-h6-lh)] font-bold tracking-[-0.02em] text-ink-primary',
        className,
      )}
      {...props}
    />
  );
}

export type AlertDialogDescriptionProps = ComponentProps<
  typeof BaseAlertDialog.Description
>;

export function AlertDialogDescription({
  className,
  ...props
}: AlertDialogDescriptionProps) {
  return (
    <BaseAlertDialog.Description
      data-slot="alert-dialog-description"
      className={cn(
        'm-0 text-[length:var(--text-body-sm-size)] leading-[var(--text-body-sm-lh)] text-ink-secondary',
        className,
      )}
      {...props}
    />
  );
}

export type AlertDialogActionProps = ComponentProps<
  typeof BaseAlertDialog.Close
> & {
  variant?: ButtonVariant;
};

export function AlertDialogAction({
  variant = 'primary',
  className,
  ...props
}: AlertDialogActionProps) {
  return (
    <BaseAlertDialog.Close
      data-slot="alert-dialog-action"
      className={cn(buttonVariants({ variant, size: 'sm' }), className)}
      {...props}
    />
  );
}

export type AlertDialogCancelProps = ComponentProps<
  typeof BaseAlertDialog.Close
>;

export function AlertDialogCancel({
  className,
  ...props
}: AlertDialogCancelProps) {
  return (
    <BaseAlertDialog.Close
      data-slot="alert-dialog-cancel"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        className,
      )}
      {...props}
    />
  );
}
