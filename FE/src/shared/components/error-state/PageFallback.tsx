import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, Heading, Text } from '@/shared/ui';

interface PageFallbackProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  children?: ReactNode;
  embedded?: boolean;
}

export function PageFallback({
  icon: Icon,
  title,
  description,
  children,
  embedded = false,
}: PageFallbackProps) {
  const Container = embedded ? 'section' : 'main';

  return (
    <Container className="page-fallback">
      <Card className="flex w-full max-w-[29rem] flex-col items-center px-5 py-8 text-center sm:px-9 sm:py-10">
        <div className="mb-5 grid size-16 place-items-center rounded-full bg-primary-soft text-primary">
          <Icon size={32} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div role="alert">
          <Heading
            as={embedded ? 'h2' : 'h1'}
            size="h5"
            className="text-balance leading-tight max-sm:text-[length:var(--text-h6-size)]"
          >
            {title}
          </Heading>
          {description && (
            <Text tone="secondary" className="mt-3 text-balance">
              {description}
            </Text>
          )}
        </div>
        {children && (
          <div className="mt-6 flex w-full flex-wrap justify-center gap-3 max-sm:[&>.ds-btn]:w-full">
            {children}
          </div>
        )}
      </Card>
    </Container>
  );
}
