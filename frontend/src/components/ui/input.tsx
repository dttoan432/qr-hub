import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        'flex h-11 w-full rounded-[14px] border border-[var(--input)] bg-[var(--card)] px-3 py-2 text-[14px] text-[var(--foreground)]',
        'placeholder:text-[var(--muted-foreground)]',
        'transition-[border-color,box-shadow] duration-150',
        'hover:border-[var(--border-strong)]',
        'focus-visible:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--ring)]',
        'aria-[invalid=true]:border-[var(--destructive)] aria-[invalid=true]:focus-visible:outline-[var(--destructive)]',
        'disabled:cursor-not-allowed disabled:bg-[var(--secondary)] disabled:opacity-65',
        className,
      )}
      {...props}
    />
  );
}
