import { CheckCircle2, Info, AlertCircle, Loader2 } from 'lucide-react';
import { Toaster as SonnerToaster, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      position="bottom-right"
      duration={3600}
      closeButton={false}
      expand={false}
      visibleToasts={3}
      icons={{
        success: <CheckCircle2 className="size-4 text-[var(--success)]" strokeWidth={2} />,
        error: <AlertCircle className="size-4 text-[var(--destructive)]" strokeWidth={2} />,
        info: <Info className="size-4 text-[var(--primary)]" strokeWidth={2} />,
        loading: <Loader2 className="size-4 animate-spin text-[var(--primary)]" strokeWidth={2} />,
      }}
      toastOptions={{
        classNames: {
          toast:
            'group pointer-events-auto flex items-center gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3.5 py-3 text-[14px] font-medium text-[var(--foreground)] shadow-[var(--shadow-popover)]',
          title: 'text-[14px] font-medium leading-snug text-[var(--foreground)]',
          description: 'text-[13px] text-[var(--muted-foreground)]',
          success: 'border-[var(--success-border)]',
          error: 'border-[var(--destructive-border)]',
        },
      }}
      style={{ zIndex: 100 }}
      {...props}
    />
  );
}
