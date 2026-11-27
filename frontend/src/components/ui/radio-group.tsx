import type { ComponentProps } from 'react';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cn } from '@/lib/utils';

export function RadioGroup({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn('grid grid-cols-2 gap-2', className)}
      {...props}
    />
  );
}

export function RadioGroupItem({ className, children, ...props }: ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        'group flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--card)] px-3 text-[14px] font-medium text-[var(--muted-foreground)]',
        'transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.985]',
        'hover:border-[var(--border-strong)] hover:text-[var(--foreground)]',
        'data-[state=checked]:border-[var(--primary)] data-[state=checked]:bg-[var(--accent)] data-[state=checked]:text-[var(--accent-foreground)]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}
