import type { ComponentProps } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;

export function DialogOverlay({ className, ...props }: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'qrhub-overlay fixed inset-0 z-50 bg-[#0a1426]/45 backdrop-blur-[3px]',
        className,
      )}
      {...props}
    />
  );
}

interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  showCloseButton?: boolean;
  closeButtonId?: string;
  closeLabel?: string;
}

export function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeButtonId,
  closeLabel = 'Đóng hộp thoại',
  onPointerDownOutside,
  onInteractOutside,
  ...props
}: DialogContentProps) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onPointerDownOutside={(event) => {
          const target = event.target as HTMLElement | null;
          if (
            target?.closest(
              '[data-sonner-toast], [data-slot="alert-dialog-content"], [data-slot="alert-dialog-overlay"]',
            )
          ) {
            event.preventDefault();
            return;
          }
          onPointerDownOutside?.(event);
        }}
        onInteractOutside={(event) => {
          const target = event.target as HTMLElement | null;
          if (
            target?.closest(
              '[data-sonner-toast], [data-slot="alert-dialog-content"], [data-slot="alert-dialog-overlay"]',
            )
          ) {
            event.preventDefault();
            return;
          }
          onInteractOutside?.(event);
        }}
        className={cn(
          'qrhub-dialog fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-24px)] sm:w-[calc(100%-40px)] max-w-[780px] max-h-[92dvh] overflow-y-auto overflow-x-hidden thin-scrollbar',
          'rounded-[24px] border border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)] shadow-[var(--shadow-dialog)]',
          'focus:outline-none',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            id={closeButtonId}
            aria-label={closeLabel}
            className="absolute right-1.5 top-1.5 z-10 inline-flex size-11 items-center justify-center rounded-[10px] text-[var(--muted-foreground)] transition-colors duration-150 hover:bg-[var(--secondary)] hover:text-[var(--foreground)] active:scale-[0.96] sm:right-3.5 sm:top-3.5 sm:size-8"
          >
            <X className="size-4" strokeWidth={2} />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="dialog-header" className={cn('flex flex-col gap-1', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-[20px] font-semibold leading-[1.3] tracking-[-0.02em] text-[var(--foreground)]', className)}
      {...props}
    />
  );
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-[14px] leading-[1.45] text-[var(--muted-foreground)]', className)}
      {...props}
    />
  );
}
