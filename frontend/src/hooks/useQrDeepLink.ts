import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { urlWithoutQr } from '@/lib/utils';
import type { QrItem, QrType } from '@/types/qr';

interface UseQrDeepLinkOptions {
  dataReady: boolean;
  qrById: Map<string, QrItem>;
  activeTab: QrType;
  onSyncTab: (tab: QrType) => void;
}

interface QrHistoryMarker {
  token: string;
  base: string;
}

export function useQrDeepLink({ dataReady, qrById, activeTab, onSyncTab }: UseQrDeepLinkOptions) {
  const [selectedQrId, setSelectedQrId] = useState<string | null>(null);
  const navigationTokenRef = useRef<string>(`${Date.now()}-${Math.random()}`);
  const closingHistoryRef = useRef(false);
  const activeTabRef = useRef<QrType>(activeTab);
  const onSyncTabRef = useRef(onSyncTab);
  const qrByIdRef = useRef(qrById);
  const dataReadyRef = useRef(dataReady);

  activeTabRef.current = activeTab;
  onSyncTabRef.current = onSyncTab;
  qrByIdRef.current = qrById;
  dataReadyRef.current = dataReady;

  const syncFromUrl = useCallback(() => {
    if (!dataReadyRef.current) return;
    const url = new URL(window.location.href);
    const values = url.searchParams.getAll('qr');
    if (!values.length) {
      setSelectedQrId(null);
      return;
    }

    const item = values.length === 1 ? qrByIdRef.current.get(values[0]) : undefined;
    if (!item) {
      window.history.replaceState(window.history.state, '', urlWithoutQr());
      setSelectedQrId(null);
      toast.error('Liên kết QR không hợp lệ hoặc không còn tồn tại.');
      return;
    }

    if (activeTabRef.current !== item.type) {
      onSyncTabRef.current(item.type);
    }
    setSelectedQrId(item.id);
  }, []);

  // Sync when initial data finishes loading or qrById refreshes while URL has ?qr=
  useEffect(() => {
    if (!dataReady) return;
    syncFromUrl();
  }, [dataReady, qrById, syncFromUrl]);

  // Listen to browser Back / Forward
  useEffect(() => {
    const handlePopState = () => {
      closingHistoryRef.current = false;
      syncFromUrl();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [syncFromUrl]);

  const openQr = useCallback(
    (item: QrItem) => {
      if (closingHistoryRef.current) return;
      if (qrByIdRef.current.get(item.id) !== item) {
        toast.error('Mã QR chưa có định danh duy nhất. Vui lòng kiểm tra dữ liệu.');
        return;
      }

      const url = new URL(window.location.href);
      if (url.searchParams.getAll('qr').length === 1 && url.searchParams.get('qr') === item.id) {
        syncFromUrl();
        return;
      }

      const wasOpen = selectedQrId !== null;
      const base = urlWithoutQr().href;
      url.searchParams.set('qr', item.id);

      if (wasOpen) {
        window.history.replaceState(window.history.state, '', url);
      } else {
        const nextState = {
          ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
          qrHub: { token: navigationTokenRef.current, base } satisfies QrHistoryMarker,
        };
        window.history.pushState(nextState, '', url);
      }

      syncFromUrl();
    },
    [selectedQrId, syncFromUrl],
  );

  const closeQr = useCallback(() => {
    if (selectedQrId === null || closingHistoryRef.current) return;
    const state = window.history.state as { qrHub?: QrHistoryMarker } | null;
    const marker = state?.qrHub;

    if (marker?.token === navigationTokenRef.current && marker.base === urlWithoutQr().href) {
      closingHistoryRef.current = true;
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, '', urlWithoutQr());
      setSelectedQrId(null);
    }
  }, [selectedQrId]);

  const closeQrAfterDelete = useCallback((deletedId: string) => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('qr') === deletedId) {
      window.history.replaceState(window.history.state, '', urlWithoutQr());
    }
    setSelectedQrId((current) => (current === deletedId ? null : current));
  }, []);

  const selectedItem = selectedQrId ? (qrById.get(selectedQrId) ?? null) : null;

  return {
    selectedQrId,
    selectedItem,
    openQr,
    closeQr,
    closeQrAfterDelete,
  };
}
