import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[10px] border px-2 py-0.5 text-[13px] font-medium leading-[1.3] transition-colors duration-150',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-[var(--primary)] text-[var(--primary-foreground)]',
        secondary: 'border-transparent bg-[var(--secondary)] text-[var(--secondary-foreground)]',
        tonal: 'border-[#c9dbff] bg-[var(--accent)] text-[var(--accent-foreground)]',
        success: 'border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--success)]',
        warning: 'border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--warning)]',
        destructive: 'border-[var(--destructive-border)] bg-[var(--destructive-soft)] text-[var(--destructive)]',
        outline: 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
);

export interface BadgeProps extends ComponentProps<'span'>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
