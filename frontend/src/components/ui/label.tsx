import type { ComponentProps } from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cn } from '@/lib/utils';

export function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'inline-flex items-center gap-1.5 text-[13px] font-medium leading-[1.35] text-[var(--foreground)] select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-65',
        className,
      )}
      {...props}
    />
  );
}
