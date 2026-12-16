import {
  CircleCheck,
  Info,
  Loader2,
  OctagonX,
  TriangleAlert,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

export type { ToasterProps };

export function Toaster({
  position = 'top-right',
  richColors = true,
  closeButton = true,
  style,
  toastOptions,
  icons,
  ...props
}: ToasterProps) {
  return (
    <Sonner
      position={position}
      richColors={richColors}
      closeButton={closeButton}
      className="toaster group font-sans"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius-md)',
          ...style,
        } as CSSProperties
      }
      icons={{
        success: <CircleCheck className="size-4" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4" />,
        error: <OctagonX className="size-4" />,
        loading: <Loader2 className="size-4 animate-spin" />,
        ...icons,
      }}
      toastOptions={{
        ...toastOptions,
        classNames: {
          toast:
            'group toast pointer-events-auto font-sans rounded-[var(--radius-md)] border border-border shadow-[var(--shadow-md)]',
          title: 'font-heading font-semibold text-sm',
          description: 'text-xs leading-relaxed',
          closeButton:
            'border-border bg-surface text-ink-muted hover:text-ink-primary',
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  );
}
