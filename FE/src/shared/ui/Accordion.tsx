import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export type AccordionProps = ComponentProps<typeof BaseAccordion.Root>;

export function Accordion({ className, ...props }: AccordionProps) {
  return (
    <BaseAccordion.Root
      data-slot="accordion"
      className={cn(
        'flex w-full flex-col divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface',
        className,
      )}
      {...props}
    />
  );
}

export type AccordionItemProps = ComponentProps<typeof BaseAccordion.Item>;

export function AccordionItem({ className, ...props }: AccordionItemProps) {
  return (
    <BaseAccordion.Item
      data-slot="accordion-item"
      className={cn('px-4', className)}
      {...props}
    />
  );
}

export type AccordionTriggerProps = ComponentProps<
  typeof BaseAccordion.Trigger
>;

export function AccordionTrigger({
  className,
  children,
  ...props
}: AccordionTriggerProps) {
  return (
    <BaseAccordion.Header className="m-0 flex">
      <BaseAccordion.Trigger
        data-slot="accordion-trigger"
        className={cn(
          'group flex flex-1 items-center justify-between gap-4 py-4 text-left font-sans text-[length:var(--text-body-md-size)] font-semibold text-ink-primary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 cursor-pointer',
          className,
        )}
        {...props}
      >
        <span>{children}</span>
        <ChevronDown
          className="size-4 shrink-0 text-ink-muted transition-transform duration-200 group-data-[panel-open]:rotate-180 group-data-[panel-open]:text-primary"
          aria-hidden="true"
        />
      </BaseAccordion.Trigger>
    </BaseAccordion.Header>
  );
}

export type AccordionContentProps = ComponentProps<typeof BaseAccordion.Panel>;

export function AccordionContent({
  className,
  children,
  ...props
}: AccordionContentProps) {
  return (
    <BaseAccordion.Panel
      data-slot="accordion-content"
      className={cn(
        'overflow-hidden pb-4 text-[length:var(--text-body-sm-size)] leading-[var(--text-body-sm-lh)] text-ink-secondary',
        className,
      )}
      {...props}
    >
      {children}
    </BaseAccordion.Panel>
  );
}
