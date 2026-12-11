import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui';

export interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}

export function FormSection({
  title,
  description,
  children,
  className,
  actions,
}: FormSectionProps) {
  return (
    <Card data-slot="form-section" className={cn('p-6', className)}>
      <CardHeader className="border-b border-border pb-4 mb-5">
        <div>
          <CardTitle>{title}</CardTitle>
          {description ? (
            <CardDescription className="mt-1">{description}</CardDescription>
          ) : null}
        </div>
        {actions ? (
          <div className="flex items-center gap-2">{actions}</div>
        ) : null}
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {children}
      </CardContent>
    </Card>
  );
}
