import { useCallback, useEffect, useRef, useState } from 'react';
import { DeleteQrAlertDialog } from '@/components/DeleteQrAlertDialog';
import { Header } from '@/components/Header';
import { QrDetailDialog } from '@/components/QrDetailDialog';
import { QrFormDialog } from '@/components/QrFormDialog';
import { QrGrid } from '@/components/QrGrid';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { WorkspaceToolbar } from '@/components/WorkspaceToolbar';
import { useClipboard } from '@/hooks/useClipboard';
import { useQrDeepLink } from '@/hooks/useQrDeepLink';
import { useQrDirectory } from '@/hooks/useQrDirectory';
import type { QrItem } from '@/types/qr';

interface FormState {
  open: boolean;
  mode: 'create' | 'edit';
  item: QrItem | null;
  openedFromDetail: boolean;
}

export function App() {
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const directory = useQrDirectory();
  const { copyText } = useClipboard();

  const deepLink = useQrDeepLink({
    dataReady: directory.dataReady,
    qrById: directory.qrById,
    activeTab: directory.activeTab,
    onSyncTab: directory.setActiveTab,
  });

  const [formState, setFormState] = useState<FormState>({
    open: false,
    mode: 'create',
    item: null,
    openedFromDetail: false,
  });

  const [deleteTarget, setDeleteTarget] = useState<QrItem | null>(null);

  const anyDialogOpen = Boolean(deepLink.selectedItem) || formState.open || Boolean(deleteTarget);

  // Global "/" shortcut to focus search when no modal or text input is active
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || anyDialogOpen) return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.matches('input, textarea, select') || active.isContentEditable)
      ) {
        return;
      }
      const input = searchInputRef.current;
      if (!input) return;
      event.preventDefault();
      input.focus();
      input.select();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [anyDialogOpen]);

  const handleOpenCreate = useCallback(() => {
    setFormState({ open: true, mode: 'create', item: null, openedFromDetail: false });
  }, []);

  const handleEditFromCard = useCallback((item: QrItem) => {
    setFormState({ open: true, mode: 'edit', item, openedFromDetail: false });
  }, []);

  const handleEditFromDetail = useCallback((item: QrItem) => {
    setFormState({ open: true, mode: 'edit', item, openedFromDetail: true });
  }, []);

  const handleFormSaved = useCallback(
    (savedItem: QrItem, mode: 'create' | 'edit') => {
      if (mode === 'create') {
        directory.addQrItem(savedItem);
        return;
      }
      directory.updateQrItem(savedItem, { focusInGrid: !formState.openedFromDetail });
    },
    [directory, formState.openedFromDetail],
  );

  const handleDeleted = useCallback(
    (deletedItem: QrItem) => {
      deepLink.closeQrAfterDelete(deletedItem.id);
      directory.removeQrItem(deletedItem.id);
    },
    [deepLink, directory],
  );

  const handleCopyAccount = useCallback(
    (accountText: string) => copyText(accountText, 'Đã sao chép số tài khoản.'),
    [copyText],
  );

  return (
    <div className="flex min-h-dvh flex-col text-[var(--foreground)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-[10px] focus:border focus:border-[var(--border-strong)] focus:bg-[var(--card)] focus:px-3.5 focus:py-2 focus:text-[14px] focus:font-medium focus:shadow-[var(--shadow-popover)]"
      >
        Đến nội dung chính
      </a>

      <Header onAddClick={handleOpenCreate} />

      <main id="main" className="flex-1">
        <div className="wrap">
          <WorkspaceToolbar
            activeTab={directory.activeTab}
            onTabChange={directory.setActiveTab}
            counts={directory.counts}
            searchKeyword={directory.searchKeyword}
            onSearchChange={directory.setSearchKeyword}
            availableBanks={directory.availableBanks}
            activeBankFilter={directory.activeBankFilter}
            onBankFilterChange={directory.setActiveBankFilter}
            resultCount={directory.filteredItems.length}
            loading={directory.loading}
            loadError={directory.loadError}
            hasActiveFilters={directory.hasActiveFilters}
            onResetFilters={directory.resetFilters}
            searchInputRef={searchInputRef}
          />

          <QrGrid
            activeTab={directory.activeTab}
            items={directory.filteredItems}
            loading={directory.loading}
            loadError={directory.loadError}
            hasActiveFilters={directory.hasActiveFilters}
            highlightedId={directory.highlightedId}
            renderReason={directory.renderReason}
            onRetry={directory.retryLoad}
            onResetFilters={() => {
              directory.resetFilters();
              searchInputRef.current?.focus();
            }}
            onAddClick={handleOpenCreate}
            onOpenQr={deepLink.openQr}
            onEditQr={handleEditFromCard}
            onDeleteQr={setDeleteTarget}
            onCopyAccount={handleCopyAccount}
          />
        </div>
      </main>

      <ScrollToTopButton />

      <QrDetailDialog
        item={deepLink.selectedItem}
        open={Boolean(deepLink.selectedItem) && !formState.open}
        onClose={deepLink.closeQr}
        onEdit={handleEditFromDetail}
        onDelete={setDeleteTarget}
        onCopyText={copyText}
      />

      <QrFormDialog
        open={formState.open}
        mode={formState.mode}
        initialItem={formState.item}
        defaultType={directory.activeTab}
        onOpenChange={(nextOpen) => setFormState((prev) => ({ ...prev, open: nextOpen }))}
        onSaved={handleFormSaved}
      />

      <DeleteQrAlertDialog
        item={deleteTarget}
        open={Boolean(deleteTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteTarget(null);
        }}
        onDeleted={handleDeleted}
      />
    </div>
  );
}

export default App;
