import * as React from 'react';
import { Check, ChevronsUpDown, Loader2, X, Plus } from 'lucide-react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { cn } from '@/lib/utils';
import { Input } from './input';
import { Badge } from './badge';
import { Button } from './button';

interface Option {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  value?: string | string[];
  onChange: (value: string | string[]) => void;
  options?: Option[];
  loadOptions?: (search: string) => Promise<Option[]>;
  placeholder?: string;
  isMulti?: boolean;
  isClearable?: boolean;
  isCreatable?: boolean;
  onCreateOption?: (inputValue: string) => Promise<Option>;
  disabled?: boolean;
  error?: string;
  label?: string;
  required?: boolean;
}

export function SearchableSelect({
  value,
  onChange,
  options: staticOptions = [],
  loadOptions,
  placeholder = 'Sélectionner...',
  isMulti = false,
  isClearable = false,
  isCreatable = false,
  onCreateOption,
  disabled = false,
  error,
  label,
  required = false,
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [options, setOptions] = React.useState<Option[]>(staticOptions);
  const [highlightedIndex, setHighlightedIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout>>();

  const selectedValues = React.useMemo(() => {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
  }, [value]);

  const selectedLabels = React.useMemo(() => {
    return selectedValues
      .map((v) => options.find((o) => o.value === v)?.label || v)
      .filter(Boolean);
  }, [selectedValues, options]);

  React.useEffect(() => {
    setOptions(staticOptions);
  }, [staticOptions]);

  React.useEffect(() => {
    if (open && search && loadOptions) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(async () => {
        setLoading(true);
        try {
          const result = await loadOptions(search);
          setOptions(result);
        } finally {
          setLoading(false);
        }
      }, 300);
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, open, loadOptions]);

  React.useEffect(() => {
    if (!open) {
      setSearch('');
      setHighlightedIndex(0);
    }
  }, [open]);

  React.useEffect(() => {
    if (listRef.current && highlightedIndex >= 0) {
      const item = listRef.current.children[highlightedIndex] as HTMLElement;
      item?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  const filteredOptions = React.useMemo(() => {
    if (!search) return options;
    const lower = search.toLowerCase();
    return options.filter(
      (o) => o.label.toLowerCase().includes(lower) || o.value.toLowerCase().includes(lower),
    );
  }, [options, search]);

  const isSelected = (optionValue: string) => selectedValues.includes(optionValue);

  const handleSelect = (optionValue: string) => {
    if (isMulti) {
      const newValue = selectedValues.includes(optionValue)
        ? selectedValues.filter((v) => v !== optionValue)
        : [...selectedValues, optionValue];
      onChange(newValue);
    } else {
      onChange(optionValue);
      setOpen(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(isMulti ? [] : '');
    setSearch('');
  };

  const handleRemoveBadge = (optionValue: string) => {
    if (isMulti) {
      onChange(selectedValues.filter((v) => v !== optionValue));
    }
  };

  const handleCreate = async () => {
    if (!onCreateOption || !search.trim()) return;
    setCreating(true);
    try {
      const newOption = await onCreateOption(search.trim());
      setOptions((prev) => [...prev, newOption]);
      handleSelect(newOption.value);
      setSearch('');
    } finally {
      setCreating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
      e.preventDefault();
      handleSelect(filteredOptions[highlightedIndex].value);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const triggerContent = isMulti
    ? selectedLabels.length > 0
      ? selectedLabels.join(', ')
      : placeholder
    : selectedLabels[0] || placeholder;

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </label>
      )}
      <PopoverPrimitive.Root open={open} onOpenChange={disabled ? undefined : setOpen}>
        <PopoverPrimitive.Trigger asChild disabled={disabled}>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              'w-full justify-between font-normal',
              !selectedLabels.length && 'text-muted-foreground',
              error && 'border-destructive',
            )}
          >
            <div className="flex flex-wrap gap-1 truncate">
              {isMulti && selectedLabels.length > 0 ? (
                <span className="truncate">{triggerContent}</span>
              ) : (
                <span className="truncate">{triggerContent}</span>
              )}
            </div>
            <div className="flex items-center gap-1 ml-2 shrink-0">
              {isClearable && selectedValues.length > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleClear}
                  className="rounded-sm opacity-70 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </span>
              )}
              <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
            </div>
          </Button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={4}
            className={cn(
              'z-50 w-[var(--radix-popover-trigger-width)] rounded-md border bg-popover p-0 text-popover-foreground shadow-md outline-none',
              'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            )}
          >
            <div className="flex items-center border-b px-3">
              <Input
                ref={inputRef}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Rechercher..."
                className="border-0 px-0 py-2 h-9 focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground ml-2 shrink-0" />}
            </div>
            <div
              ref={listRef}
              className="max-h-60 overflow-y-auto p-1"
            >
              {isMulti && selectedValues.length > 0 && (
                <div className="flex flex-wrap gap-1 px-2 py-1.5 border-b">
                  {selectedValues.map((val) => {
                    const opt = options.find((o) => o.value === val);
                    return (
                      <Badge key={val} variant="secondary" className="gap-1 pr-1">
                        {opt?.label || val}
                        <button
                          type="button"
                          onClick={() => handleRemoveBadge(val)}
                          className="rounded-full hover:bg-muted-foreground/20 p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, index) => (
                  <div
                    key={option.value}
                    role="option"
                    aria-selected={isSelected(option.value)}
                    className={cn(
                      'relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors',
                      'focus:bg-accent focus:text-accent-foreground',
                      highlightedIndex === index && 'bg-accent text-accent-foreground',
                      isSelected(option.value) && 'bg-accent/50',
                    )}
                    onClick={() => handleSelect(option.value)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                  >
                    <Check
                      className={cn(
                        'mr-2 h-4 w-4',
                        isSelected(option.value) ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    {option.label}
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Chargement...
                    </div>
                  ) : (
                    <>
                      <p>Aucun résultat</p>
                      {isCreatable && search.trim() && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="mt-2 gap-1"
                          onClick={handleCreate}
                          disabled={creating}
                        >
                          {creating ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                          Créer "{search.trim()}"
                        </Button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
