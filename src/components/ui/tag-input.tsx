"use client";
import { Check, X } from "lucide-react";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

type Props = {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  /** Daftar saran. Tanpa saran, komponen menjadi input chip biasa. */
  options?: readonly string[];
  /** Boleh menambah nilai di luar saran. */
  allowCustom?: boolean;
  max?: number;
  placeholder?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Combobox dengan chip. Pola ARIA combobox + listbox, bisa dipakai penuh dengan keyboard. */
export function TagInput({ id, value, onChange, options = [], allowCustom = false, max = Infinity, placeholder, ...aria }: Props) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const full = value.length >= max;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hits = options.filter((o) => !q || o.toLowerCase().includes(q));
    const starts = hits.filter((o) => o.toLowerCase().startsWith(q));
    return [...new Set([...starts, ...hits])].slice(0, 60);
  }, [options, query]);

  const add = (raw: string) => {
    const typed = raw.trim().replace(/,$/, "").trim();
    if (!typed || full) return;
    const known = options.find((o) => same(o, typed));
    if (!known && !allowCustom) return;
    const next = known ?? typed;
    if (!value.some((v) => same(v, next))) onChange([...value, next]);
    setQuery("");
    setActive(0);
  };
  const remove = (item: string) => {
    onChange(value.filter((v) => v !== item));
    input.current?.focus();
  };
  const toggle = (option: string) => (value.some((v) => same(v, option)) ? onChange(value.filter((v) => !same(v, option))) : add(option));

  const listOpen = open && options.length > 0 && shown.length > 0;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      if (!listOpen) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (active + step + shown.length) % shown.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      if (!listOpen && !query.trim()) return;
      event.preventDefault();
      if (listOpen && (query.trim() || open) && shown[active]) toggle(shown[active]);
      else add(query);
      setQuery("");
    } else if (event.key === "," && allowCustom) {
      event.preventDefault();
      add(query);
    } else if (event.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    } else if (event.key === "Escape" && listOpen) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        if (allowCustom && query.trim()) add(query);
        else setQuery("");
        setOpen(false);
      }}
    >
      <div
        data-touch-area
        className={cn(
          "flex min-h-11 flex-wrap items-center gap-x-1.5 gap-y-3 rounded-control border border-line-strong bg-surface px-2 py-1.5 transition-colors duration-150 hover:border-muted sm:gap-y-1.5 has-[input:focus-visible]:border-primary has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary",
          aria["aria-invalid"] && "border-danger",
        )}
        onClick={() => input.current?.focus()}
      >
        {value.map((item) => (
          <span key={item} className="inline-flex max-w-full items-center gap-0.5 rounded-full bg-info-bg pl-3 text-note font-semibold text-info">
            <span className="truncate">{item}</span>
            <button
              type="button"
              onClick={() => remove(item)}
              aria-label={`Hapus ${item}`}
              className="relative inline-flex size-8 items-center justify-center rounded-full before:absolute before:-inset-1.5 hover:bg-primary/15"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          value={query}
          role={options.length ? "combobox" : undefined}
          aria-expanded={options.length ? listOpen : undefined}
          aria-controls={options.length ? listId : undefined}
          aria-autocomplete={options.length ? "list" : undefined}
          aria-activedescendant={listOpen ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder={full ? "" : placeholder}
          readOnly={full}
          className="h-8 min-w-32 flex-1 bg-transparent px-1.5 text-body focus-visible:outline-none"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          {...aria}
        />
      </div>
      {listOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-72 animate-fade-in overflow-y-auto overscroll-contain rounded-control border bg-surface py-1 shadow-float"
        >
          {shown.map((option, i) => {
            const selected = value.some((v) => same(v, option));
            return (
              <li
                key={option}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                aria-disabled={full && !selected}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => toggle(option)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-body md:min-h-10",
                  i === active && "bg-hover",
                  full && !selected && "cursor-not-allowed text-muted",
                )}
              >
                {option}
                {selected && <Check aria-hidden className="size-4 text-primary" />}
              </li>
            );
          })}
        </ul>
      )}
      {full && Number.isFinite(max) && <p className="mt-1.5 text-note text-muted">Sudah {max} pilihan. Hapus satu untuk mengganti.</p>}
    </div>
  );
}
