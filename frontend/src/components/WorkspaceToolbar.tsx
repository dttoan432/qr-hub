import { useCallback, useEffect, useRef } from 'react';
import { RotateCcw, Search, User, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ALL_BANKS_FILTER } from '@/hooks/useQrDirectory';
import { gsap, MOTION_EASE, prefersReducedMotion, useGSAP } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { QrType } from '@/types/qr';

interface WorkspaceToolbarProps {
  activeTab: QrType;
  onTabChange: (tab: QrType) => void;
  counts: { total: number; personal: number; group: number };
  searchKeyword: string;
  onSearchChange: (value: string) => void;
  availableBanks: string[];
  activeBankFilter: string;
  onBankFilterChange: (bank: string) => void;
  resultCount: number;
  loading: boolean;
  loadError: string | null;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export function WorkspaceToolbar({
  activeTab,
  onTabChange,
  counts,
  searchKeyword,
  onSearchChange,
  availableBanks,
  activeBankFilter,
  onBankFilterChange,
  resultCount,
  loading,
  loadError,
  hasActiveFilters,
  onResetFilters,
  searchInputRef,
}: WorkspaceToolbarProps) {
  const toolbarScopeRef = useRef<HTMLDivElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const personalTabRef = useRef<HTMLButtonElement | null>(null);
  const groupTabRef = useRef<HTMLButtonElement | null>(null);

  const activeTabRef = useRef<QrType>(activeTab);
  const prevTabRef = useRef<QrType>(activeTab);
  const hasPositionedRef = useRef(false);
  const lastSizeSigRef = useRef('');

  activeTabRef.current = activeTab;

  // Stable callback (zero deps) so ResizeObserver mounts ONCE and never kills glide tweens
  const syncIndicator = useCallback((immediate: boolean) => {
    const listEl = tabListRef.current;
    const indEl = indicatorRef.current;
    const targetEl = activeTabRef.current === 'personal' ? personalTabRef.current : groupTabRef.current;
    if (!listEl || !indEl || !targetEl) return;

    const listRect = listEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    if (!targetRect.width || !targetRect.height) return;

    const borderLeft = listEl.clientLeft || 0;
    const borderTop = listEl.clientTop || 0;
    const targetX = targetRect.left - listRect.left - borderLeft;
    const targetY = targetRect.top - listRect.top - borderTop;
    const targetW = targetRect.width;
    const targetH = targetRect.height;

    const prevX = hasPositionedRef.current ? Number(gsap.getProperty(indEl, 'x')) : targetX;
    const prevBaseW = parseFloat(indEl.style.width) || targetW;
    const prevScaleX = hasPositionedRef.current ? Number(gsap.getProperty(indEl, 'scaleX')) || 1 : 1;
    const prevVisualW = prevBaseW * prevScaleX;

    indEl.style.width = `${targetW}px`;
    indEl.style.height = `${targetH}px`;
    indEl.style.opacity = '1';

    if (immediate || !hasPositionedRef.current || prefersReducedMotion()) {
      gsap.killTweensOf(indEl);
      gsap.set(indEl, { x: targetX, y: targetY, scaleX: 1 });
      hasPositionedRef.current = true;
      return;
    }

    const fromScaleX = Math.max(0.2, prevVisualW / targetW);
    hasPositionedRef.current = true;
    gsap.fromTo(
      indEl,
      { x: prevX, y: targetY, scaleX: fromScaleX },
      {
        x: targetX,
        y: targetY,
        scaleX: 1,
        duration: 0.24,
        ease: MOTION_EASE.glide,
        overwrite: 'auto',
      },
    );
  }, []);

  // Glide smoothly on tab switch; snap cleanly on initial mount or count-only layout update
  useGSAP(
    () => {
      const tabChanged = prevTabRef.current !== activeTab;
      prevTabRef.current = activeTab;
      syncIndicator(!tabChanged || !hasPositionedRef.current);
    },
    { scope: toolbarScopeRef, dependencies: [activeTab, counts.personal, counts.group] },
  );

  // Mount ResizeObserver ONCE — only snap when tablist width/height actually changes
  useEffect(() => {
    const listEl = tabListRef.current;
    if (!listEl) return;

    const measureSig = () => {
      const r = listEl.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`;
    };
    lastSizeSigRef.current = measureSig();

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const nextSig = measureSig();
            if (nextSig !== lastSizeSigRef.current) {
              lastSizeSigRef.current = nextSig;
              syncIndicator(true);
            }
          })
        : null;

    if (observer) {
      observer.observe(listEl);
    }

    document.fonts?.ready.then(() => syncIndicator(true));
    return () => observer?.disconnect();
  }, [syncIndicator]);

  // Subtle one-time Operate-mode settle on mount
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-toolbar-settle]', {
          y: 8,
          opacity: 0,
          duration: 0.3,
          stagger: 0.045,
          ease: MOTION_EASE.enter,
          clearProps: 'transform,opacity',
        });
      });
    },
    { scope: toolbarScopeRef },
  );

  const bankSuffix = activeBankFilter === ALL_BANKS_FILTER ? '' : ` · ${activeBankFilter}`;
  const showVisibleStatus = hasActiveFilters || loading || Boolean(loadError);
  const statusText = loading
    ? 'Đang tải danh bạ…'
    : loadError
      ? 'Danh bạ chưa tải được'
      : hasActiveFilters
        ? `${resultCount} kết quả${bankSuffix}`
        : `${resultCount} mã QR ${activeTab === 'personal' ? 'cá nhân' : 'nhóm'}`;

  return (
    <div ref={toolbarScopeRef} className="space-y-3.5 pt-5 pb-4 sm:pt-7">
      {/* Compact Workspace Title — zero eyebrows, zero redundant totals */}
      <div
        data-toolbar-settle
        className="flex items-end justify-between gap-3"
      >
        <div>
          <h1
            id="pageTitle"
            className="text-[24px] font-bold leading-[1.2] tracking-[-0.03em] text-[var(--foreground)] sm:text-[30px]"
          >
            Danh bạ QR
          </h1>
          <p className="mt-1 text-[14px] leading-snug text-[var(--muted-foreground)]">
            Mã ngân hàng và ví điện tử của bạn, luôn sẵn sàng để quét.
          </p>
        </div>
        {!loading && !loadError && counts.total > 0 ? (
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-[var(--accent-foreground)] shadow-[0_1px_2px_rgba(31,94,255,0.12)]">
              <span className="font-mono tabular-nums">{counts.total}</span> mã QR
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1e8] px-3 py-1.5 text-[13px] font-semibold text-[#b2461a]">
              <span className="font-mono tabular-nums">{availableBanks.length}</span> ngân hàng, ví
            </span>
          </div>
        ) : null}
      </div>

      {/* Primary Controls: Sliding Tabs + Search Box */}
      <div
        data-toolbar-settle
        className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
      >
        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            if (value === 'personal' || value === 'group') {
              onTabChange(value);
            }
          }}
          className="w-full md:w-auto"
        >
          <TabsList
            ref={tabListRef}
            aria-label="Loại mã QR"
            className="h-[52px] w-full sm:h-10 sm:w-auto"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 z-0 origin-left rounded-full border border-[var(--border)] bg-[var(--card)] opacity-0 shadow-[0_1px_2px_rgba(15,27,45,0.08)]"
            />
            <TabsTrigger
              ref={personalTabRef}
              id="tabPersonal"
              value="personal"
              aria-controls="personalGrid"
              className="h-11 flex-1 gap-1.5 px-2.5 sm:h-8 sm:flex-initial sm:gap-2 sm:px-3.5"
            >
              <User className="size-4 shrink-0" strokeWidth={1.8} />
              <span>Cá nhân</span>
              <span
                id="personalCount"
                className="rounded-full bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[12px] leading-none text-[var(--muted-foreground)] tabular-nums"
              >
                {counts.personal}
              </span>
            </TabsTrigger>

            <TabsTrigger
              ref={groupTabRef}
              id="tabGroup"
              value="group"
              aria-controls="groupGrid"
              className="h-11 flex-1 gap-1.5 px-2.5 sm:h-8 sm:flex-initial sm:gap-2 sm:px-3.5"
            >
              <Users className="size-4 shrink-0" strokeWidth={1.8} />
              <span>Nhóm</span>
              <span
                id="groupCount"
                className="rounded-full bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[12px] leading-none text-[var(--muted-foreground)] tabular-nums"
              >
                {counts.group}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full md:max-w-[380px]">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]"
            strokeWidth={1.8}
          />
          <label htmlFor="searchInput" className="sr-only">
            Tìm theo tên, số tài khoản hoặc ngân hàng
          </label>
          <Input
            ref={searchInputRef}
            id="searchInput"
            type="search"
            value={searchKeyword}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Tìm tên, số tài khoản, ngân hàng…"
            autoComplete="off"
            className="h-11 pl-9 pr-11 sm:h-10 sm:pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchKeyword ? (
            <button
              id="clearSearch"
              type="button"
              onClick={() => {
                onSearchChange('');
                searchInputRef.current?.focus();
              }}
              aria-label="Xóa từ khóa"
              className="absolute right-0.5 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted-foreground)] transition-colors duration-150 hover:bg-[var(--secondary)] hover:text-[var(--foreground)] sm:right-1.5 sm:size-7"
            >
              <X className="size-4 sm:size-3.5" strokeWidth={2} />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-full border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 font-mono text-[12px] leading-none text-[var(--muted-foreground)] sm:inline-flex"
            >
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Dynamic Bank Filters Row — shown only when active tab has >= 2 distinct banks */}
      {availableBanks.length > 2 ? (
        <div
          data-toolbar-settle
          id="bankFilters"
          role="group"
          aria-label="Lọc ngân hàng"
          className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {availableBanks.map((bank) => {
            const selected = bank === activeBankFilter;
            return (
              <button
                key={bank}
                type="button"
                aria-pressed={selected}
                onClick={() => onBankFilterChange(bank)}
                className={cn(
                  'inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] sm:h-8 sm:px-3',
                  selected
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]',
                )}
              >
                {bank}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Live Result Status Line: sr-only at rest, visible only when filtering / loading / error */}
      {showVisibleStatus ? (
        <div
          data-toolbar-settle
          className="flex min-h-8 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5"
        >
          <p
            id="resultCount"
            role="status"
            aria-live="polite"
            className="text-[13px] font-medium text-[var(--muted-foreground)] tabular-nums"
          >
            {statusText}
          </p>

          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onResetFilters();
                searchInputRef.current?.focus();
              }}
              className="h-9 px-2.5 text-[13px] text-[var(--primary)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] sm:h-7 sm:px-2"
            >
              <RotateCcw className="size-3.5" strokeWidth={2} />
              <span>Xóa bộ lọc</span>
            </Button>
          ) : null}
        </div>
      ) : (
        <p id="resultCount" role="status" aria-live="polite" className="sr-only">
          {statusText}
        </p>
      )}
    </div>
  );
}
