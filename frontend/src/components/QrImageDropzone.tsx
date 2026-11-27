import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImageUp,
  Info,
  RefreshCw,
  RotateCcw,
  ScanLine,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { gsap, MOTION_EASE, NO_PREFERENCE_MOTION_QUERY, useGSAP } from '@/lib/motion';
import { cn } from '@/lib/utils';

export type ExtractionStatusKind = 'idle' | 'scanning' | 'full' | 'partial' | 'none' | 'error';

interface QrImageDropzoneProps {
  previewUrl: string | null;
  canRevertToExisting: boolean;
  isExtracting: boolean;
  extractionStatus: {
    kind: ExtractionStatusKind;
    message: string;
  };
  errorMessage?: string | null;
  onSelectFile: (file: File) => void;
  onRevertExisting?: () => void;
}

export function QrImageDropzone({
  previewUrl,
  canRevertToExisting,
  isExtracting,
  extractionStatus,
  errorMessage,
  onSelectFile,
  onRevertExisting,
}: QrImageDropzoneProps) {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scanBeamRef = useRef<HTMLSpanElement | null>(null);
  const dragDepthRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);

  // Smooth GSAP GPU y optical scanner beam oscillation while POST /api/extract-qr runs
  useGSAP(
    () => {
      const beam = scanBeamRef.current;
      if (!beam) return;

      if (!isExtracting) {
        gsap.set(beam, { opacity: 0, y: 0 });
        return;
      }

      const mm = gsap.matchMedia();
      mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
        const height = frameRef.current?.clientHeight || 220;
        gsap.set(beam, { opacity: 0.92, y: Math.round(height * 0.1) });
        gsap.to(beam, {
          y: Math.round(height * 0.88),
          duration: 1.05,
          repeat: -1,
          yoyo: true,
          ease: MOTION_EASE.scan,
        });
      });
    },
    { scope: scopeRef, dependencies: [isExtracting, previewUrl] },
  );

  const openPicker = () => {
    inputRef.current?.click();
  };

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    event.target.value = '';
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  return (
    <div ref={scopeRef} className="space-y-2.5 md:flex md:flex-1 md:flex-col">
      <input
        ref={inputRef}
        data-testid="qr-file-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileInput}
        className="sr-only"
        aria-label="Chọn ảnh mã QR"
      />

      <div
        ref={frameRef}
        data-testid="qr-dropzone"
        role="button"
        tabIndex={0}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPicker();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'relative flex w-full flex-col items-center justify-center overflow-hidden rounded-[16px] border-2 border-dashed text-center outline-none',
          'transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
          previewUrl
            ? 'mx-auto aspect-square max-w-[200px] border-solid bg-white p-3.5 md:max-w-none md:p-4'
            : 'aspect-auto bg-[#eef3fb] px-4 py-5 hover:bg-[#e4ecf9] md:aspect-auto md:min-h-[260px] md:flex-1 md:p-4',
          isDragging
            ? 'scale-[1.01] border-[var(--primary)] bg-[var(--accent)]/60'
            : errorMessage
              ? 'border-[var(--destructive)] bg-[var(--destructive-soft)]/35'
              : previewUrl
                ? 'border-[var(--border)] hover:border-[var(--primary)]'
                : 'border-[var(--border-strong)] hover:border-[var(--primary)]',
        )}
      >
        {previewUrl ? (
          <>
            <span className="qr-corner qr-corner--tl" aria-hidden="true" />
            <span className="qr-corner qr-corner--tr" aria-hidden="true" />
            <span className="qr-corner qr-corner--bl" aria-hidden="true" />
            <span className="qr-corner qr-corner--br" aria-hidden="true" />

            <img
              src={previewUrl}
              alt="Xem trước ảnh mã QR"
              className="h-full w-full object-contain"
            />
            <span ref={scanBeamRef} className="qr-scan-beam" aria-hidden="true" />
          </>
        ) : (
          <div className="flex max-w-[230px] flex-col items-center gap-2">
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--primary)] md:size-11">
              <ImageUp className="size-5" strokeWidth={1.9} />
            </span>
            <span className="text-[14px] font-medium leading-snug text-[var(--foreground)]">
              <span className="md:hidden">Chọn ảnh mã QR</span>
              <span className="hidden md:inline">Kéo thả, dán (Ctrl+V) hoặc chọn ảnh</span>
            </span>
            <span className="text-[13px] text-[var(--muted-foreground)]">
              PNG, JPG, WebP · Tối đa 10 MB
            </span>
          </div>
        )}
      </div>

      {/* Preview swap / revert controls */}
      {previewUrl ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={openPicker} className="h-10 flex-1 sm:h-8.5">
            <RefreshCw className="size-3.5" strokeWidth={2} />
            <span>Đổi ảnh</span>
          </Button>

          {canRevertToExisting && onRevertExisting ? (
            <Button type="button" variant="ghost" size="sm" onClick={onRevertExisting} className="h-10 sm:h-8.5">
              <RotateCcw className="size-3.5" strokeWidth={2} />
              <span>Giữ ảnh cũ</span>
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Inline extraction status or file error */}
      {errorMessage ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-[13px] font-medium leading-snug text-[var(--destructive)]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          <span>{errorMessage}</span>
        </p>
      ) : extractionStatus.kind !== 'idle' ? (
        <div
          data-testid="extraction-status"
          role="status"
          aria-live="polite"
          className={cn(
            'flex items-start gap-2 rounded-[12px] border px-3 py-2 text-[13px] leading-snug',
            extractionStatus.kind === 'scanning' &&
              'border-[#c9dbff] bg-[var(--accent)] text-[var(--accent-foreground)]',
            extractionStatus.kind === 'full' &&
              'border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--success)]',
            extractionStatus.kind === 'partial' &&
              'border-[#c9dbff] bg-[var(--accent)] text-[var(--accent-foreground)]',
            (extractionStatus.kind === 'none' || extractionStatus.kind === 'error') &&
              'border-[var(--border)] bg-[var(--secondary)] text-[var(--muted-foreground)]',
          )}
        >
          {extractionStatus.kind === 'scanning' ? (
            <ScanLine className="mt-0.5 size-4 shrink-0 animate-pulse" strokeWidth={2} />
          ) : extractionStatus.kind === 'full' ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          ) : (
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          )}
          <span>{extractionStatus.message}</span>
        </div>
      ) : null}
    </div>
  );
}
