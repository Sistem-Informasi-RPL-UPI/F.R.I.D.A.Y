import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'outline'
  | 'danger'
  | 'destructive'
  | 'ghost'
  | 'link';
export type ButtonSize = 'sm' | 'md' | 'default' | 'lg' | 'icon';
export type ButtonShape = 'rounded' | 'pill';

export const buttonVariants = cva(
  'ds-btn inline-flex items-center justify-center gap-2 font-sans font-semibold border border-transparent cursor-pointer select-none whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 disabled:opacity-55 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active shadow-xs',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary-hover',
        accent: 'bg-accent text-accent-foreground hover:bg-accent-hover',
        outline:
          'bg-surface text-primary border-border-strong hover:bg-neutral',
        danger: 'bg-danger text-ink-inverse hover:opacity-90',
        destructive:
          'bg-destructive text-destructive-foreground hover:opacity-90',
        ghost:
          'bg-transparent text-ink-primary hover:bg-primary-tint hover:text-primary',
        link: 'bg-transparent text-primary underline-offset-4 hover:underline p-0 h-auto border-0',
      },
      size: {
        sm: 'text-[length:var(--text-body-sm-size)] px-3 py-2 min-h-9',
        md: 'text-[length:var(--text-body-md-size)] px-6 py-3 min-h-11',
        default: 'text-[length:var(--text-body-md-size)] px-6 py-3 min-h-11',
        lg: 'text-[length:var(--text-body-md-size)] px-8 py-4 min-h-12',
        icon: 'size-10 p-0',
      },
      shape: {
        rounded: 'rounded-[var(--radius-md)]',
        pill: 'ds-btn--pill rounded-[var(--radius-pill)]',
      },
      fullWidth: {
        true: 'ds-btn--full w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      shape: 'rounded',
      fullWidth: false,
    },
  },
);

export interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  fullWidth?: boolean;
  isLoading?: boolean;
  children?: ReactNode;
}

const LEGACY_VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'ds-btn--primary',
  secondary: 'ds-btn--secondary',
  accent: 'ds-btn--accent',
  outline: 'ds-btn--outline',
  danger: 'ds-btn--danger',
  destructive: 'ds-btn--danger',
  ghost: 'ds-btn--ghost',
  link: 'ds-btn--link',
};

const LEGACY_SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'ds-btn--sm',
  md: 'ds-btn--md',
  default: 'ds-btn--md',
  lg: 'ds-btn--lg',
  icon: 'ds-btn--icon',
};

export function Button({
  variant = 'primary',
  size = 'md',
  shape = 'rounded',
  fullWidth = false,
  isLoading = false,
  disabled,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      data-slot="button"
      className={cn(
        LEGACY_VARIANT_CLASS[variant],
        LEGACY_SIZE_CLASS[size],
        buttonVariants({ variant, size, shape, fullWidth }),
        className,
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
