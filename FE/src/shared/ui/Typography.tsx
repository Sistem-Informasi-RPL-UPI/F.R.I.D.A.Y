import { cva } from 'class-variance-authority';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

const headingVariants = cva(
  'font-heading font-bold tracking-[-0.02em] text-ink-primary m-0',
  {
    variants: {
      level: {
        h1: 'text-[length:var(--text-h1-size)] leading-[var(--text-h1-lh)]',
        h2: 'text-[length:var(--text-h2-size)] leading-[var(--text-h2-lh)]',
        h3: 'text-[length:var(--text-h3-size)] leading-[var(--text-h3-lh)]',
        h4: 'text-[length:var(--text-h4-size)] leading-[var(--text-h4-lh)]',
        h5: 'text-[length:var(--text-h5-size)] leading-[var(--text-h5-lh)]',
        h6: 'text-[length:var(--text-h6-size)] leading-[var(--text-h6-lh)]',
      },
    },
    defaultVariants: {
      level: 'h2',
    },
  },
);

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: HeadingLevel;
  size?: HeadingLevel;
  children: ReactNode;
}

export function Heading({
  as = 'h2',
  size,
  className,
  children,
  ...props
}: HeadingProps) {
  const Tag = as;
  const resolvedLevel = size ?? as;

  return (
    <Tag
      data-slot="heading"
      className={cn(headingVariants({ level: resolvedLevel }), className)}
      {...props}
    >
      {children}
    </Tag>
  );
}

const textVariants = cva('font-sans m-0', {
  variants: {
    size: {
      lg: 'text-[length:var(--text-body-lg-size)] leading-[var(--text-body-lg-lh)]',
      md: 'text-[length:var(--text-body-md-size)] leading-[var(--text-body-md-lh)]',
      sm: 'text-[length:var(--text-body-sm-size)] leading-[var(--text-body-sm-lh)]',
    },
    tone: {
      primary: 'text-ink-primary',
      secondary: 'text-ink-secondary',
      muted: 'text-ink-muted',
    },
  },
  defaultVariants: {
    size: 'md',
    tone: 'primary',
  },
});

export interface TextProps extends HTMLAttributes<HTMLParagraphElement> {
  size?: 'lg' | 'md' | 'sm';
  tone?: 'primary' | 'secondary' | 'muted';
  as?: 'p' | 'span' | 'div';
  children: ReactNode;
}

export function Text({
  size = 'md',
  tone = 'primary',
  as = 'p',
  className,
  children,
  ...props
}: TextProps) {
  const Tag = as;
  return (
    <Tag
      data-slot="text"
      className={cn(textVariants({ size, tone }), className)}
      {...props}
    >
      {children}
    </Tag>
  );
}

export interface CodeProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Code({ className, children, ...props }: CodeProps) {
  return (
    <code
      data-slot="code"
      className={cn(
        'inline-flex items-center rounded-[var(--radius-sm)] border border-border bg-surface-muted px-2 py-0.5 font-mono text-[length:var(--text-body-sm-size)] font-medium text-ink-primary tabular-nums',
        className,
      )}
      {...props}
    >
      {children}
    </code>
  );
}
