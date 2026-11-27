import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardFooter, CardHeader, CardSurface } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { gsap, MOTION_EASE, NO_PREFERENCE_MOTION_QUERY, useGSAP } from '@/lib/motion';
import { bankTone } from '@/lib/bankTone';
import { normalizeImageUrl, stripSpaces } from '@/lib/utils';
import type { QrItem } from '@/types/qr';

interface QrCardProps {
  item: QrItem;
  isHighlighted: boolean;
  onOpen: (item: QrItem) => void;
  onEdit: (item: QrItem) => void;
  onDelete: (item: QrItem) => void;
  onCopyAccount: (accountText: string) => Promise<boolean>;
}

export function QrCard({ item, isHighlighted, onOpen, onEdit, onDelete, onCopyAccount }: QrCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const copyIconRef = useRef<HTMLSpanElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const [copied, setCopied] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);

  const imageUrl = normalizeImageUrl(item.qrImage);
  const tone = bankTone(item.bank);

  // Reset broken-image flag if qrImage updates (e.g. after Edit)
  useEffect(() => {
    setImgBroken(false);
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const { contextSafe } = useGSAP({ scope: cardRef });

  // Newly created or edited card confirmation pulse
  useGSAP(
    () => {
      if (!isHighlighted || !surfaceRef.current) return;

      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      const mm = gsap.matchMedia();
      mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
        gsap.fromTo(
          surfaceRef.current,
          {
            borderColor: '#1f5eff',
            boxShadow: '0 0 0 3px rgba(31,94,255, 0.22)',
          },
          {
            borderColor: '#e1e8f2',
            boxShadow: '0 0 0 0px rgba(31,94,255, 0)',
            duration: 0.9,
            ease: MOTION_EASE.settle,
            clearProps: 'borderColor,boxShadow',
          },
        );
      });
    },
    { scope: cardRef, dependencies: [isHighlighted] },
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

  const handleCopy = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const ok = await onCopyAccount(stripSpaces(item.accountNumber));
    if (!ok) return;

    setCopied(true);
    animateCopyPop();
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 1700);
  };

  const handleCardSurfaceClick = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, a')) return;
    onOpen(item);
  };

  return (
    <Card
      ref={cardRef}
      data-qr-card-id={item.id}
      className="qr-card"
      onClick={handleCardSurfaceClick}
    >
      <CardSurface
        ref={surfaceRef}
        className={[
          'qr-card-surface',
          isHighlighted ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20' : '',
        ].join(' ')}
      >
        {/* Header strip: Bank identity + non-nested Edit/Delete quick actions */}
        <CardHeader className="pb-1 pr-2 pt-2 sm:pr-4 sm:pt-3">
          <span
            className="inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1"
            style={{ backgroundColor: tone.chipBg, color: tone.chipFg }}
          >
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: tone.dot }} />
            <span className="bank-name truncate text-[12px] font-semibold leading-none">{item.bank}</span>
          </span>

          <div className="card-quick-actions flex shrink-0 items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="btn-edit size-11 text-[var(--muted-foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] sm:size-8"
                  aria-label={`Chỉnh sửa mã QR của ${item.owner}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit(item);
                  }}
                >
                  <Pencil className="size-4 sm:size-3.5" strokeWidth={1.9} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Chỉnh sửa</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="btn-delete size-11 text-[var(--muted-foreground)] hover:bg-[var(--destructive-soft)] hover:text-[var(--destructive)] sm:size-8"
                  aria-label={`Xóa mã QR của ${item.owner}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(item);
                  }}
                >
                  <Trash2 className="size-4 sm:size-3.5" strokeWidth={1.9} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Xóa</TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>

        {/* Primary interactive button: Owner heading (h2) + unmodified object-contain QR preview */}
        <button
          type="button"
          data-qr-id={item.id}
          aria-label={`Xem QR của ${item.owner} · ${item.bank}`}
          onClick={() => onOpen(item)}
          className="card-open flex flex-1 flex-col gap-2.5 px-4 pt-1 pb-4 text-left outline-none focus-visible:rounded-[16px]"
        >
          <h2 className="card-title line-clamp-2 text-[16px] font-semibold leading-[1.3] tracking-[-0.015em] text-[var(--foreground)]">
            {item.owner}
          </h2>

          <div className="mt-auto relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[16px] border border-[var(--border)] bg-white p-3">
            {imgBroken ? (
              <div className="image-error flex flex-col items-center gap-1.5 text-center text-[13px] text-[var(--muted-foreground)]">
                <ImageOff className="size-5 text-[var(--muted-foreground)]/70" strokeWidth={1.7} />
                <span>Không tải được ảnh QR</span>
              </div>
            ) : (
              <img
                src={imageUrl}
                alt={`Mã QR ${item.owner}, ${item.bank}`}
                loading="lazy"
                decoding="async"
                onError={() => setImgBroken(true)}
                className="qr-card-img h-full w-full rounded-[10px] object-contain"
              />
            )}
          </div>
        </button>

        {/* Footer strip: Monospace account number + 1-click Copy */}
        <CardFooter className="py-2 pr-2 sm:py-2.5 sm:pr-4">
          <span
            className="account-number min-w-0 truncate font-mono text-[15px] font-semibold tracking-[0.01em] text-[var(--foreground)] tabular-nums select-all"
            title={item.accountNumber}
          >
            {item.accountNumber}
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={copied ? 'tonal' : 'outline'}
                size="icon-sm"
                aria-label={`Sao chép số tài khoản của ${item.owner}`}
                onClick={handleCopy}
                className={[
                  'btn-copy size-11 shrink-0 sm:size-8',
                  copied
                    ? 'border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--success)] hover:bg-[var(--success-soft)]'
                    : '',
                ].join(' ')}
              >
                <span ref={copyIconRef} className="inline-flex items-center justify-center">
                  {copied ? (
                    <Check className="size-4 sm:size-3.5" strokeWidth={2.4} />
                  ) : (
                    <Copy className="size-4 sm:size-3.5" strokeWidth={1.9} />
                  )}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{copied ? 'Đã sao chép' : 'Sao chép số tài khoản'}</TooltipContent>
          </Tooltip>
        </CardFooter>
      </CardSurface>
    </Card>
  );
}
