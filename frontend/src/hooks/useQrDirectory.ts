import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchQrs } from '@/lib/api';
import { bankNamesEqual } from '@/lib/banks';
import { normalizeVietnamese } from '@/lib/utils';
import type { QrItem, QrType } from '@/types/qr';

export const ALL_BANKS_FILTER = 'Tất cả';

function sortVietnameseByOwner(list: QrItem[]): QrItem[] {
  return [...list].sort((a, b) => a.owner.localeCompare(b.owner, 'vi', { sensitivity: 'accent' }));
}

export function useQrDirectory() {
  const [items, setItems] = useState<QrItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataReady, setDataReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<QrType>('personal');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [activeBankFilter, setActiveBankFilter] = useState<string>(ALL_BANKS_FILTER);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [renderReason, setRenderReason] = useState<'initial' | 'tab' | 'bank' | 'search' | 'crud'>('initial');

  const highlightTimerRef = useRef<number | null>(null);
  const fetchControllerRef = useRef<AbortController | null>(null);

  const loadDirectory = useCallback(async () => {
    fetchControllerRef.current?.abort();
    const controller = new AbortController();
    fetchControllerRef.current = controller;

    setLoading(true);
    setLoadError(null);
    try {
      const fetched = await fetchQrs(controller.signal);
      if (controller.signal.aborted) return;
      setItems(sortVietnameseByOwner(fetched));
      setDataReady(true);
      setRenderReason('initial');
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof Error ? error.message : 'Không thể tải danh bạ QR. Vui lòng thử lại.';
      setLoadError(message);
      toast.error('Không thể tải danh bạ QR. Vui lòng thử lại.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
    return () => {
      fetchControllerRef.current?.abort();
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, [loadDirectory]);

  // Unique persistent ID lookup (reject ambiguous duplicate IDs safely).
  const qrById = useMemo(() => {
    const map = new Map<string, QrItem>();
    const duplicates = new Set<string>();
    for (const item of items) {
      if (typeof item.id !== 'string' || !/^qr-[a-z0-9-]+$/.test(item.id)) continue;
      if (map.has(item.id)) duplicates.add(item.id);
      map.set(item.id, item);
    }
    duplicates.forEach((id) => map.delete(id));
    return map;
  }, [items]);

  // Dynamic bank filter options scoped to the active tab & deduplicated case-insensitively.
  const availableBanks = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      if (item.type !== activeTab) continue;
      const key = normalizeVietnamese(item.bank);
      if (!seen.has(key)) {
        seen.set(key, item.bank);
      }
    }
    const unique = [...seen.values()].sort((a, b) => a.localeCompare(b, 'vi'));
    return [ALL_BANKS_FILTER, ...unique];
  }, [items, activeTab]);

  // Auto-fallback to "Tất cả" if the active bank disappears from the current tab.
  useEffect(() => {
    if (
      activeBankFilter !== ALL_BANKS_FILTER &&
      !availableBanks.some((bank) => bankNamesEqual(bank, activeBankFilter))
    ) {
      setActiveBankFilter(ALL_BANKS_FILTER);
    }
  }, [activeBankFilter, availableBanks]);

  const counts = useMemo(() => {
    let personal = 0;
    let group = 0;
    for (const item of items) {
      if (item.type === 'personal') personal++;
      else if (item.type === 'group') group++;
    }
    return { total: items.length, personal, group };
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = normalizeVietnamese(searchKeyword);
    return items.filter((item) => {
      if (item.type !== activeTab) return false;
      if (activeBankFilter !== ALL_BANKS_FILTER && !bankNamesEqual(item.bank, activeBankFilter)) {
        return false;
      }
      if (!query) return true;
      return [item.owner, item.accountNumber, item.bank].some((field) =>
        normalizeVietnamese(field).includes(query),
      );
    });
  }, [items, activeTab, activeBankFilter, searchKeyword]);

  const hasActiveFilters = searchKeyword.trim().length > 0 || activeBankFilter !== ALL_BANKS_FILTER;

  const triggerHighlight = useCallback((id: string) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedId(id);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId(null);
      highlightTimerRef.current = null;
    }, 1100);
  }, []);

  const handleTabChange = useCallback((tab: QrType) => {
    setActiveTab(tab);
    setRenderReason('tab');
  }, []);

  const handleBankFilterChange = useCallback((bank: string) => {
    setActiveBankFilter(bank);
    setRenderReason('bank');
  }, []);

  const handleSearchChange = useCallback((keyword: string) => {
    setSearchKeyword(keyword);
    setRenderReason('search');
  }, []);

  const resetFilters = useCallback(() => {
    setSearchKeyword('');
    setActiveBankFilter(ALL_BANKS_FILTER);
    setRenderReason('bank');
  }, []);

  const ensureItemVisible = useCallback(
    (item: QrItem) => {
      setActiveTab(item.type);
      if (activeBankFilter !== ALL_BANKS_FILTER && !bankNamesEqual(activeBankFilter, item.bank)) {
        setActiveBankFilter(ALL_BANKS_FILTER);
      }
      if (searchKeyword.trim()) {
        const query = normalizeVietnamese(searchKeyword);
        const matches = [item.owner, item.accountNumber, item.bank].some((field) =>
          normalizeVietnamese(field).includes(query),
        );
        if (!matches) {
          setSearchKeyword('');
        }
      }
    },
    [activeBankFilter, searchKeyword],
  );

  const addQrItem = useCallback(
    (created: QrItem) => {
      setItems((prev) => sortVietnameseByOwner([...prev.filter((i) => i.id !== created.id), created]));
      ensureItemVisible(created);
      setRenderReason('crud');
      triggerHighlight(created.id);
    },
    [ensureItemVisible, triggerHighlight],
  );

  const updateQrItem = useCallback(
    (updated: QrItem, options?: { focusInGrid?: boolean }) => {
      setItems((prev) =>
        sortVietnameseByOwner(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
      if (options?.focusInGrid) {
        ensureItemVisible(updated);
        setRenderReason('crud');
        triggerHighlight(updated.id);
      } else {
        setActiveTab(updated.type);
      }
    },
    [ensureItemVisible, triggerHighlight],
  );

  const removeQrItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setRenderReason('crud');
  }, []);

  return {
    items,
    qrById,
    loading,
    dataReady,
    loadError,
    activeTab,
    searchKeyword,
    activeBankFilter,
    availableBanks,
    counts,
    filteredItems,
    hasActiveFilters,
    highlightedId,
    renderReason,
    retryLoad: loadDirectory,
    setActiveTab: handleTabChange,
    setActiveBankFilter: handleBankFilterChange,
    setSearchKeyword: handleSearchChange,
    resetFilters,
    addQrItem,
    updateQrItem,
    removeQrItem,
  };
}
