import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ImageOff,
  Info,
  Link2,
  Loader2,
  Pencil,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { bankTone } from '@/lib/bankTone';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { gsap, MOTION_EASE, NO_PREFERENCE_MOTION_QUERY, useGSAP } from '@/lib/motion';
import { downloadFilename, normalizeImageUrl, stripSpaces } from '@/lib/utils';
import type { QrItem } from '@/types/qr';

interface QrDetailDialogProps {
  item: QrItem | null;
  open: boolean;
  onClose: () => void;
  onEdit: (item: QrItem) => void;
  onDelete: (item: QrItem) => void;
  onCopyText: (text: string, successMessage: string) => Promise<boolean>;
}

interface QrDetailBodyProps {
  item: QrItem;
  onEdit: (item: QrItem) => void;
  onDelete: (item: QrItem) => void;
  onCopyText: (text: string, successMessage: string) => Promise<boolean>;
}

function QrDetailBody({ item, onEdit, onDelete, onCopyText }: QrDetailBodyProps) {
  const contentScopeRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const scanBeamRef = useRef<HTMLSpanElement | null>(null);
  const copyIconRef = useRef<HTMLSpanElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const [imgBroken, setImgBroken] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const imageUrl = normalizeImageUrl(item.qrImage);

  useEffect(() => {
    setImgBroken(false);
    setCopiedAccount(false);
    setCopiedLink(false);
  }, [item.id, imageUrl]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const { contextSafe } = useGSAP({ scope: contentScopeRef });

  // Runs strictly after Radix DialogPortal mounts DOM — GPU y scan beam + inner stagger
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
        gsap.fromTo(
          '[data-detail-item]',
          { y: 6, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.24,
            stagger: 0.035,
            ease: MOTION_EASE.enter,
            clearProps: 'transform,opacity',
          },
        );

        if (scanBeamRef.current && frameRef.current) {
          const height = frameRef.current.clientHeight || 280;
          const tl = gsap.timeline({ delay: 0.08 });
          tl.fromTo(
            scanBeamRef.current,
            { y: Math.round(height * 0.08), opacity: 0 },
            { y: Math.round(height * 0.2), opacity: 0.92, duration: 0.14, ease: 'power1.in' },
          )
            .to(scanBeamRef.current, {
              y: Math.round(height * 0.86),
              opacity: 0.88,
              duration: 0.44,
              ease: MOTION_EASE.glide,
            })
            .to(scanBeamRef.current, {
              y: Math.round(height * 0.94),
              opacity: 0,
              duration: 0.12,
              ease: 'power1.out',
            });
        }
      });
    },
    { scope: contentScopeRef, dependencies: [item.id] },
  );

  const animateCopyPop = contextSafe(() => {
    if (!copyIconRef.current) return;
    const mm = gsap.matchMedia();
    mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
      gsap.fromTo(
        copyIconRef.current,
        { scale: 0.65, opacity: 0.4 },
        { scale: 1, opacity: 1, duration: 0.18, ease: MOTION_EASE.enter, clearProps: 'transform,opacity' },
      );
    });
  });

  const handleCopyAccount = async () => {
    const ok = await onCopyText(stripSpaces(item.accountNumber), 'Đã sao chép số tài khoản.');
    if (!ok) return;
    setCopiedAccount(true);
    animateCopyPop();
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedAccount(false);
      copyTimerRef.current = null;
    }, 1700);
  };

  const handleCopyLink = async () => {
    const ok = await onCopyText(window.location.href, 'Đã sao chép liên kết QR.');
    if (!ok) return;
    setCopiedLink(true);
    if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => {
      setCopiedLink(false);
      shareTimerRef.current = null;
    }, 1700);
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error('Image unavailable');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = downloadFilename(item);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      toast.success('Đã tải ảnh QR gốc về máy.');
    } catch {
      toast.error('Chưa tải được ảnh QR. Bạn thử lại nhé.');
    } finally {
      setDownloading(false);
    }
  };

  const tone = bankTone(item.bank);

  return (
    <div
      ref={contentScopeRef}
      className="grid grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
      {/* Left column: Scan-optimized unmodified QR frame */}
      <div className="flex items-center justify-center border-b border-[var(--border)] p-4 pt-14 md:border-b-0 md:border-r md:p-6" style={{ background: 'linear-gradient(160deg, #eaf1ff, #dbe7ff)' }}>
        <div
          ref={frameRef}
          className="modal-image-frame relative flex h-[min(420px,calc(92dvh-128px))] w-full max-w-[520px] items-center justify-center overflow-hidden rounded-[20px] border border-[var(--border)] bg-white p-3 shadow-[0_1px_3px_rgba(15,27,45,0.06)] sm:p-4 md:h-[min(560px,calc(92dvh-128px))]"
        >
          <span className="qr-corner qr-corner--tl" aria-hidden="true" />
          <span className="qr-corner qr-corner--tr" aria-hidden="true" />
          <span className="qr-corner qr-corner--bl" aria-hidden="true" />
          <span className="qr-corner qr-corner--br" aria-hidden="true" />

          {imgBroken ? (
            <div className="image-error flex flex-col items-center gap-2 px-4 text-center text-[13px] text-[var(--muted-foreground)]">
              <ImageOff className="size-6 text-[var(--muted-foreground)]/70" strokeWidth={1.7} />
              <span>Chưa hiển thị được ảnh QR. Hãy đóng rồi mở lại.</span>
            </div>
          ) : (
            <img
              id="modalQR"
              src={imageUrl}
              alt={`Mã QR chuyển khoản của ${item.owner}, ${item.bank}`}
              onError={() => setImgBroken(true)}
              className="mx-auto h-full w-full object-contain"
            />
          )}

          {!imgBroken && <span ref={scanBeamRef} className="qr-scan-beam" aria-hidden="true" />}
        </div>
      </div>

      {/* Right column: Recipient verification, transfer actions & CRUD controls */}
      <div className="flex flex-col justify-center gap-8 px-5 pb-5 pt-1.5 sm:px-8 sm:pb-8 sm:pt-[14px]">
        <div className="space-y-5">
          <div data-detail-item className="flex min-h-11 flex-wrap items-center gap-2 pr-12 sm:min-h-8 sm:pr-10">
            <Badge variant="tonal" className="gap-1.5">
              {item.type === 'personal' ? (
                <User className="size-3.5" strokeWidth={2} />
              ) : (
                <Users className="size-3.5" strokeWidth={2} />
              )}
              <span>{item.type === 'personal' ? 'Cá nhân' : 'Nhóm'}</span>
            </Badge>
            <Badge id="modalBank" variant="outline" className="border-transparent font-semibold" style={{ backgroundColor: tone.chipBg, color: tone.chipFg }}>
              {item.bank}
            </Badge>
          </div>

          <div data-detail-item>
            <DialogTitle id="modalName" className="text-[22px] leading-[1.25] sm:text-[26px]">
              {item.owner}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Chi tiết mã QR chuyển khoản của {item.owner} tại {item.bank}.
            </DialogDescription>
          </div>

          <div
            data-detail-item
            className="flex flex-col items-stretch gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--background)] px-4 py-4 xl:flex-row xl:items-center xl:justify-between"
          >
            <div className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium text-[var(--muted-foreground)]">
                Số tài khoản
              </span>
              <strong
                id="modalAccount"
                className="mt-1 block break-all font-mono text-[22px] font-semibold leading-tight tracking-[0.02em] lg:text-[26px] text-[var(--foreground)] tabular-nums select-all"
              >
                {item.accountNumber}
              </strong>
            </div>

            <Button
              id="btnCopyModal"
              variant={copiedAccount ? 'tonal' : 'outline'}
              size="sm"
              aria-label="Sao chép số tài khoản"
              onClick={handleCopyAccount}
              className={[
                'h-11 shrink-0 px-4 text-[14px] xl:self-center',
                copiedAccount
                  ? 'border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--success)] hover:bg-[var(--success-soft)]'
                  : '',
              ].join(' ')}
            >
              <span ref={copyIconRef} className="inline-flex items-center justify-center">
                {copiedAccount ? (
                  <Check className="size-4" strokeWidth={2.4} />
                ) : (
                  <Copy className="size-4" strokeWidth={1.9} />
                )}
              </span>
              <span>{copiedAccount ? 'Đã chép' : 'Sao chép'}</span>
            </Button>
          </div>

          <div data-detail-item className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
            <Button
              id="btnDownloadQR"
              onClick={handleDownload}
              disabled={downloading}
              className="h-11 text-[14px]"
            >
              {downloading ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              ) : (
                <Download className="size-4" strokeWidth={2} />
              )}
              <span>Tải ảnh QR gốc</span>
            </Button>

            <Button id="btnShareQR" variant="outline" onClick={handleCopyLink} className="h-11 text-[14px]">
              {copiedLink ? (
                <Check className="size-4 text-[var(--success)]" strokeWidth={2.3} />
              ) : (
                <Link2 className="size-4" strokeWidth={2} />
              )}
              <span>{copiedLink ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}</span>
            </Button>
          </div>
        </div>

        <div data-detail-item className="space-y-4">
          <p className="flex items-center gap-2 text-[14px] leading-[1.5] text-[var(--muted-foreground)]">
            <Info className="size-4 shrink-0 text-[var(--primary)]" strokeWidth={1.8} />
            <span>Đối chiếu tên và số tài khoản với app ngân hàng trước khi chuyển tiền.</span>
          </p>
          <Separator />
          <div className="flex items-center justify-between gap-2">
            <Button
              id="btnEditModal"
              variant="ghost"
              size="sm"
              onClick={() => onEdit(item)}
              className="-ml-3 h-11 text-[14px] text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]"
            >
              <Pencil className="size-4" strokeWidth={2} />
              <span>Sửa thông tin</span>
            </Button>

            <Button
              id="btnDeleteModal"
              variant="destructive-ghost"
              size="sm"
              onClick={() => onDelete(item)}
              className="-mr-3 h-11 text-[14px]"
            >
              <Trash2 className="size-4" strokeWidth={2} />
              <span>Xóa mã</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function QrDetailDialog({
  item,
  open,
  onClose,
  onEdit,
  onDelete,
  onCopyText,
}: QrDetailDialogProps) {
  // Retain last non-null item through Radix's 165ms exit animation
  const [displayItem, setDisplayItem] = useState<QrItem | null>(item);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (item) {
      setDisplayItem(item);
    }
  }, [item]);

  const activeItem = item ?? displayItem;

  return (
    <Dialog open={open && Boolean(item)} onOpenChange={(nextOpen) => { if (!nextOpen) onClose(); }}>
      <DialogContent
        data-testid="qr-detail-dialog"
        closeButtonId="closeModal"
        closeLabel="Đóng chi tiết QR"
        tabIndex={-1}
        onOpenAutoFocus={(event) => {
          const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
          const active = document.activeElement;
          if (active instanceof HTMLElement && active !== document.body && (!target || !target.contains(active))) {
            openerRef.current = active;
          }
          event.preventDefault();
          target?.focus();
        }}
        onCloseAutoFocus={(event) => {
          const opener = openerRef.current;
          openerRef.current = null;
          if (opener && opener.isConnected) {
            event.preventDefault();
            opener.focus();
          }
        }}
        className="max-w-[1080px] p-0"
      >
        {activeItem ? (
          <QrDetailBody
            item={activeItem}
            onEdit={onEdit}
            onDelete={onDelete}
            onCopyText={onCopyText}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
