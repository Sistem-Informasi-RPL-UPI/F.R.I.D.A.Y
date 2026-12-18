import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Heading, Text } from '@/shared/ui';

interface DataFallbackProps {
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
  alert?: boolean;
}

export function DataFallback({
  title,
  description,
  children,
  className,
  alert = false,
}: DataFallbackProps) {
  return (
    <div
      data-slot={alert ? 'error-state' : 'empty-state'}
      className={cn(
        'flex flex-col items-center px-4 py-10 text-center',
        className,
      )}
    >
      <div role={alert ? 'alert' : undefined} className="max-w-md">
        <Heading as="h3" size="h6" className="text-balance text-base">
          {title}
        </Heading>
        {description && (
          <Text tone="secondary" size="sm" className="mt-2 text-balance">
            {description}
          </Text>
        )}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
