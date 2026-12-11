import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { cva } from 'class-variance-authority';
import { X } from 'lucide-react';
import type { ComponentProps, HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/utils';

export const Sheet = BaseDialog.Root;
export const SheetTrigger = BaseDialog.Trigger;
export const SheetClose = BaseDialog.Close;

const sheetContentVariants = cva(
  'fixed z-50 flex flex-col gap-4 border-border bg-surface p-6 text-ink-primary shadow-lg outline-none transition-transform duration-200',
  {
    variants: {
      side: {
        right:
          'inset-y-0 right-0 h-full w-full max-w-sm border-l data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full',
        left: 'inset-y-0 left-0 h-full w-full max-w-sm border-r data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full',
        top: 'inset-x-0 top-0 w-full border-b data-[starting-style]:-translate-y-full data-[ending-style]:-translate-y-full',
        bottom:
          'inset-x-0 bottom-0 w-full border-t data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full',
      },
    },
    defaultVariants: {
      side: 'right',
    },
  },
);

export type SheetSide = 'left' | 'right' | 'top' | 'bottom';

export type SheetContentProps = ComponentProps<typeof BaseDialog.Popup> & {
  side?: SheetSide;
  showCloseButton?: boolean;
};

export function SheetContent({
  side = 'right',
  showCloseButton = true,
  className,
  children,
  ...props
}: SheetContentProps) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-ink-primary/45 backdrop-blur-[1px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDialog.Popup
        data-slot="sheet-content"
        className={cn(sheetContentVariants({ side }), className)}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <BaseDialog.Close
            aria-label="Tutup panel"
            className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors hover:bg-primary-tint hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 cursor-pointer"
          >
            <X className="size-4" aria-hidden="true" />
          </BaseDialog.Close>
        ) : null}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

export function SheetHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex flex-col gap-1.5 pr-8', className)}
      {...props}
    />
  );
}

export function SheetFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        'mt-auto flex flex-col gap-2 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  );
}

export type SheetTitleProps = ComponentProps<typeof BaseDialog.Title>;

export function SheetTitle({ className, ...props }: SheetTitleProps) {
  return (
    <BaseDialog.Title
      data-slot="sheet-title"
      className={cn(
        'm-0 font-heading text-[length:var(--text-h6-size)] font-bold text-ink-primary',
        className,
      )}
      {...props}
    />
  );
}

export type SheetDescriptionProps = ComponentProps<
  typeof BaseDialog.Description
>;

export function SheetDescription({
  className,
  ...props
}: SheetDescriptionProps) {
  return (
    <BaseDialog.Description
      data-slot="sheet-description"
      className={cn(
        'm-0 text-[length:var(--text-body-sm-size)] text-ink-secondary',
        className,
      )}
      {...props}
    />
  );
}
