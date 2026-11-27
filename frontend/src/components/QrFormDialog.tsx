import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles, User, Users } from 'lucide-react';
import { toast } from 'sonner';
import { BankCombobox } from '@/components/BankCombobox';
import { QrImageDropzone, type ExtractionStatusKind } from '@/components/QrImageDropzone';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { createQr, extractQrFromImage, updateQr } from '@/lib/api';
import { bankNamesEqual, findCanonicalBank } from '@/lib/banks';
import { gsap, MOTION_EASE, NO_PREFERENCE_MOTION_QUERY, useGSAP } from '@/lib/motion';
import { normalizeImageUrl, validateImageFile } from '@/lib/utils';
import type { ExtractionField, QrExtractResult, QrItem, QrType } from '@/types/qr';

interface QrFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialItem: QrItem | null;
  defaultType: QrType;
  onOpenChange: (open: boolean) => void;
  onSaved: (item: QrItem, mode: 'create' | 'edit') => void;
}

interface FormErrors {
  image?: string;
  bank?: string;
  accountNumber?: string;
  owner?: string;
}

function formatExtractedFieldNames(fields: ExtractionField[]): string {
  const labels: Record<ExtractionField, string> = {
    bank: 'ngân hàng',
    accountNumber: 'số tài khoản',
    owner: 'chủ tài khoản',
    type: 'loại mã QR',
  };
  const visible = fields.filter((f) => f !== 'type').map((f) => labels[f]);
  if (visible.length === 0) return '';
  if (visible.length === 1) return visible[0];
  if (visible.length === 2) return `${visible[0]} và ${visible[1]}`;
  return `${visible.slice(0, -1).join(', ')} và ${visible.at(-1)}`;
}

export function QrFormDialog({
  open,
  mode,
  initialItem,
  defaultType,
  onOpenChange,
  onSaved,
}: QrFormDialogProps) {
  const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(null);
  const extractAbortRef = useRef<AbortController | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const dirtyFieldsRef = useRef<Set<ExtractionField>>(new Set());
  const ownerInputRef = useRef<HTMLInputElement | null>(null);
  const accountInputRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<QrType>(defaultType);
  const [bank, setBank] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [owner, setOwner] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [autoFilledFields, setAutoFilledFields] = useState<Set<ExtractionField>>(new Set());
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionStatus, setExtractionStatus] = useState<{
    kind: ExtractionStatusKind;
    message: string;
  }>({ kind: 'idle', message: '' });
  const [pendingEditSuggestion, setPendingEditSuggestion] = useState<QrExtractResult | null>(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const revokePreviewBlob = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  // Reset form cleanly whenever dialog opens or switches item/mode
  useEffect(() => {
    extractAbortRef.current?.abort();
    extractAbortRef.current = null;

    if (!open) {
      revokePreviewBlob();
      return;
    }

    revokePreviewBlob();
    dirtyFieldsRef.current = new Set();
    setAutoFilledFields(new Set());
    setIsExtracting(false);
    setExtractionStatus({ kind: 'idle', message: '' });
    setPendingEditSuggestion(null);
    setErrors({});
    setSubmitting(false);
    setSelectedFile(null);

    if (mode === 'edit' && initialItem) {
      setType(initialItem.type);
      setBank(initialItem.bank);
      setAccountNumber(initialItem.accountNumber);
      setOwner(initialItem.owner);
      setPreviewUrl(normalizeImageUrl(initialItem.qrImage));
    } else {
      setType(defaultType);
      setBank('');
      setAccountNumber('');
      setOwner('');
      setPreviewUrl(null);
    }
  }, [open, mode, initialItem, defaultType, revokePreviewBlob]);

  useEffect(() => {
    return () => {
      extractAbortRef.current?.abort();
      revokePreviewBlob();
    };
  }, [revokePreviewBlob]);

  const markManualEdit = (field: ExtractionField) => {
    dirtyFieldsRef.current.add(field);
    setAutoFilledFields((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  };

  const resolveCanonicalBank = (extractedBank: string): string => {
    const match = findCanonicalBank(extractedBank);
    return match ? match.name : extractedBank.trim();
  };

  const handleFileSelected = useCallback(
    async (file: File) => {
      const validationError = validateImageFile(file);
      if (validationError) {
        setErrors((prev) => ({ ...prev, image: validationError }));
        return;
      }

      setErrors((prev) => ({ ...prev, image: undefined }));
      setPendingEditSuggestion(null);

      revokePreviewBlob();
      const nextBlobUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextBlobUrl;
      setSelectedFile(file);
      setPreviewUrl(nextBlobUrl);

      extractAbortRef.current?.abort();
      const controller = new AbortController();
      extractAbortRef.current = controller;

      setIsExtracting(true);
      setExtractionStatus({
        kind: 'scanning',
        message: 'Đang đọc mã QR…',
      });

      try {
        const result = await extractQrFromImage(file, controller.signal);
        if (controller.signal.aborted) return;

        const detectedCore: ExtractionField[] = [];
        if (result.bank) detectedCore.push('bank');
        if (result.accountNumber) detectedCore.push('accountNumber');
        if (result.owner) detectedCore.push('owner');

        if (!result.detected || detectedCore.length === 0) {
          setExtractionStatus({
            kind: 'none',
            message: 'Không đọc được tự động — hãy nhập thủ công.',
          });
          return;
        }

        if (mode === 'create') {
          const nextAuto = new Set<ExtractionField>();
          if (result.bank && !dirtyFieldsRef.current.has('bank')) {
            setBank(resolveCanonicalBank(result.bank));
            nextAuto.add('bank');
            setErrors((prev) => ({ ...prev, bank: undefined }));
          }
          if (result.accountNumber && !dirtyFieldsRef.current.has('accountNumber')) {
            setAccountNumber(result.accountNumber);
            nextAuto.add('accountNumber');
            setErrors((prev) => ({ ...prev, accountNumber: undefined }));
          }
          if (result.owner && !dirtyFieldsRef.current.has('owner')) {
            setOwner(result.owner);
            nextAuto.add('owner');
            setErrors((prev) => ({ ...prev, owner: undefined }));
          }
          if (result.type && !dirtyFieldsRef.current.has('type') && result.sources?.type !== 'default') {
            setType(result.type);
            nextAuto.add('type');
          }

          setAutoFilledFields((prev) => new Set([...prev, ...nextAuto]));
        } else {
          // Edit mode: auto-fill only empty fields; prompt non-destructively if existing values differ.
          const nextAuto = new Set<ExtractionField>();
          let hasDifferentValue = false;

          if (result.bank) {
            const canonical = resolveCanonicalBank(result.bank);
            if (!bank.trim()) {
              setBank(canonical);
              nextAuto.add('bank');
            } else if (!bankNamesEqual(bank, canonical)) {
              hasDifferentValue = true;
            }
          }
          if (result.accountNumber) {
            if (!accountNumber.trim()) {
              setAccountNumber(result.accountNumber);
              nextAuto.add('accountNumber');
            } else if (accountNumber.replace(/\s+/g, '') !== result.accountNumber.replace(/\s+/g, '')) {
              hasDifferentValue = true;
            }
          }
          if (result.owner) {
            if (!owner.trim()) {
              setOwner(result.owner);
              nextAuto.add('owner');
            } else if (owner.trim().toLowerCase() !== result.owner.trim().toLowerCase()) {
              hasDifferentValue = true;
            }
          }

          if (nextAuto.size > 0) {
            setAutoFilledFields((prev) => new Set([...prev, ...nextAuto]));
          }
          if (hasDifferentValue) {
            setPendingEditSuggestion(result);
          }
        }

        if (detectedCore.length === 3) {
          setExtractionStatus({
            kind: 'full',
            message: 'Đã tự điền đủ 3 mục.',
          });
        } else {
          const names = formatExtractedFieldNames(detectedCore);
          setExtractionStatus({
            kind: 'partial',
            message: `Đã tự điền ${names}. Kiểm tra mục còn lại.`,
          });
        }
      } catch {
        if (controller.signal.aborted) return;
        setExtractionStatus({
          kind: 'error',
          message: 'Không đọc được tự động — hãy nhập thủ công.',
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsExtracting(false);
        }
      }
    },
    [accountNumber, bank, mode, owner, revokePreviewBlob],
  );

  // Support Ctrl+V / Cmd+V image paste while dialog is open
  useEffect(() => {
    if (!open) return;

    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const entry of items) {
        if (entry.type.startsWith('image/')) {
          const file = entry.getAsFile();
          if (file) {
            event.preventDefault();
            void handleFileSelected(file);
            return;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, handleFileSelected]);

  const handleRevertExistingImage = () => {
    if (mode !== 'edit' || !initialItem) return;
    extractAbortRef.current?.abort();
    revokePreviewBlob();
    setSelectedFile(null);
    setPreviewUrl(normalizeImageUrl(initialItem.qrImage));
    setIsExtracting(false);
    setPendingEditSuggestion(null);
    setExtractionStatus({ kind: 'idle', message: '' });
    setErrors((prev) => ({ ...prev, image: undefined }));
  };

  const applyEditSuggestion = () => {
    if (!pendingEditSuggestion) return;
    const nextAuto = new Set<ExtractionField>();
    if (pendingEditSuggestion.bank) {
      setBank(resolveCanonicalBank(pendingEditSuggestion.bank));
      nextAuto.add('bank');
    }
    if (pendingEditSuggestion.accountNumber) {
      setAccountNumber(pendingEditSuggestion.accountNumber);
      nextAuto.add('accountNumber');
    }
    if (pendingEditSuggestion.owner) {
      setOwner(pendingEditSuggestion.owner);
      nextAuto.add('owner');
    }
    if (pendingEditSuggestion.type && pendingEditSuggestion.sources?.type !== 'default') {
      setType(pendingEditSuggestion.type);
      nextAuto.add('type');
    }
    setAutoFilledFields(nextAuto);
    setPendingEditSuggestion(null);
    setErrors({});
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FormErrors = {};
    if (mode === 'create' && !selectedFile) {
      nextErrors.image = 'Vui lòng tải lên ảnh mã QR.';
    }
    if (!bank.trim()) {
      nextErrors.bank = 'Vui lòng chọn hoặc nhập ngân hàng.';
    }
    if (!accountNumber.trim()) {
      nextErrors.accountNumber = 'Vui lòng nhập số tài khoản.';
    }
    if (!owner.trim()) {
      nextErrors.owner = 'Vui lòng nhập tên chủ tài khoản.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.accountNumber && !nextErrors.bank) {
        accountInputRef.current?.focus();
      } else if (nextErrors.owner && !nextErrors.bank && !nextErrors.accountNumber) {
        ownerInputRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      let saved: QrItem;
      if (mode === 'create') {
        if (!selectedFile) return;
        saved = await createQr({
          owner: owner.trim(),
          bank: bank.trim(),
          accountNumber: accountNumber.trim(),
          type,
          image: selectedFile,
        });
        toast.success(`Đã lưu mã QR của ${saved.owner}.`);
      } else {
        if (!initialItem) return;
        saved = await updateQr(initialItem.id, {
          owner: owner.trim(),
          bank: bank.trim(),
          accountNumber: accountNumber.trim(),
          type,
          image: selectedFile,
        });
        toast.success(`Đã cập nhật mã QR của ${saved.owner}.`);
      }

      onSaved(saved, mode);
      onOpenChange(false);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Vui lòng thử lại.';
      toast.error(`Chưa lưu được mã QR. ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const formScopeRef = useRef<HTMLFormElement | null>(null);
  const autoFillSig = [...autoFilledFields].sort().join(',');

  useGSAP(
    () => {
      if (!autoFillSig) return;
      const badges = formScopeRef.current?.querySelectorAll('[data-auto-badge]');
      if (!badges?.length) return;
      const mm = gsap.matchMedia();
      mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
        gsap.fromTo(
          badges,
          { scale: 0.88, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.22,
            stagger: 0.04,
            ease: MOTION_EASE.enter,
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { scope: formScopeRef, dependencies: [autoFillSig] },
  );

  const AutoBadge = ({ field }: { field: ExtractionField }) =>
    autoFilledFields.has(field) ? (
      <Badge data-auto-badge variant="tonal" className="h-5 px-1.5 py-0 text-[12px] font-medium">
        Tự điền
      </Badge>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!submitting) onOpenChange(nextOpen); }}>
      <DialogContent
        ref={setDialogContainer}
        data-testid="qr-form-dialog"
        closeLabel="Đóng biểu mẫu mã QR"
        className="max-w-[780px] px-5 pb-5 pt-1.5 sm:px-6 sm:pb-6 sm:pt-[14px]"
      >
        <DialogHeader className="min-h-11 justify-center pr-12 sm:min-h-8 sm:pr-10">
          <DialogTitle>{mode === 'create' ? 'Thêm mã QR' : 'Sửa mã QR'}</DialogTitle>
          <DialogDescription className="sr-only">
            {mode === 'create'
              ? 'Tải ảnh mã QR và nhập thông tin tài khoản nhận tiền.'
              : 'Cập nhật thông tin tài khoản hoặc thay ảnh mã QR.'}
          </DialogDescription>
        </DialogHeader>

        <form ref={formScopeRef} onSubmit={handleSubmit} noValidate className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_1fr] md:gap-6">
            {/* Left column: QR Image Dropzone + live extraction feedback */}
            <div className="space-y-2.5 md:flex md:flex-col">
              <Label>Ảnh mã QR</Label>
              <QrImageDropzone
                previewUrl={previewUrl}
                canRevertToExisting={mode === 'edit' && selectedFile !== null}
                isExtracting={isExtracting}
                extractionStatus={extractionStatus}
                errorMessage={errors.image}
                onSelectFile={(file) => void handleFileSelected(file)}
                onRevertExisting={handleRevertExistingImage}
              />

              {pendingEditSuggestion ? (
                <div className="rounded-[12px] border border-[#c9dbff] bg-[var(--accent)] p-3 text-[13px] text-[var(--accent-foreground)]">
                  <p className="flex items-center gap-1.5 font-medium">
                    <Sparkles className="size-3.5 shrink-0" strokeWidth={2} />
                    <span>Đã đọc thông tin từ ảnh QR mới</span>
                  </p>
                  <p className="mt-1 text-[12px] opacity-90">
                    {[
                      pendingEditSuggestion.bank,
                      pendingEditSuggestion.accountNumber,
                      pendingEditSuggestion.owner,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Button type="button" size="sm" onClick={applyEditSuggestion} className="h-7 px-2.5 text-[12px]">
                      Áp dụng
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPendingEditSuggestion(null)}
                      className="h-7 px-2 text-[12px]"
                    >
                      Bỏ qua
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Right column: Structured transfer fields */}
            <div className="space-y-4">
              {/* Field: Type (Personal / Group) */}
              <div className="space-y-1.5">
                <Label>
                  <span>Lưu vào</span>
                  <AutoBadge field="type" />
                </Label>
                <RadioGroup
                  value={type}
                  onValueChange={(nextValue) => {
                    if (nextValue === 'personal' || nextValue === 'group') {
                      markManualEdit('type');
                      setType(nextValue);
                    }
                  }}
                >
                  <RadioGroupItem
                    value="personal"
                    id="typePersonal"
                    data-testid="radio-type-personal"
                    className="h-11 sm:h-10"
                  >
                    <User className="size-4 shrink-0" strokeWidth={1.8} />
                    <span>Cá nhân</span>
                  </RadioGroupItem>
                  <RadioGroupItem
                    value="group"
                    id="typeGroup"
                    data-testid="radio-type-group"
                    className="h-11 sm:h-10"
                  >
                    <Users className="size-4 shrink-0" strokeWidth={1.8} />
                    <span>Nhóm</span>
                  </RadioGroupItem>
                </RadioGroup>
              </div>

              {/* Field: Bank / E-Wallet Combobox */}
              <div className="space-y-1.5">
                <Label htmlFor="fieldBank">
                  <span>Ngân hàng hoặc ví</span>
                  <AutoBadge field="bank" />
                </Label>
                <BankCombobox
                  id="fieldBank"
                  value={bank}
                  invalid={Boolean(errors.bank)}
                  portalContainer={dialogContainer}
                  onChange={(nextBank) => {
                    markManualEdit('bank');
                    setBank(nextBank);
                    setErrors((prev) => ({ ...prev, bank: undefined }));
                  }}
                />
                {errors.bank ? (
                  <p role="alert" className="text-[13px] text-[var(--destructive)]">
                    {errors.bank}
                  </p>
                ) : null}
              </div>

              {/* Field: Account Number (leading zeros preserved) */}
              <div className="space-y-1.5">
                <Label htmlFor="fieldAccountNumber">
                  <span>Số tài khoản</span>
                  <AutoBadge field="accountNumber" />
                </Label>
                <Input
                  ref={accountInputRef}
                  id="fieldAccountNumber"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  value={accountNumber}
                  aria-invalid={Boolean(errors.accountNumber) || undefined}
                  placeholder="0901000136583"
                  className="h-11 font-mono tabular-nums sm:h-10"
                  onChange={(event) => {
                    markManualEdit('accountNumber');
                    setAccountNumber(event.target.value);
                    setErrors((prev) => ({ ...prev, accountNumber: undefined }));
                  }}
                />
                {errors.accountNumber ? (
                  <p role="alert" className="text-[13px] text-[var(--destructive)]">
                    {errors.accountNumber}
                  </p>
                ) : null}
              </div>

              {/* Field: Owner */}
              <div className="space-y-1.5">
                <Label htmlFor="fieldOwner">
                  <span>Tên chủ tài khoản</span>
                  <AutoBadge field="owner" />
                </Label>
                <Input
                  ref={ownerInputRef}
                  id="fieldOwner"
                  type="text"
                  autoComplete="off"
                  value={owner}
                  aria-invalid={Boolean(errors.owner) || undefined}
                  placeholder="Nguyễn Văn A"
                  className="h-11 sm:h-10"
                  onChange={(event) => {
                    markManualEdit('owner');
                    setOwner(event.target.value);
                    setErrors((prev) => ({ ...prev, owner: undefined }));
                  }}
                />
                {errors.owner ? (
                  <p role="alert" className="text-[13px] text-[var(--destructive)]">
                    {errors.owner}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="h-11 sm:h-10"
            >
              Hủy
            </Button>
            <Button data-testid="btn-submit-qr" type="submit" disabled={submitting} className="h-11 sm:h-10">
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                  <span>Đang lưu mã…</span>
                </>
              ) : (
                <span>{mode === 'create' ? 'Lưu mã QR' : 'Lưu thay đổi'}</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
