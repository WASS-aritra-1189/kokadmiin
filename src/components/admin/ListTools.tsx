import { Loader2, Search, X, RefreshCw, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";

export function ListSearch({
  value,
  onChange,
  label,
  placeholder,
  busy = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  busy?: boolean;
}) {
  return (
    <div className="relative w-full min-w-0 sm:max-w-lg">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#687087]"
      />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onChange("");
        }}
        placeholder={placeholder}
        className="list-search h-11 w-full border border-[#cbd2e3] bg-[#fafbfe] pl-10 pr-20 text-sm text-[#252747] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#ededfa]"
      />
      <div className="absolute right-2 top-2 flex items-center gap-1">
        {busy && (
          <Loader2
            aria-label="Searching"
            className="m-1.5 h-4 w-4 animate-spin text-[#5555a6] motion-reduce:animate-none"
          />
        )}
        {value && (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange("")}
            className="rounded-md p-1.5 text-[#687087] hover:bg-[#ededfa]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function ListSummary({
  items,
}: {
  items: { label: string; value: ReactNode; detail: string }[];
}) {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl border border-[#dfe4ef] bg-white px-5 py-4">
          <p className="text-xs font-medium text-[#687087]">{item.label}</p>
          <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-[#252747]">
            {item.value}
          </p>
          <p className="mt-1 text-xs text-[#80889a]">{item.detail}</p>
        </div>
      ))}
    </div>
  );
}

export function ListSort({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex max-w-full items-center gap-2 text-xs text-[#687087]">
      <SlidersHorizontal className="h-4 w-4 shrink-0" />
      <span className="sr-only">Sort this page</span>
      <select
        aria-label="Sort this page"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 min-w-0 max-w-full border bg-white px-2 text-xs text-[#444762]"
      >
        <option value="default">Sort this page: default</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label} · this page
          </option>
        ))}
      </select>
    </label>
  );
}

export function ListFeedback({
  error,
  busy,
  total,
  count,
  query,
  onReset,
  onRefresh,
  filtered,
}: {
  error?: string | null;
  busy: boolean;
  total: number;
  count: number;
  query: string;
  onReset: () => void;
  onRefresh: () => void;
  filtered: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0f6] bg-[#fafbfe] px-4 py-3">
      {error ? (
        <p role="alert" className="text-xs text-[#b3261e]">
          {error}
        </p>
      ) : (
        <p role="status" aria-live="polite" className="text-xs text-[#687087]">
          {busy ? (
            "Updating results…"
          ) : (
            <>
              <span className="font-semibold text-[#353583]">{total.toLocaleString()}</span>{" "}
              {total === 1 ? "match" : "matches"}· {count} on this page
              {query && (
                <>
                  {" "}
                  for “<span className="break-all">{query}</span>”
                </>
              )}
            </>
          )}
        </p>
      )}
      <div className="flex items-center gap-3">
        {filtered && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-[#353583] hover:underline"
          >
            Reset filters
          </button>
        )}
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[#555570] hover:bg-[#ededfa] disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh list
        </button>
      </div>
    </div>
  );
}

export function SearchMatch({ text, query }: { text?: string | null; query: string }) {
  const value = text || "—";
  const index = query.trim() ? value.toLowerCase().indexOf(query.trim().toLowerCase()) : -1;
  if (index < 0) return <>{value}</>;
  const end = index + query.trim().length;
  return (
    <>
      {value.slice(0, index)}
      <mark className="rounded-sm bg-[#e5e2ff] px-0.5 text-inherit">{value.slice(index, end)}</mark>
      {value.slice(end)}
    </>
  );
}
