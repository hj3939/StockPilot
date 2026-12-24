import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";

export type SearchableSelectOption = {
  value: string;
  label: string;
};

type Props = {
  "aria-label": string;
  options: SearchableSelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
};

export default function SearchableSelect({
  "aria-label": ariaLabel,
  options,
  value,
  defaultValue = "",
  onValueChange,
  name,
  placeholder = "Search or select an option",
  required = false,
  disabled = false,
}: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const activeOptionRef = useRef<HTMLDivElement>(null);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectedValue = value ?? internalValue;
  const selectedOption = options.find(option => option.value === selectedValue);
  const filteredOptions = options.filter(option => `${option.label} ${option.value}`.toLowerCase().includes((query ?? "").trim().toLowerCase()));
  const activeOption = filteredOptions[activeIndex];

  useEffect(() => {
    if (open) activeOptionRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  function setValue(nextValue: string) {
    if (value === undefined) setInternalValue(nextValue);
    onValueChange?.(nextValue);
  }

  function openMenu() {
    if (disabled || open) return;
    setOpen(true);
    setQuery(null);
    setActiveIndex(-1);
  }

  function closeMenu() {
    setOpen(false);
    setQuery(null);
    setActiveIndex(-1);
    inputRef.current?.setCustomValidity("");
  }

  function choose(option: SearchableSelectOption) {
    setValue(option.value);
    setOpen(false);
    setQuery(null);
    setActiveIndex(-1);
    inputRef.current?.setCustomValidity("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openMenu();
      if (filteredOptions.length) {
        setActiveIndex(current => event.key === "ArrowDown"
          ? Math.min(current + 1, filteredOptions.length - 1)
          : current <= 0 ? filteredOptions.length - 1 : current - 1);
      }
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (activeOption) choose(activeOption);
      else if (filteredOptions.length === 1) choose(filteredOptions[0]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu();
    }
  }

  return (
    <div className="searchable-select" data-open={open || undefined}>
      {name && <input type="hidden" name={name} value={query === null ? selectedValue : ""} />}
      <input
        ref={inputRef}
        className="searchable-select-input"
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={activeOption ? `${id}-option-${activeIndex}` : undefined}
        aria-required={required || undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={open ? "Type to filter options…" : selectedOption?.label ?? placeholder}
        required={required && (!selectedValue || query !== null)}
        value={open ? query ?? "" : selectedOption?.label ?? ""}
        onFocus={openMenu}
        onBlur={closeMenu}
        onChange={event => {
          setQuery(event.target.value);
          setActiveIndex(-1);
          event.target.setCustomValidity(required ? "Select an option from the list." : "");
        }}
        onKeyDown={handleKeyDown}
      />
      <span className="searchable-select-chevron" aria-hidden="true" />
      {open && (
        <div className="searchable-select-menu" id={`${id}-listbox`} role="listbox" aria-label={`${ariaLabel} options`}>
          {filteredOptions.map((option, index) => (
            <div
              className="searchable-select-option"
              id={`${id}-option-${index}`}
              key={option.value}
              role="option"
              ref={index === activeIndex ? activeOptionRef : undefined}
              aria-selected={query === null && selectedValue === option.value}
              data-active={index === activeIndex || undefined}
              onMouseDown={event => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(option)}
            >
              {option.label}
            </div>
          ))}
          {filteredOptions.length === 0 && <div className="searchable-select-empty">No matching options</div>}
        </div>
      )}
    </div>
  );
}
