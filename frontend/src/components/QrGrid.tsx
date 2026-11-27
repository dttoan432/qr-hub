import { useRef } from 'react';
import { AlertCircle, Plus, QrCode, SearchX } from 'lucide-react';
import { QrCard } from '@/components/QrCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { gsap, MOTION_EASE, NO_PREFERENCE_MOTION_QUERY, useGSAP } from '@/lib/motion';
import type { QrItem, QrType } from '@/types/qr';

interface QrGridProps {
  activeTab: QrType;
  items: QrItem[];
  loading: boolean;
  loadError: string | null;
  hasActiveFilters: boolean;
  highlightedId: string | null;
  renderReason: 'initial' | 'tab' | 'bank' | 'search' | 'crud';
  onRetry: () => void;
  onResetFilters: () => void;
  onAddClick: () => void;
  onOpenQr: (item: QrItem) => void;
  onEditQr: (item: QrItem) => void;
  onDeleteQr: (item: QrItem) => void;
  onCopyAccount: (accountText: string) => Promise<boolean>;
}

function GridSkeletons() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={idx}
          aria-hidden="true"
          className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--card)]"
        >
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-10" />
          </div>
          <div className="space-y-3 px-4 pb-4">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="aspect-square w-full rounded-[16px]" />
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border)] bg-[#f7f9fd] px-4 py-2.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="size-8 rounded-[10px]" />
          </div>
        </div>
      ))}
    </>
  );
}

export function QrGrid({
  activeTab,
  items,
  loading,
  loadError,
  hasActiveFilters,
  highlightedId,
  renderReason,
  onRetry,
  onResetFilters,
  onAddClick,
  onOpenQr,
  onEditQr,
  onDeleteQr,
  onCopyAccount,
}: QrGridProps) {
  const activeGridRef = useRef<HTMLDivElement | null>(null);
  const itemIdsSignature = items.map((i) => i.id).join(',');

  // Subtle GPU card settle on initial load / tab / bank switch (skip aggressive re-stagger on keystroke search)
  useGSAP(
    () => {
      if (loading || loadError || !items.length || renderReason === 'search') return;
      const cards = activeGridRef.current?.querySelectorAll('.qr-card');
      if (!cards?.length) return;

      const mm = gsap.matchMedia();
      mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
        gsap.fromTo(
          cards,
          { y: 6, opacity: 0.35 },
          {
            y: 0,
            opacity: 1,
            duration: 0.22,
            stagger: { each: 0.02, amount: 0.14 },
            ease: MOTION_EASE.enter,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { scope: activeGridRef, dependencies: [activeTab, itemIdsSignature, loading, renderReason] },
  );

  const renderPanelContent = () => {
    if (loading) {
      return <GridSkeletons />;
    }

    if (loadError) {
      return (
        <div
          id="loadError"
          className="col-span-full flex flex-col items-center justify-center rounded-[20px] border border-[var(--border)] bg-[var(--card)] px-6 py-12 text-center"
        >
          <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-[var(--destructive-soft)] text-[var(--destructive)]">
            <AlertCircle className="size-5" strokeWidth={1.9} />
          </span>
          <h2 className="text-[17px] font-semibold text-[var(--foreground)]">Không tải được danh bạ</h2>
          <p className="mt-1 text-[14px] text-[var(--muted-foreground)]">
            Máy chủ chưa phản hồi. Kiểm tra kết nối rồi thử lại.
          </p>
          <Button id="retryLoad" variant="outline" onClick={onRetry} className="mt-4">
            Thử lại
          </Button>
        </div>
      );
    }

    if (!items.length) {
      if (hasActiveFilters) {
        return (
          <div className="empty-state col-span-full flex flex-col items-center justify-center rounded-[20px] border border-[var(--border)] bg-[var(--card)] px-6 py-12 text-center">
            <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-[var(--secondary)] text-[var(--muted-foreground)]">
              <SearchX className="size-5" strokeWidth={1.8} />
            </span>
            <h2 className="text-[17px] font-semibold text-[var(--foreground)]">Không tìm thấy mã QR</h2>
            <p className="mt-1 text-[14px] text-[var(--muted-foreground)]">
              Thử gõ tên khác, hoặc chọn một ngân hàng khác.
            </p>
            <Button variant="outline" onClick={onResetFilters} className="mt-4">
              Xóa bộ lọc
            </Button>
          </div>
        );
      }

      return (
        <div className="empty-state col-span-full flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[var(--border-strong)] bg-[var(--card)] px-6 py-14 text-center">
          <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--primary)]">
            <QrCode className="size-5" strokeWidth={1.8} />
          </span>
          <h2 className="text-[17px] font-semibold text-[var(--foreground)]">
            Chưa có mã QR {activeTab === 'personal' ? 'cá nhân' : 'nhóm'}
          </h2>
          <p className="mt-1 text-[14px] text-[var(--muted-foreground)]">
            Tải lên ảnh QR từ app ngân hàng, mình tự đọc số tài khoản giúp bạn.
          </p>
          <Button onClick={onAddClick} className="mt-4">
            <Plus className="size-4" strokeWidth={2.2} />
            <span>Thêm mã QR đầu tiên</span>
          </Button>
        </div>
      );
    }

    return items.map((item) => (
      <QrCard
        key={item.id}
        item={item}
        isHighlighted={highlightedId === item.id}
        onOpen={onOpenQr}
        onEdit={onEditQr}
        onDelete={onDeleteQr}
        onCopyAccount={onCopyAccount}
      />
    ));
  };

  return (
    <div className="pb-12">
      <div
        ref={activeTab === 'personal' ? activeGridRef : undefined}
        id="personalGrid"
        role="tabpanel"
        aria-labelledby="tabPersonal"
        aria-busy={loading}
        hidden={activeTab !== 'personal'}
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-5"
      >
        {activeTab === 'personal' ? renderPanelContent() : null}
      </div>

      <div
        ref={activeTab === 'group' ? activeGridRef : undefined}
        id="groupGrid"
        role="tabpanel"
        aria-labelledby="tabGroup"
        aria-busy={loading}
        hidden={activeTab !== 'group'}
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-5"
      >
        {activeTab === 'group' ? renderPanelContent() : null}
      </div>
    </div>
  );
}
