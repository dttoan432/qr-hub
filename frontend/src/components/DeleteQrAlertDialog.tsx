import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { deleteQr } from '@/lib/api';
import type { QrItem } from '@/types/qr';

interface DeleteQrAlertDialogProps {
  item: QrItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: (item: QrItem) => void;
}

export function DeleteQrAlertDialog({ item, open, onOpenChange, onDeleted }: DeleteQrAlertDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [displayItem, setDisplayItem] = useState<QrItem | null>(item);

  useEffect(() => {
    if (item) {
      setDisplayItem(item);
    }
  }, [item]);

  const activeItem = item ?? displayItem;

  const handleConfirm = async () => {
    if (!item || deleting) return;
    setDeleting(true);
    try {
      await deleteQr(item.id);
      toast.success(`Đã xóa mã QR của ${item.owner}.`);
      onDeleted(item);
      onOpenChange(false);
    } catch {
      toast.error('Không thể xóa mã QR. Vui lòng thử lại.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AlertDialog
      open={open && Boolean(item)}
      onOpenChange={(nextOpen) => {
        if (!deleting) onOpenChange(nextOpen);
      }}
    >
      <AlertDialogContent data-testid="delete-qr-dialog">
        {activeItem ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Xóa mã QR của {activeItem.owner}?</AlertDialogTitle>
              <AlertDialogDescription>
                Mã QR <strong className="font-medium text-[var(--foreground)]">{activeItem.bank}</strong> (
                <span className="font-mono tabular-nums text-[var(--foreground)]">{activeItem.accountNumber}</span>) sẽ
                bị xóa vĩnh viễn khỏi danh bạ.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel data-testid="btn-cancel-delete" disabled={deleting} className="h-11 sm:h-10">
                Hủy
              </AlertDialogCancel>
              <Button
                data-testid="btn-confirm-delete"
                variant="destructive"
                disabled={deleting}
                onClick={() => void handleConfirm()}
                className="h-11 sm:h-10"
              >
                {deleting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                    <span>Đang xóa…</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="size-4" strokeWidth={2} />
                    <span>Xóa mã QR</span>
                  </>
                )}
              </Button>
            </AlertDialogFooter>
          </>
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}
