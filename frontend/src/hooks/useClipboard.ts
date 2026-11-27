import { useCallback } from 'react';
import { toast } from 'sonner';

const CLIPBOARD_ERROR_MSG = 'Không thể sao chép. Hãy sao chép thủ công số tài khoản hoặc URL.';

export function useClipboard() {
  const copyText = useCallback(async (text: string, successMessage: string): Promise<boolean> => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
      return true;
    } catch {
      // Fallback works on HTTP origins and inside Radix FocusScope dialogs.
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('aria-label', 'Nội dung sao chép');
      textarea.setAttribute('readonly', '');
      textarea.style.cssText =
        'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';

      const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const openDialog = document.querySelector<HTMLElement>('[role="dialog"][data-state="open"]');
      const mountTarget = openDialog ?? document.body;

      mountTarget.appendChild(textarea);
      textarea.focus({ preventScroll: true });
      textarea.select();

      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }

      textarea.remove();
      previousFocus?.focus({ preventScroll: true });

      if (copied) {
        toast.success(successMessage);
      } else {
        toast.error(CLIPBOARD_ERROR_MSG);
      }
      return copied;
    }
  }, []);

  return { copyText };
}
