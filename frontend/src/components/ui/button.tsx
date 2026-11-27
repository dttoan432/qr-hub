import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[14px] font-medium leading-none',
    'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
    'active:scale-[0.985] active:duration-75',
    'disabled:pointer-events-none disabled:opacity-55',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        default:
          'bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] shadow-[0_6px_14px_-6px_rgba(31,94,255,0.6)] hover:-translate-y-px',
        tonal:
          'bg-[var(--accent)] text-[var(--accent-foreground)] border border-[#c9dbff] hover:bg-[#d6e4ff] hover:border-[#a9c6ff]',
        secondary:
          'bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-transparent hover:bg-[#dfe7f3]',
        outline:
          'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] hover:bg-[#f0f4fa] hover:border-[var(--border-strong)]',
        ghost:
          'bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]',
        destructive:
          'bg-[var(--destructive)] text-[var(--destructive-foreground)] hover:bg-[var(--destructive-hover)] shadow-[0_1px_2px_rgba(217,45,58,0.18)]',
        'destructive-ghost':
          'bg-transparent text-[var(--destructive)] hover:bg-[var(--destructive-soft)] hover:text-[var(--destructive-hover)]',
        'destructive-outline':
          'bg-[var(--card)] text-[var(--destructive)] border border-[var(--destructive-border)] hover:bg-[var(--destructive-soft)]',
      },
      size: {
        default: 'h-10 px-4',
        sm: 'h-8.5 px-3 text-[13px]',
        lg: 'h-11 px-5 text-[15px]',
        icon: 'size-9 p-0',
        'icon-sm': 'size-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, type = 'button', ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
