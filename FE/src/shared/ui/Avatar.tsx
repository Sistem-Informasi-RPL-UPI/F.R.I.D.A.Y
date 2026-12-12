import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export type AvatarProps = ComponentProps<typeof BaseAvatar.Root> & {
  size?: 'sm' | 'md' | 'lg';
};

const AVATAR_SIZE_CLASSES = {
  sm: 'size-8 text-[length:var(--text-caption-size)]',
  md: 'size-10 text-[length:var(--text-body-sm-size)]',
  lg: 'size-12 text-[length:var(--text-body-md-size)]',
} as const;

export function Avatar({ size = 'md', className, ...props }: AvatarProps) {
  return (
    <BaseAvatar.Root
      data-slot="avatar"
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-[var(--radius-pill)] border border-border bg-primary-soft font-heading font-bold text-primary',
        AVATAR_SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  );
}

export type AvatarImageProps = ComponentProps<typeof BaseAvatar.Image>;

export function AvatarImage({ className, ...props }: AvatarImageProps) {
  return (
    <BaseAvatar.Image
      data-slot="avatar-image"
      className={cn('aspect-square size-full object-cover', className)}
      {...props}
    />
  );
}

export type AvatarFallbackProps = ComponentProps<typeof BaseAvatar.Fallback>;

export function AvatarFallback({ className, ...props }: AvatarFallbackProps) {
  return (
    <BaseAvatar.Fallback
      data-slot="avatar-fallback"
      className={cn(
        'flex size-full items-center justify-center rounded-[var(--radius-pill)] bg-primary-soft font-heading font-bold text-primary',
        className,
      )}
      {...props}
    />
  );
}
