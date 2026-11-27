import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: ComponentProps<'article'>) {
  return <article data-slot="card" className={cn('relative', className)} {...props} />;
}

export function CardSurface({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-surface"
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-header" className={cn('flex items-center justify-between gap-2 px-4 pt-3.5', className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('px-4 pb-4', className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--card)] px-4 py-2.5', className)}
      {...props}
    />
  );
}
