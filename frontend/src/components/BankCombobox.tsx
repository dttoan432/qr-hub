import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  BANK_CATALOG,
  BANK_ENTRIES,
  bankNamesEqual,
  EWALLET_ENTRIES,
  matchesBankQuery,
} from '@/lib/banks';
import { cn } from '@/lib/utils';

interface BankComboboxProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  portalContainer?: HTMLElement | null;
}

export function BankCombobox({ id, value, onChange, invalid = false, portalContainer }: BankComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const trimmedQuery = query.trim();

  const filteredEwallets = useMemo(
    () => EWALLET_ENTRIES.filter((entry) => matchesBankQuery(entry, trimmedQuery)),
    [trimmedQuery],
  );

  const filteredBanks = useMemo(
    () => BANK_ENTRIES.filter((entry) => matchesBankQuery(entry, trimmedQuery)),
    [trimmedQuery],
  );

  const hasExactCatalogMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    return BANK_CATALOG.some((entry) => bankNamesEqual(entry.name, trimmedQuery));
  }, [trimmedQuery]);

  const isCurrentValueCustom = useMemo(() => {
    if (!value.trim()) return false;
    return !BANK_CATALOG.some((entry) => bankNamesEqual(entry.name, value));
  }, [value]);

  const handleSelect = (selectedName: string) => {
    onChange(selectedName);
    setOpen(false);
    setQuery('');
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery('');
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          data-testid="bank-combobox-trigger"
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className={cn(
            'h-11 w-full justify-between px-3 font-normal text-[var(--foreground)] sm:h-10',
            !value && 'text-[var(--muted-foreground)]',
            invalid && 'border-[var(--destructive)] focus-visible:outline-[var(--destructive)]',
          )}
        >
          <span className="truncate">{value || 'Chọn ngân hàng hoặc ví…'}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 text-[var(--muted-foreground)]" strokeWidth={1.8} />
        </Button>
      </PopoverTrigger>

      <PopoverContent container={portalContainer} className="p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            data-testid="bank-combobox-search"
            value={query}
            onValueChange={setQuery}
            placeholder="Tìm ngân hàng, ví điện tử…"
          />
          <CommandList>
            {filteredEwallets.length === 0 && filteredBanks.length === 0 && !trimmedQuery ? (
              <CommandEmpty>Không có ngân hàng phù hợp.</CommandEmpty>
            ) : null}

            {isCurrentValueCustom && !trimmedQuery ? (
              <>
                <CommandGroup heading="Đang chọn">
                  <CommandItem value={`custom-current-${value}`} onSelect={() => handleSelect(value)}>
                    <Check className="size-4 text-[var(--primary)]" strokeWidth={2.2} />
                    <span className="truncate">{value}</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            ) : null}

            {filteredEwallets.length > 0 ? (
              <CommandGroup heading="Ví điện tử">
                {filteredEwallets.map((entry) => {
                  const selected = bankNamesEqual(value, entry.name);
                  return (
                    <CommandItem
                      key={entry.name}
                      value={entry.name}
                      onSelect={() => handleSelect(entry.name)}
                    >
                      <Check
                        className={cn(
                          'size-4 shrink-0 text-[var(--primary)]',
                          selected ? 'opacity-100' : 'opacity-0',
                        )}
                        strokeWidth={2.2}
                      />
                      <span className="truncate">{entry.name}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}

            {filteredEwallets.length > 0 && filteredBanks.length > 0 ? <CommandSeparator /> : null}

            {filteredBanks.length > 0 ? (
              <CommandGroup heading="Ngân hàng">
                {filteredBanks.map((entry) => {
                  const selected = bankNamesEqual(value, entry.name);
                  return (
                    <CommandItem
                      key={entry.name}
                      value={entry.name}
                      onSelect={() => handleSelect(entry.name)}
                    >
                      <Check
                        className={cn(
                          'size-4 shrink-0 text-[var(--primary)]',
                          selected ? 'opacity-100' : 'opacity-0',
                        )}
                        strokeWidth={2.2}
                      />
                      <span className="truncate">{entry.name}</span>
                      {entry.shortCode && entry.shortCode !== entry.name.toUpperCase() ? (
                        <span className="ml-auto font-mono text-[12px] text-[var(--muted-foreground)]">
                          {entry.shortCode}
                        </span>
                      ) : null}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}

            {trimmedQuery && !hasExactCatalogMatch ? (
              <>
                {(filteredEwallets.length > 0 || filteredBanks.length > 0) && <CommandSeparator />}
                <CommandGroup>
                  <CommandItem
                    data-testid="bank-combobox-custom"
                    value={`create-${trimmedQuery}`}
                    onSelect={() => handleSelect(trimmedQuery)}
                    className="font-medium text-[var(--primary)]"
                  >
                    <Plus className="size-4 shrink-0" strokeWidth={2.2} />
                    <span className="truncate">Dùng &ldquo;{trimmedQuery}&rdquo;</span>
                  </CommandItem>
                </CommandGroup>
              </>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
