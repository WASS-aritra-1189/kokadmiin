import { openSafeWebUrl, safeWebUrl } from "@/lib/safe-url";
import { sortListPage } from "@/lib/list-sort";
import {
  ListSearch,
  ListSummary,
  ListSort,
  ListFeedback,
  SearchMatch,
} from "@/components/admin/ListTools";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Download, Plus, Search, Upload, X, FileSpreadsheet, FileText, Eye } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  fetchBooks,
  createBook,
  updateBook,
  deleteBook,
  deleteMultipleBooks,
} from "@/store/slices/booksSlice";
import {
  catalogApi,
  booksService,
  type BookItem,
  type CreateBookPayload,
  type DropdownItem,
  type BookLanguage,
  type BookClass,
  type BookSubject,
  type BookInsiderImage,
} from "@/services/books.service";
import { exportToPDF, exportToExcel } from "@/lib/export";
import { formatPrice } from "@/lib/currency";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_admin/books/")({
  component: BooksPage,
});

const LIMIT_OPTIONS = [10, 20, 50, 100];

const EMPTY: CreateBookPayload = {
  title: "",
  authorId: "",
  coAuthorIds: [],
  productCategoryId: "",
  publisherId: "",
  boardId: "",
  classId: "",
  subjectId: "",
  genreId: "",
  languageId: "",
  description: "",
  publisher: "",
  publishedYear: "",
  pages: undefined,
  price: undefined,
  discountPrice: undefined,
  quantity: 0,
  weight: 0.5,
  isStaffPick: false,
  isNewRelease: false,
  newReleasePriority: null,
  isBestSeller: false,
  bestSellerPriority: null,
  status: "ACTIVE",
};

function BooksPage() {
  const dispatch = useAppDispatch();
  const { items, total, loading, error } = useAppSelector((s) => s.books);
  const [q, setQ] = useState("");
  const debouncedQuery = useDebouncedValue(q);
  const [sort, setSort] = useState("default");
  const [refreshKey, setRefreshKey] = useState(0);
  const busy = loading || q !== debouncedQuery;
  const [statusFilter, setStatusFilter] = useState("All");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [tagFilter, setTagFilter] = useState<"" | "isNewRelease" | "isStaffPick" | "isBestSeller">(
    "",
  );
  const [procurableFilter, setProcurableFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<{ open: boolean; bookId: string | null }>({
    open: false,
    bookId: null,
  });
  const [statusChange, setStatusChange] = useState<{
    open: boolean;
    book: BookItem | null;
    newStatus: string;
  }>({ open: false, book: null, newStatus: "" });
  const [viewBook, setViewBook] = useState<BookItem | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; title: string } | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = (p = page, s = statusFilter, search = q, l = limit) => {
    dispatch(
      fetchBooks({
        page: p,
        limit: l,
        ...(search ? { search } : {}),
        ...(s !== "All" ? { status: s } : {}),
        ...(minPrice !== "" ? { minPrice: Number(minPrice) } : {}),
        ...(maxPrice !== "" ? { maxPrice: Number(maxPrice) } : {}),
        ...(tagFilter === "isNewRelease" ? { isNewRelease: true } : {}),
        ...(tagFilter === "isStaffPick" ? { isStaffPick: true } : {}),
        ...(tagFilter === "isBestSeller" ? { isBestSeller: true } : {}),
        ...(procurableFilter !== "" ? { isProcurable: procurableFilter === "true" } : {}),
      }),
    );
  };

  const handleViewBook = async (bookId: string) => {
    setViewLoading(true);
    setViewBook(null);
    try {
      const response = await booksService.findOne(bookId);
      setViewBook(response);
    } catch (err) {
      toast.error("Failed to load book details");
    } finally {
      setViewLoading(false);
    }
  };

  useEffect(() => {
    if (q !== debouncedQuery) return;
    load(page, statusFilter, debouncedQuery);
  }, [page, statusFilter, limit, tagFilter, procurableFilter, q, debouncedQuery, refreshKey]);

  const resetFilters = () => {
    setQ("");
    setStatusFilter("All");
    setTagFilter("");
    setProcurableFilter("");
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
    setRefreshKey((value) => value + 1);
  };
  const visibleBooks = sortListPage(
    items,
    sort,
    (b) => b.title,
    (b) => Number(b.quantity),
    (b) => b.createdAt,
  );

  // Show error in UI
  useEffect(() => {
    if (error) {
      toast.error(error); // Or use a toast
    }
  }, [error]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const allChecked = items.length > 0 && items.every((b) => selected.has(b.id));

  const handleExportPDF = () => {
    const columns = [
      { key: "title", header: "Title" },
      { key: "isbn", header: "ISBN" },
      {
        key: "author",
        header: "Author",
        formatter: (_: any, r: BookItem) => r.author?.name ?? "-",
      },
      {
        key: "category",
        header: "Category",
        formatter: (_: any, r: BookItem) => r.productCategory?.name ?? "-",
      },
      { key: "genre", header: "Genre", formatter: (_: any, r: BookItem) => r.genre?.name ?? "-" },
      {
        key: "language",
        header: "Language",
        formatter: (_: any, r: BookItem) => r.language?.name ?? "-",
      },
      {
        key: "price",
        header: "MRP",
        formatter: (v: number, r: BookItem) => formatPrice(v, r.currency),
      },
      {
        key: "discountPrice",
        header: "Price",
        formatter: (_: any, r: BookItem) => formatPrice(r.discountPrice ?? r.price, r.currency),
      },
      { key: "quantity", header: "Stock" },
      { key: "status", header: "Status" },
    ];
    exportToPDF({ title: "Books Catalog", filename: "books-catalog", columns, data: items });
  };

  const handleExportExcel = () => {
    const columns = [
      { key: "title", header: "Title" },
      { key: "isbn", header: "ISBN" },
      {
        key: "author",
        header: "Author",
        formatter: (_: any, r: BookItem) => r.author?.name ?? "-",
      },
      {
        key: "category",
        header: "Category",
        formatter: (_: any, r: BookItem) => r.productCategory?.name ?? "-",
      },
      { key: "genre", header: "Genre", formatter: (_: any, r: BookItem) => r.genre?.name ?? "-" },
      {
        key: "language",
        header: "Language",
        formatter: (_: any, r: BookItem) => r.language?.name ?? "-",
      },
      {
        key: "price",
        header: "MRP",
        formatter: (v: number, r: BookItem) => formatPrice(v, r.currency),
      },
      {
        key: "discountPrice",
        header: "Selling Price",
        formatter: (_: any, r: BookItem) => formatPrice(r.discountPrice ?? r.price, r.currency),
      },
      { key: "quantity", header: "Stock" },
      { key: "isStaffPick", header: "Staff Pick", formatter: (v: boolean) => (v ? "Yes" : "No") },
      { key: "isNewRelease", header: "New Release", formatter: (v: boolean) => (v ? "Yes" : "No") },
      { key: "newReleasePriority", header: "NR Priority", formatter: (v: any) => v ?? "—" },
      { key: "isBestSeller", header: "Best Seller", formatter: (v: boolean) => (v ? "Yes" : "No") },
      { key: "bestSellerPriority", header: "BS Priority", formatter: (v: any) => v ?? "—" },
      { key: "status", header: "Status" },
    ];
    exportToExcel({ title: "Books Catalog", filename: "books-catalog", columns, data: items });
  };

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Books</div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Book catalog</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">{total} titles in the catalog.</p>
        </div>
        <div className="flex items-center gap-2">
          <details className="relative">
            <summary className="flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg border border-[#dfe4ef] bg-white px-3 text-xs font-medium text-[#353583] hover:bg-[#ededfa]">
              <Download className="h-3.5 w-3.5" />
              Export
            </summary>
            <div className="absolute right-0 top-full mt-2 min-w-[140px] rounded-md border border-[#E5E7EB] bg-white py-1 shadow-lg z-10">
              <button
                onClick={() => handleExportPDF()}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-[#374151] hover:bg-[#F9FAFB]"
              >
                <FileText className="h-3.5 w-3.5" />
                Export PDF
              </button>
              <button
                onClick={() => handleExportExcel()}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-[#374151] hover:bg-[#F9FAFB]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Excel
              </button>
            </div>
          </details>
          <button
            onClick={() => setSheet({ open: true, bookId: null })}
            className="flex h-8 items-center gap-1.5 rounded-md bg-[#353583] px-2.5 text-[12px] font-medium text-white hover:bg-[#292966]"
          >
            <Plus className="h-3.5 w-3.5" />
            New book
          </button>
        </div>
      </div>

      <ListSummary
        items={[
          {
            label: "Matching products",
            value: busy || error ? "—" : total.toLocaleString(),
            detail: "Across all pages · current filters",
          },
          {
            label: "Stock units",
            value:
              busy || error
                ? "—"
                : items.reduce((sum, book) => sum + Number(book.quantity || 0), 0).toLocaleString(),
            detail: "Combined available quantity · this page",
          },
          {
            label: "Out of stock",
            value: busy || error ? "—" : items.filter((book) => Number(book.quantity) === 0).length,
            detail: "Products with zero stock · this page",
          },
        ]}
      />
      <div className="mt-5 overflow-hidden rounded-lg border border-[#E5E7EB] bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#F3F4F6] px-3 py-2">
          <ListSearch
            label="Search products"
            placeholder="Search title, author, ISBN…"
            value={q}
            onChange={(value) => {
              setQ(value);
              setPage(1);
            }}
            busy={busy}
          />
          <ListSort
            value={sort}
            onChange={setSort}
            options={[
              { value: "name-asc", label: "Title A–Z" },
              { value: "name-desc", label: "Title Z–A" },
              { value: "value-desc", label: "Highest stock" },
              { value: "newest", label: "Newest first" },
            ]}
          />
          <label className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
            Status:
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] text-[#111827] outline-none"
            >
              {["All", "ACTIVE", "DEACTIVE", "DELETED"].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
            Tag:
            <select
              value={tagFilter}
              onChange={(e) => {
                setTagFilter(e.target.value as typeof tagFilter);
                setPage(1);
              }}
              className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] text-[#111827] outline-none"
            >
              <option value="">All</option>
              <option value="isNewRelease">🆕 New Release</option>
              <option value="isStaffPick">★ Staff Pick</option>
              <option value="isBestSeller">🔥 Best Seller</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
            Procurable:
            <select
              value={procurableFilter}
              onChange={(e) => {
                setProcurableFilter(e.target.value as typeof procurableFilter);
                setPage(1);
              }}
              className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] text-[#111827] outline-none"
            >
              <option value="">All</option>
              <option value="true">✅ Procurable</option>
              <option value="false">❌ Not Procurable</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
            Price:
            <input
              type="number"
              min={0}
              aria-label="Minimum product price"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="h-8 w-20 rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none focus:border-[#4F46E5]"
            />
            <span>–</span>
            <input
              type="number"
              min={0}
              aria-label="Maximum product price"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-8 w-20 rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none focus:border-[#4F46E5]"
            />
            <button
              onClick={() => {
                setPage(1);
                setRefreshKey((key) => key + 1);
              }}
              className="h-8 rounded-md bg-[#353583] px-2.5 text-[11px] font-medium text-white hover:bg-[#292966]"
            >
              Apply
            </button>
          </label>
          {selected.size > 0 && (
            <div className="ml-auto flex items-center gap-2 rounded-md bg-[#EEF2FF] px-2 py-1 text-[11px] font-medium text-[#4F46E5]">
              {selected.size} selected
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="underline"
                aria-label="Clear product selection"
              >
                Clear selection
              </button>
              <button
                onClick={() => setConfirmBulkDelete(true)}
                className="rounded-md bg-white px-2 py-0.5 text-[10px] text-[#EF4444]"
              >
                Delete
              </button>
            </div>
          )}
        </div>

        <ListFeedback
          error={error}
          busy={busy}
          total={total}
          count={items.length}
          query={q}
          filtered={
            !!q ||
            statusFilter !== "All" ||
            !!tagFilter ||
            !!procurableFilter ||
            !!minPrice ||
            !!maxPrice
          }
          onReset={resetFilters}
          onRefresh={() => setRefreshKey((key) => key + 1)}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="text-[10px] uppercase tracking-wider text-[#6B7280]">
              <tr className="border-b border-[#E5E7EB] bg-[#FAFAF9]">
                <th className="w-8 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select all products on this page"
                    checked={allChecked}
                    onChange={() =>
                      setSelected(allChecked ? new Set() : new Set(items.map((b) => b.id)))
                    }
                  />
                </th>
                <th className="px-3 py-2 text-left">Book</th>
                <th className="px-3 py-2 text-left">ISBN</th>
                <th className="px-3 py-2 text-left">Category</th>
                <th className="px-3 py-2 text-left">Genre</th>
                <th className="px-3 py-2 text-left">Language</th>
                <th className="px-3 py-2 text-right">MRP</th>
                <th className="px-3 py-2 text-right">Price</th>
                <th className="px-3 py-2 text-right">Discount %</th>
                <th className="px-3 py-2 text-right">Stock</th>
                <th className="px-3 py-2 text-left">Staff Pick</th>
                <th className="px-3 py-2 text-left">New Release</th>
                <th className="px-3 py-2 text-left">Best Seller</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {busy && (
                <tr>
                  <td colSpan={15} className="px-3 py-8 text-center text-[12px] text-[#6B7280]">
                    Loading…
                  </td>
                </tr>
              )}
              {!busy && !error && items.length === 0 && (
                <tr>
                  <td colSpan={15} className="px-3 py-8 text-center text-[12px] text-[#6B7280]">
                    No products match your search or filters.
                  </td>
                </tr>
              )}
              {!busy &&
                !error &&
                visibleBooks.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-[#F3F4F6] last:border-0 hover:bg-[#FAFAF9]"
                  >
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${b.title}`}
                        checked={selected.has(b.id)}
                        onChange={() => toggle(b.id)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        {b.coverImage ? (
                          <img
                            src={b.coverImage}
                            alt={b.title}
                            className="h-9 w-7 flex-shrink-0 rounded-sm object-cover shadow-sm"
                          />
                        ) : (
                          <div className="h-9 w-7 flex-shrink-0 rounded-sm bg-[#E5E7EB] shadow-sm" />
                        )}
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => handleViewBook(b.id)}
                            aria-label={`View product ${b.title}`}
                            className="block max-w-[260px] truncate rounded text-left font-medium text-[#353583] underline-offset-4 hover:underline"
                          >
                            <SearchMatch text={b.title} query={q} />
                          </button>
                          <div className="text-[10px] text-[#6B7280]">
                            <SearchMatch text={b.author?.name} query={q} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] uppercase text-[#6B7280]">
                      <SearchMatch text={b.isbn} query={q} />
                    </td>
                    <td className="px-3 py-2 text-[#4B5563]">{b.productCategory?.name ?? "—"}</td>
                    <td className="px-3 py-2 text-[#4B5563]">{b.genre?.name ?? "—"}</td>
                    <td className="px-3 py-2 text-[#4B5563]">{b.language?.name ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#9CA3AF] line-through">
                      {formatPrice(b.price, b.currency)}
                    </td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">
                      {formatPrice(b.discountPrice ?? b.price, b.currency)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {(() => {
                        const mrp = parseFloat(b.price as any);
                        const sp = parseFloat(b.discountPrice as any);
                        return !isNaN(mrp) && !isNaN(sp) && sp < mrp ? (
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-medium text-[#166534]">
                            {Math.round(((mrp - sp) / mrp) * 100)}%
                          </span>
                        ) : (
                          <span className="text-[#9CA3AF] text-[11px]">—</span>
                        );
                      })()}
                    </td>
                    <td
                      className={
                        "px-3 py-2 text-right tabular-nums font-medium " +
                        (b.quantity === 0
                          ? "text-[#EF4444]"
                          : b.quantity <= 10
                            ? "text-[#F59E0B]"
                            : "text-[#111827]")
                      }
                    >
                      {b.quantity}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        onClick={async () => {
                          if (b.quantity === 0) return;
                          try {
                            await booksService.toggleStaffPick(b.id, !b.isStaffPick);
                            load();
                          } catch (err) {}
                        }}
                        disabled={b.quantity === 0 && !b.isStaffPick}
                        title={b.quantity === 0 && !b.isStaffPick ? "Out of stock" : undefined}
                        className={
                          "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors " +
                          (b.quantity === 0 && !b.isStaffPick
                            ? "bg-[#F3F4F6] text-[#D1D5DB] cursor-not-allowed"
                            : b.isStaffPick
                              ? "bg-[#FEF9C3] text-[#854D0E] hover:bg-[#FDE68A]"
                              : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]")
                        }
                      >
                        {b.isStaffPick ? "★ Yes" : "☆ No"}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <NewReleaseCell book={b} onSaved={load} />
                    </td>
                    <td className="px-3 py-2">
                      <BestSellerCell book={b} onSaved={load} />
                    </td>
                    <td className="px-3 py-2">
                      <StatusChip status={b.status} />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleViewBook(b.id)}
                          className="rounded-md border border-[#E5E7EB] px-2 py-1 text-[11px] font-medium text-[#4F46E5] hover:bg-[#EEF2FF]"
                          title="View details"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setStatusChange({
                              open: true,
                              book: b,
                              newStatus: b.status === "ACTIVE" ? "DEACTIVE" : "ACTIVE",
                            });
                          }}
                          className="rounded-md border border-[#E5E7EB] px-2 py-1 text-[11px] font-medium text-[#4F46E5] hover:bg-[#EEF2FF]"
                        >
                          {b.status === "ACTIVE" ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => setSheet({ open: true, bookId: b.id })}
                          className="rounded-md border border-[#E5E7EB] px-2 py-1 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setConfirmDelete({ id: b.id, title: b.title })}
                          className="rounded-md border border-[#E5E7EB] px-2 py-1 text-[11px] font-medium text-[#EF4444] hover:bg-[#FEF2F2]"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[#F3F4F6] px-3 py-2 text-[11px] text-[#6B7280]">
          <div className="flex items-center gap-3">
            <span>
              Showing <span className="font-medium text-[#111827]">{items.length}</span> of {total}
            </span>
            <label className="flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="h-7 rounded-md border border-[#E5E7EB] bg-white px-2 text-[11px] text-[#111827] outline-none focus:border-[#4F46E5]"
              >
                {LIMIT_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1">
            <PaginationBar page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </div>
      </div>

      {sheet.open && (
        <BookSheet
          bookId={sheet.bookId}
          onClose={() => setSheet({ open: false, bookId: null })}
          onSaved={() => {
            setSheet({ open: false, bookId: null });
            load();
          }}
        />
      )}

      {/* Book Detail View Modal */}
      {viewBook && (
        <BookDetailView book={viewBook} onClose={() => setViewBook(null)} loading={viewLoading} />
      )}

      <AlertDialog
        open={statusChange.open}
        onOpenChange={(open) =>
          !open && setStatusChange({ open: false, book: null, newStatus: "" })
        }
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Book Status</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to {statusChange.newStatus.toLowerCase()} "
              {statusChange.book?.title}"?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!statusChange.book) return;
                try {
                  await booksService.updateStatus(statusChange.book.id, statusChange.newStatus);
                  load();
                } catch (err) {}
              }}
              className="bg-[#4F46E5] hover:bg-[#4338CA]"
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmDialog
        open={!!confirmDelete}
        title={`Delete "${confirmDelete?.title}"?`}
        description="This action cannot be undone."
        loading={deleting}
        onConfirm={async () => {
          if (!confirmDelete) return;
          setDeleting(true);
          try {
            await dispatch(deleteBook(confirmDelete.id));
            load();
          } finally {
            setDeleting(false);
            setConfirmDelete(null);
          }
        }}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Delete ${selected.size} book(s)?`}
        description="This action cannot be undone."
        loading={deleting}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await dispatch(deleteMultipleBooks(Array.from(selected)));
            setSelected(new Set());
            load();
          } finally {
            setDeleting(false);
            setConfirmBulkDelete(false);
          }
        }}
        onCancel={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
}

// ─── New Release Cell ────────────────────────────────────────────────────────

function NewReleaseCell({ book, onSaved }: { book: BookItem; onSaved: () => void }) {
  const [priority, setPriority] = useState<string>(book.newReleasePriority?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPriority(book.newReleasePriority?.toString() ?? "");
  }, [book.newReleasePriority]);

  const toggle = async () => {
    if (book.quantity === 0 && !book.isNewRelease) return;
    setSaving(true);
    setError(null);
    try {
      await booksService.toggleNewRelease(book.id, !book.isNewRelease);
      onSaved();
    } catch (err) {
    } finally {
      setSaving(false);
    }
  };

  const savePriority = async () => {
    setError(null);
    setSaving(true);
    try {
      await booksService.update(book.id, {
        isNewRelease: true,
        newReleasePriority: priority ? parseInt(priority) : null,
      });
      onSaved();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? "";
      if (
        msg.toLowerCase().includes("unique") ||
        msg.toLowerCase().includes("duplicate") ||
        err?.response?.status === 409
      ) {
        setError(`#${priority} already taken`);
      } else {
        setError("Failed to save");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <button
          onClick={toggle}
          disabled={saving || (book.quantity === 0 && !book.isNewRelease)}
          title={book.quantity === 0 && !book.isNewRelease ? "Out of stock" : undefined}
          className={
            "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors disabled:opacity-50 " +
            (book.quantity === 0 && !book.isNewRelease
              ? "bg-[#F3F4F6] text-[#D1D5DB] cursor-not-allowed"
              : book.isNewRelease
                ? "bg-[#DBEAFE] text-[#1D4ED8] hover:bg-[#BFDBFE]"
                : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]")
          }
        >
          {book.isNewRelease ? "🆕 Yes" : "☆ No"}
        </button>
        {book.isNewRelease && (
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={1}
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") savePriority();
              }}
              placeholder="#"
              className={
                "h-6 w-10 rounded border bg-white px-1.5 text-[11px] text-center outline-none focus:border-[#4F46E5] " +
                (error ? "border-[#EF4444]" : "border-[#E5E7EB]")
              }
            />
            <button aria-busy={saving}
              onClick={savePriority}
              disabled={saving}
              className="h-6 rounded bg-[#DBEAFE] px-1.5 text-[10px] font-medium text-[#1D4ED8] hover:bg-[#BFDBFE] disabled:opacity-50"
            >
              ✓
            </button>
          </div>
        )}
      </div>
      {error && <span className="text-[10px] text-[#EF4444]">{error}</span>}
    </div>
  );
}

// ─── Best Seller Cell ─────────────────────────────────────────────────────

function BestSellerCell({ book, onSaved }: { book: BookItem; onSaved: () => void }) {
  const [priority, setPriority] = useState<string>(book.bestSellerPriority?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPriority(book.bestSellerPriority?.toString() ?? "");
  }, [book.bestSellerPriority]);

  const toggle = async () => {
    if (book.quantity === 0 && !book.isBestSeller) return;
    setSaving(true);
    setError(null);
    try {
      await booksService.toggleBestSeller(book.id, !book.isBestSeller);
      onSaved();
    } catch (err) {
    } finally {
      setSaving(false);
    }
  };

  const savePriority = async () => {
    setError(null);
    setSaving(true);
    try {
      await booksService.update(book.id, {
        isBestSeller: true,
        bestSellerPriority: priority ? parseInt(priority) : null,
      });
      onSaved();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? "";
      if (
        msg.toLowerCase().includes("unique") ||
        msg.toLowerCase().includes("duplicate") ||
        err?.response?.status === 409
      ) {
        setError(`#${priority} already taken`);
      } else {
        setError("Failed to save");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <button
          onClick={toggle}
          disabled={saving || (book.quantity === 0 && !book.isBestSeller)}
          title={book.quantity === 0 && !book.isBestSeller ? "Out of stock" : undefined}
          className={
            "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors disabled:opacity-50 " +
            (book.quantity === 0 && !book.isBestSeller
              ? "bg-[#F3F4F6] text-[#D1D5DB] cursor-not-allowed"
              : book.isBestSeller
                ? "bg-[#FEF9C3] text-[#854D0E] hover:bg-[#FDE68A]"
                : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]")
          }
        >
          {book.isBestSeller ? "🔥 Yes" : "☆ No"}
        </button>
        {book.isBestSeller && (
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={1}
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") savePriority();
              }}
              placeholder="#"
              className={
                "h-6 w-10 rounded border bg-white px-1.5 text-[11px] text-center outline-none focus:border-[#4F46E5] " +
                (error ? "border-[#EF4444]" : "border-[#E5E7EB]")
              }
            />
            <button aria-busy={saving}
              onClick={savePriority}
              disabled={saving}
              className="h-6 rounded bg-[#FEF9C3] px-1.5 text-[10px] font-medium text-[#854D0E] hover:bg-[#FDE68A] disabled:opacity-50"
            >
              ✓
            </button>
          </div>
        )}
      </div>
      {error && <span className="text-[10px] text-[#EF4444]">{error}</span>}
    </div>
  );
}

// ─── Book Detail View Modal ──────────────────────────────────────────────────

interface BookDetailViewProps {
  book: BookItem;
  onClose: () => void;
  loading?: boolean;
}

function BookDetailView({ book, onClose, loading }: BookDetailViewProps) {
  if (loading) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
        onClick={onClose}
      >
        <div className="bg-white p-8 rounded-lg" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-3">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
            <span className="text-[14px] text-[#374151]">Loading book details...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!book) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E7EB] bg-white px-6 py-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">Book Details</div>
            <h2 className="text-[18px] font-semibold">{book.title}</h2>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Cover and basic info */}
          <div className="flex gap-6">
            <div className="flex-shrink-0">
              {book.coverImage ? (
                <img
                  src={book.coverImage}
                  alt={book.title}
                  className="h-48 w-36 rounded-lg object-cover shadow-md"
                />
              ) : (
                <div className="h-48 w-36 rounded-lg bg-[#F3F4F6] flex items-center justify-center text-[#9CA3AF] text-sm">
                  No cover
                </div>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
                <div>
                  <span className="text-[#6B7280]">ISBN:</span>
                  <span className="ml-2 font-mono uppercase">{book.isbn || "—"}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Status:</span>
                  <span className="ml-2">
                    <StatusChip status={book.status} />
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Author:</span>
                  <span className="ml-2 font-medium">{book.author?.name || "—"}</span>
                </div>
                {book.coAuthors?.length > 0 && (
                  <div className="col-span-2">
                    <span className="text-[#6B7280]">Co-Authors:</span>
                    <span className="ml-2 font-medium">
                      {book.coAuthors.map((a) => a.name).join(", ")}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[#6B7280]">Language:</span>
                  <span className="ml-2">{book.language?.name || "—"}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Publisher:</span>
                  <span className="ml-2">{book.publisher?.name || "—"}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Published Year:</span>
                  <span className="ml-2">{book.publishedYear || "—"}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Pages:</span>
                  <span className="ml-2">{book.pages || "—"}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Staff Pick:</span>
                  <span className="ml-2">{book.isStaffPick ? "★ Yes" : "☆ No"}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">New Release:</span>
                  <span className="ml-2">
                    {book.isNewRelease
                      ? `🆕 Yes (Priority: ${book.newReleasePriority ?? "—"})`
                      : "☆ No"}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Best Seller:</span>
                  <span className="ml-2">
                    {book.isBestSeller
                      ? `🔥 Yes (Priority: ${book.bestSellerPriority ?? "—"})`
                      : "☆ No"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Classification */}
          <div className="border-t border-[#F3F4F6] pt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Classification
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-4 text-[13px]">
              <div>
                <span className="text-[#6B7280]">Category:</span>
                <div className="font-medium">{book.productCategory?.name || "—"}</div>
              </div>
              <div>
                <span className="text-[#6B7280]">Genre:</span>
                <div className="font-medium">{book.genre?.name || "—"}</div>
              </div>
              <div>
                <span className="text-[#6B7280]">Board:</span>
                <div className="font-medium">{book.board?.name || "—"}</div>
              </div>
              <div>
                <span className="text-[#6B7280]">Class:</span>
                <div className="font-medium">
                  {book.schoolClass?.name || book.class?.name || "—"}
                </div>
              </div>
              <div>
                <span className="text-[#6B7280]">Subject:</span>
                <div className="font-medium">{book.subject?.name || "—"}</div>
              </div>
            </div>
          </div>

          {/* Pricing & Inventory */}
          <div className="border-t border-[#F3F4F6] pt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Pricing & Inventory
            </h3>
            <div className="mt-2 grid grid-cols-4 gap-4 text-[13px]">
              <div>
                <span className="text-[#6B7280]">MRP:</span>
                <div className="font-medium text-[#9CA3AF] line-through">
                  {formatPrice(book.price, book.currency)}
                </div>
              </div>
              <div>
                <span className="text-[#6B7280]">Selling Price:</span>
                <div className="font-medium text-[#166534]">
                  {formatPrice(book.discountPrice ?? book.price, book.currency)}
                </div>
              </div>
              <div>
                <span className="text-[#6B7280]">Stock:</span>
                <div
                  className={
                    "font-medium " +
                    (book.quantity === 0
                      ? "text-[#EF4444]"
                      : book.quantity <= 10
                        ? "text-[#F59E0B]"
                        : "text-[#111827]")
                  }
                >
                  {book.quantity}
                </div>
              </div>
              <div>
                <span className="text-[#6B7280]">Weight:</span>
                <div className="font-medium">{book.weight || 0.5} kg</div>
              </div>
            </div>
          </div>

          {/* Ratings */}
          <div className="border-t border-[#F3F4F6] pt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Ratings
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <span className="text-[#6B7280]">Average Rating:</span>
                <div className="font-medium text-[#F59E0B]">{book.averageRating || "0.00"} ★</div>
              </div>
              <div>
                <span className="text-[#6B7280]">Total Ratings:</span>
                <div className="font-medium">{book.totalRatings || 0}</div>
              </div>
            </div>
          </div>

          {/* Description */}
          {book.description && (
            <div className="border-t border-[#F3F4F6] pt-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Description
              </h3>
              <p className="mt-2 text-[13px] text-[#374151] leading-relaxed">{book.description}</p>
            </div>
          )}

          {/* Insider Images */}
          {book.insiderImages && book.insiderImages.length > 0 && (
            <div className="border-t border-[#F3F4F6] pt-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Insider Images
              </h3>
              <div className="mt-2 flex flex-wrap gap-3">
                {book.insiderImages.map((img, idx) => (
                  <img
                    key={idx}
                    src={img.url}
                    alt={`Insider ${idx + 1}`}
                    className="h-24 w-24 rounded-md object-cover border border-[#E5E7EB] hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => { if (safeWebUrl(img.url)) openSafeWebUrl(img.url); }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="border-t border-[#F3F4F6] pt-4 text-[11px] text-[#6B7280]">
            <div className="flex flex-wrap gap-6">
              <span>Created: {new Date(book.createdAt).toLocaleString()}</span>
              <span>Updated: {new Date(book.updatedAt).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-white px-6 py-3">
          <button
            onClick={onClose}
            className="h-8 rounded-md border border-[#E5E7EB] bg-white px-4 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── BookSheet ────────────────────────────────────────────────────────────────

interface BookSheetProps {
  bookId: string | null; // null = new book
  onClose: () => void;
  onSaved: () => void;
}

function BookSheet({ bookId, onClose, onSaved }: BookSheetProps) {
  const dispatch = useAppDispatch();
  const { saving, error } = useAppSelector((s) => s.books);
  const isEdit = !!bookId;

  const [loadingBook, setLoadingBook] = useState(isEdit);
  const [form, setForm] = useState<CreateBookPayload>({ ...EMPTY });
  const [authorLabel, setAuthorLabel] = useState<string | undefined>(undefined);
  const [publisherLabel, setPublisherLabel] = useState<string | undefined>(undefined);

  // Dropdowns
  const [authors, setAuthors] = useState<DropdownItem[]>([]);
  const [authorPage, setAuthorPage] = useState(1);
  const [authorTotal, setAuthorTotal] = useState(0);
  const [authorLoading, setAuthorLoading] = useState(false);
  const [authorSearch, setAuthorSearch] = useState("");
  const [coAuthorSearch, setCoAuthorSearch] = useState("");
  const [categories, setCategories] = useState<DropdownItem[]>([]);
  const [genres, setGenres] = useState<DropdownItem[]>([]);
  const [languages, setLanguages] = useState<BookLanguage[]>([]);
  const [boards, setBoards] = useState<DropdownItem[]>([]);
  const [classes, setClasses] = useState<BookClass[]>([]);
  const [subjects, setSubjects] = useState<BookSubject[]>([]);
  const [publishers, setPublishers] = useState<DropdownItem[]>([]);
  const [publisherPage, setPublisherPage] = useState(1);
  const [publisherTotal, setPublisherTotal] = useState(0);
  const [publisherLoading, setPublisherLoading] = useState(false);
  const [publisherSearch, setPublisherSearch] = useState("");

  // Cover upload
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Insider images
  const [insiderImages, setInsiderImages] = useState<BookInsiderImage[]>([]);
  const [insiderFiles, setInsiderFiles] = useState<File[]>([]);
  const insiderFileRef = useRef<HTMLInputElement>(null);
  const [uploadingInsider, setUploadingInsider] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);

  // Load book data from API when editing
  useEffect(() => {
    if (!bookId) return;
    setLoadingBook(true);
    booksService
      .findOne(bookId)
      .then((book: BookItem) => {
        setForm({
          title: book.title,
          authorId: book.authorId ?? "",
          coAuthorIds: book.coAuthors?.map((a: any) => a.id) ?? [],
          productCategoryId: book.productCategoryId ?? "",
          publisherId: (book as any).publisher?.id ?? (book as any).publisherId ?? "",
          boardId: book.boardId ?? "",
          classId: book.classId ?? "",
          subjectId: book.subjectId ?? "",
          genreId: book.genreId ?? "",
          languageId: book.languageId ?? "",
          description: book.description ?? "",
          publisher: typeof book.publisher === "string" ? book.publisher : "",
          publishedYear: book.publishedYear ?? "",
          pages: book.pages ?? undefined,
          price: book.price ? parseFloat(book.price as any) : undefined,
          discountPrice: book.discountPrice ? parseFloat(book.discountPrice as any) : undefined,
          quantity: book.quantity,
          weight: book.weight ?? 0.5,
          isStaffPick: book.isStaffPick ?? false,
          isNewRelease: book.isNewRelease ?? false,
          newReleasePriority: book.newReleasePriority ?? null,
          isBestSeller: book.isBestSeller ?? false,
          bestSellerPriority: book.bestSellerPriority ?? null,
          status: book.status,
        });
        setCoverPreview(book.coverImage ?? null);
        setInsiderImages(book.insiderImages ?? []);
        setAuthorLabel((book as any).author?.name ?? undefined);
        setPublisherLabel((book as any).publisher?.name ?? undefined);
      })
      .catch(() => {})
      .finally(() => setLoadingBook(false));
  }, [bookId]);

  const loadMoreAuthors = async (page: number, search = authorSearch) => {
    if (authorLoading) return;
    setAuthorLoading(true);
    const res = await catalogApi.authors(page, 20, search || undefined);
    setAuthors((prev) => (page === 1 ? res.items : [...prev, ...res.items]));
    setAuthorTotal(res.total);
    setAuthorPage(page);
    setAuthorLoading(false);
  };

  const loadMorePublishers = async (page: number, search = publisherSearch) => {
    if (publisherLoading) return;
    setPublisherLoading(true);
    const res = await catalogApi.publishers(page, 20, search || undefined);
    setPublishers((prev) => (page === 1 ? res.items : [...prev, ...res.items]));
    setPublisherTotal(res.total);
    setPublisherPage(page);
    setPublisherLoading(false);
  };

  useEffect(() => {
    loadMoreAuthors(1, "");
    catalogApi.productCategories().then((c) => {
      setCategories(c);
    });
    catalogApi.genres().then((g) => {
      setGenres(g);
    });
    catalogApi.languages().then((l) => {
      setLanguages(l);
    });
    catalogApi.boards().then((b) => {
      setBoards(b);
    });
    loadMorePublishers(1, "");
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadMoreAuthors(1, authorSearch), 300);
    return () => clearTimeout(t);
  }, [authorSearch]);

  useEffect(() => {
    const t = setTimeout(() => loadMorePublishers(1, publisherSearch), 300);
    return () => clearTimeout(t);
  }, [publisherSearch]);

  // When board changes, load classes
  useEffect(() => {
    if (!form.boardId) {
      setClasses([]);
      setSubjects([]);
      return;
    }
    catalogApi.classesByBoard(form.boardId).then(setClasses);
    setForm((f) => ({ ...f, classId: "", subjectId: "" }));
    setSubjects([]);
  }, [form.boardId]);

  // When class changes, load subjects
  useEffect(() => {
    if (!form.boardId || !form.classId) {
      setSubjects([]);
      return;
    }
    catalogApi.subjectsByBoardClass(form.boardId, form.classId).then(setSubjects);
    setForm((f) => ({ ...f, subjectId: "" }));
  }, [form.classId]);

  const set = (k: keyof CreateBookPayload, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleInsiderFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setInsiderFiles((prev) => [...prev, ...files]);
  };

  const removeInsiderFile = (index: number) => {
    setInsiderFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const payload: CreateBookPayload = {
      ...form,
      authorId: form.authorId || undefined,
      productCategoryId: form.productCategoryId || undefined,
      publisherId: form.publisherId || undefined,
      boardId: form.boardId || undefined,
      classId: form.classId || undefined,
      subjectId: form.subjectId || undefined,
      genreId: form.genreId || undefined,
      languageId: form.languageId || undefined,
    };

    let result: any;
    if (isEdit) {
      result = await dispatch(updateBook({ id: bookId!, data: payload }));
    } else {
      result = await dispatch(createBook(payload));
    }

    if (result.meta.requestStatus === "rejected") {
      setSubmitError(result.payload as string);
      return;
    }

    // Upload cover if selected (only possible after book exists)
    const savedBookId = isEdit ? bookId! : result.payload?.data?.id;
    if (coverFile && savedBookId) {
      try {
        await booksService.uploadCover(savedBookId, coverFile);
      } catch {
        /* non-fatal */
      }
    }

    // Upload insider images if any (only for existing books)
    if (insiderFiles.length > 0 && savedBookId) {
      setUploadingInsider(true);
      try {
        await booksService.uploadInsiderImages(savedBookId, insiderFiles);
        setInsiderFiles([]);
      } catch (err) {}
      setUploadingInsider(false);
    }

    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-4xl flex-col bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">
              {isEdit ? "Edit book" : "New book"}
            </div>
            <div className="text-[15px] font-semibold">{form.title || "Untitled"}</div>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {loadingBook && (
              <div className="flex items-center justify-center py-16">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
              </div>
            )}

            {!loadingBook && (submitError || error) && (
              <div className="rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#B91C1C]">
                {submitError || error}
              </div>
            )}

            {!loadingBook && (
              <>
                <Section title="Basic Information">
                  <Field label="Title *" full>
                    <input
                      required
                      value={form.title}
                      onChange={(e) => set("title", e.target.value)}
                      className={input()}
                      placeholder="Book title"
                    />
                  </Field>
                  <Field label="Author">
                    <InfiniteSelect
                      value={form.authorId ?? ""}
                      onChange={(v) => set("authorId", v)}
                      options={authors}
                      total={authorTotal}
                      loading={authorLoading}
                      onLoadMore={() => loadMoreAuthors(authorPage + 1)}
                      placeholder="Select author"
                      initialLabel={authorLabel}
                      search={authorSearch}
                      onSearch={setAuthorSearch}
                    />
                  </Field>
                  <Field label="Co-Authors" full>
                    <div className="flex flex-col gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2 py-1.5">
                      <input
                        value={coAuthorSearch}
                        onChange={(e) => setCoAuthorSearch(e.target.value)}
                        placeholder="Search co-authors…"
                        className="h-7 w-full rounded border border-[#E5E7EB] px-2 text-[11px] outline-none focus:border-[#4F46E5]"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {authors
                          .filter(
                            (a) =>
                              a.id !== form.authorId &&
                              a.name.toLowerCase().includes(coAuthorSearch.toLowerCase()),
                          )
                          .map((a) => {
                            const selected = (form.coAuthorIds ?? []).includes(a.id);
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() =>
                                  set(
                                    "coAuthorIds",
                                    selected
                                      ? (form.coAuthorIds ?? []).filter((id) => id !== a.id)
                                      : [...(form.coAuthorIds ?? []), a.id],
                                  )
                                }
                                className={
                                  "rounded-full px-2 py-0.5 text-[11px] font-medium border transition-colors " +
                                  (selected
                                    ? "bg-[#EEF2FF] border-[#4F46E5] text-[#4F46E5]"
                                    : "bg-[#F9FAFB] border-[#E5E7EB] text-[#6B7280] hover:border-[#4F46E5]")
                                }
                              >
                                {selected ? "✓ " : ""}
                                {a.name}
                              </button>
                            );
                          })}
                        {authors.filter(
                          (a) =>
                            a.id !== form.authorId &&
                            a.name.toLowerCase().includes(coAuthorSearch.toLowerCase()),
                        ).length === 0 && (
                          <span className="text-[11px] text-[#9CA3AF]">No authors found</span>
                        )}
                      </div>
                    </div>
                  </Field>
                  <Field label="Publisher">
                    <InfiniteSelect
                      value={form.publisherId ?? ""}
                      onChange={(v) => set("publisherId", v)}
                      options={publishers}
                      total={publisherTotal}
                      loading={publisherLoading}
                      onLoadMore={() => loadMorePublishers(publisherPage + 1)}
                      placeholder="Select publisher"
                      initialLabel={publisherLabel}
                      search={publisherSearch}
                      onSearch={setPublisherSearch}
                    />
                  </Field>
                  <Field label="Published Year">
                    <input
                      value={form.publishedYear ?? ""}
                      onChange={(e) => set("publishedYear", e.target.value)}
                      className={input()}
                      placeholder="e.g. 2024"
                      maxLength={4}
                    />
                  </Field>
                  <Field label="Pages">
                    <input
                      type="number"
                      min={1}
                      value={form.pages ?? ""}
                      onChange={(e) =>
                        set("pages", e.target.value ? parseInt(e.target.value) : undefined)
                      }
                      className={input()}
                      placeholder="320"
                    />
                  </Field>
                  <Field label="Language">
                    <Select
                      value={form.languageId ?? ""}
                      onChange={(v) => set("languageId", v)}
                      options={languages}
                      placeholder="Select language"
                    />
                  </Field>
                  <Field label="Description" full>
                    <textarea
                      rows={3}
                      value={form.description ?? ""}
                      onChange={(e) => set("description", e.target.value)}
                      className={input() + " h-auto py-2"}
                      placeholder="Book description…"
                    />
                  </Field>
                </Section>

                {/* Classification */}
                <Section title="Classification">
                  <Field label="Product Category">
                    <Select
                      value={form.productCategoryId ?? ""}
                      onChange={(v) => set("productCategoryId", v)}
                      options={categories}
                      placeholder="Select category"
                    />
                  </Field>
                  <Field label="Genre">
                    <Select
                      value={form.genreId ?? ""}
                      onChange={(v) => set("genreId", v)}
                      options={genres}
                      placeholder="Select genre"
                    />
                  </Field>
                  <Field label="Board">
                    <Select
                      value={form.boardId ?? ""}
                      onChange={(v) => set("boardId", v)}
                      options={boards}
                      placeholder="Select board"
                    />
                  </Field>
                  <Field label="Class">
                    <Select
                      value={form.classId ?? ""}
                      onChange={(v) => set("classId", v)}
                      options={classes}
                      placeholder={form.boardId ? "Select class" : "Select board first"}
                      disabled={!form.boardId}
                    />
                  </Field>
                  <Field label="Subject">
                    <Select
                      value={form.subjectId ?? ""}
                      onChange={(v) => set("subjectId", v)}
                      options={subjects}
                      placeholder={form.classId ? "Select subject" : "Select class first"}
                      disabled={!form.classId}
                    />
                  </Field>
                </Section>

                {/* Pricing & Inventory */}
                <Section title="Pricing & Inventory">
                  <Field label="MRP (₹) *">
                    <input
                      required
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.price ?? ""}
                      onChange={(e) => {
                        const mrp = e.target.value ? parseFloat(e.target.value) : undefined;
                        set("price", mrp);
                      }}
                      className={input()}
                      placeholder="499.00"
                    />
                  </Field>
                  <Field label="Selling Price (₹)">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.discountPrice ?? ""}
                      onChange={(e) => {
                        const sp = e.target.value ? parseFloat(e.target.value) : undefined;
                        set("discountPrice", sp);
                      }}
                      className={input()}
                      placeholder="399.00"
                    />
                  </Field>
                  <Field label="Discount %">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={
                          form.price && form.discountPrice && form.discountPrice < form.price
                            ? parseFloat(
                                (((form.price - form.discountPrice) / form.price) * 100).toFixed(2),
                              )
                            : ""
                        }
                        onChange={(e) => {
                          const pct = e.target.value ? parseFloat(e.target.value) : undefined;
                          if (pct !== undefined && form.price) {
                            set(
                              "discountPrice",
                              parseFloat((form.price * (1 - pct / 100)).toFixed(2)),
                            );
                          } else if (!e.target.value) {
                            set("discountPrice", undefined);
                          }
                        }}
                        className={input()}
                        placeholder="e.g. 20"
                      />
                      {form.price && form.discountPrice && form.discountPrice < form.price && (
                        <span className="shrink-0 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-medium text-[#166534]">
                          {Math.round(((form.price - form.discountPrice) / form.price) * 100)}% off
                        </span>
                      )}
                    </div>
                  </Field>
                  <Field label="Stock Quantity">
                    <input
                      type="number"
                      min={0}
                      value={form.quantity ?? 0}
                      onChange={(e) => set("quantity", parseInt(e.target.value) || 0)}
                      className={input()}
                    />
                  </Field>
                  <Field label="Weight (kg)">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={form.weight ?? 0.5}
                      onChange={(e) =>
                        set("weight", e.target.value ? parseFloat(e.target.value) : 0.5)
                      }
                      className={input()}
                      placeholder="0.5"
                    />
                  </Field>
                  <Field label="Status">
                    <select
                      value={form.status ?? "ACTIVE"}
                      onChange={(e) => set("status", e.target.value)}
                      className={input()}
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="DEACTIVE">Deactive</option>
                    </select>
                  </Field>
                  <Field label="Staff Pick">
                    <label
                      className={
                        "flex h-8 items-center gap-2 text-[12px] " +
                        ((form.quantity ?? 0) === 0
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-pointer")
                      }
                    >
                      <input
                        type="checkbox"
                        checked={!!form.isStaffPick}
                        disabled={(form.quantity ?? 0) === 0}
                        onChange={(e) => set("isStaffPick", e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#4F46E5]"
                      />
                      Mark as Staff Pick
                      {(form.quantity ?? 0) === 0 && (
                        <span className="text-[10px] text-[#EF4444]">(out of stock)</span>
                      )}
                    </label>
                  </Field>
                  <Field label="New Release">
                    <label
                      className={
                        "flex h-8 items-center gap-2 text-[12px] " +
                        ((form.quantity ?? 0) === 0
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-pointer")
                      }
                    >
                      <input
                        type="checkbox"
                        checked={!!form.isNewRelease}
                        disabled={(form.quantity ?? 0) === 0}
                        onChange={(e) => set("isNewRelease", e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#4F46E5]"
                      />
                      Mark as New Release
                      {(form.quantity ?? 0) === 0 && (
                        <span className="text-[10px] text-[#EF4444]">(out of stock)</span>
                      )}
                    </label>
                  </Field>
                  {form.isNewRelease && (
                    <Field label="New Release Priority">
                      <input
                        type="number"
                        min={1}
                        value={form.newReleasePriority ?? ""}
                        onChange={(e) =>
                          set(
                            "newReleasePriority",
                            e.target.value ? parseInt(e.target.value) : null,
                          )
                        }
                        className={input()}
                        placeholder="1 = highest priority"
                      />
                    </Field>
                  )}
                  <Field label="Best Seller">
                    <label
                      className={
                        "flex h-8 items-center gap-2 text-[12px] " +
                        ((form.quantity ?? 0) === 0
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-pointer")
                      }
                    >
                      <input
                        type="checkbox"
                        checked={!!form.isBestSeller}
                        disabled={(form.quantity ?? 0) === 0}
                        onChange={(e) => set("isBestSeller", e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#4F46E5]"
                      />
                      Mark as Best Seller
                      {(form.quantity ?? 0) === 0 && (
                        <span className="text-[10px] text-[#EF4444]">(out of stock)</span>
                      )}
                    </label>
                  </Field>
                  {form.isBestSeller && (
                    <Field label="Best Seller Priority">
                      <input
                        type="number"
                        min={1}
                        value={form.bestSellerPriority ?? ""}
                        onChange={(e) =>
                          set(
                            "bestSellerPriority",
                            e.target.value ? parseInt(e.target.value) : null,
                          )
                        }
                        className={input()}
                        placeholder="1 = highest priority"
                      />
                    </Field>
                  )}
                </Section>

                {/* Cover Image */}
                <Section title="Cover Image">
                  <div className="col-span-3 flex items-start gap-4">
                    <div className="h-32 w-24 flex-shrink-0 overflow-hidden rounded-md border border-[#E5E7EB] bg-[#F9FAFB]">
                      {coverPreview ? (
                        <img
                          src={coverPreview}
                          alt="cover"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-[#9CA3AF]">
                          No image
                        </div>
                      )}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="flex h-8 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {coverPreview ? "Change cover" : "Upload cover"}
                      </button>
                      <p className="mt-1.5 text-[10.5px] text-[#9CA3AF]">JPEG or PNG, max 5 MB.</p>
                      {!isEdit && coverFile && (
                        <p className="mt-1 text-[10.5px] text-[#F59E0B]">
                          Cover will be uploaded after the book is created.
                        </p>
                      )}
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/jpeg,image/png"
                        className="hidden"
                        onChange={handleCoverChange}
                      />
                    </div>
                  </div>
                </Section>

                {/* Insider Images */}
                <Section title="Insider Images">
                  <div className="col-span-3 space-y-3">
                    <button
                      type="button"
                      onClick={() => insiderFileRef.current?.click()}
                      className="flex h-8 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Add insider images
                    </button>
                    <input
                      ref={insiderFileRef}
                      type="file"
                      accept="image/jpeg,image/png"
                      multiple
                      className="hidden"
                      onChange={handleInsiderFilesChange}
                    />
                    {insiderFiles.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {insiderFiles.map((file, idx) => (
                          <div key={`new-${idx}`} className="relative group">
                            <img
                              src={URL.createObjectURL(file)}
                              alt={`insider-${idx}`}
                              className="h-16 w-16 rounded-md object-cover border border-[#E5E7EB]"
                            />
                            <button aria-label="Remove item"
                              type="button"
                              onClick={() => removeInsiderFile(idx)}
                              className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#EF4444] text-white opacity-0 group-hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {insiderImages.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {insiderImages.map((img, idx) => (
                          <img
                            key={`existing-${idx}`}
                            src={img.url}
                            alt={`insider-${idx}`}
                            className="h-16 w-16 rounded-md object-cover border border-[#E5E7EB]"
                          />
                        ))}
                      </div>
                    )}
                    <p className="text-[10.5px] text-[#9CA3AF]">
                      Select multiple images. They will be uploaded when you save.
                    </p>
                  </div>
                </Section>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingInsider}
              className="h-8 rounded-md bg-[#353583] px-4 text-[12px] font-medium text-white disabled:opacity-60"
            >
              {saving || uploadingInsider ? "Saving…" : isEdit ? "Save changes" : "Create book"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
        {title}
      </div>
      <div className="grid grid-cols-3 gap-3">{children}</div>
    </div>
  );
}

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <div className={full ? "col-span-3" : ""}>
      <label className="mb-1 block text-[11px] font-medium text-[#374151]">{label}</label>
      {children}
    </div>
  );
}

function InfiniteSelect({
  value,
  onChange,
  options,
  total,
  loading,
  onLoadMore,
  placeholder,
  initialLabel,
  search,
  onSearch,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { id: string; name: string }[];
  total: number;
  loading: boolean;
  onLoadMore: () => void;
  placeholder?: string;
  initialLabel?: string;
  search?: string;
  onSearch?: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const hasMore = options.length < total;
  const selected = options.find((o) => o.id === value);
  const displayLabel = selected?.name ?? (value && initialLabel ? initialLabel : undefined);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el || loading || !hasMore) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 20) onLoadMore();
  };

  useEffect(() => {
    if (open && onSearch) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={input() + " flex items-center justify-between text-left"}
      >
        <span className={displayLabel ? "" : "text-[#9CA3AF]"}>
          {displayLabel ?? placeholder ?? "Select…"}
        </span>
        <span className="ml-1 text-[#9CA3AF]">▾</span>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-[#E5E7EB] bg-white shadow-lg">
          {onSearch && (
            <div className="border-b border-[#E5E7EB] px-2 py-1.5">
              <input
                ref={searchRef}
                value={search ?? ""}
                onChange={(e) => onSearch(e.target.value)}
                placeholder="Search…"
                className="h-7 w-full rounded border border-[#E5E7EB] px-2 text-[11px] outline-none focus:border-[#4F46E5]"
              />
            </div>
          )}
          <div ref={listRef} onScroll={handleScroll} className="max-h-48 overflow-y-auto">
            <div
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="cursor-pointer px-2 py-1.5 text-[12px] text-[#9CA3AF] hover:bg-[#F9FAFB]"
            >
              {placeholder ?? "Select…"}
            </div>
            {options.map((o) => (
              <div
                key={o.id}
                onClick={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
                className={
                  "cursor-pointer px-2 py-1.5 text-[12px] hover:bg-[#F3F4F6] " +
                  (o.id === value ? "bg-[#EEF2FF] text-[#4F46E5] font-medium" : "text-[#111827]")
                }
              >
                {o.name}
              </div>
            ))}
            {loading && <div className="px-2 py-1.5 text-[11px] text-[#9CA3AF]">Loading…</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { id: string; name: string }[];
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={input() + (disabled ? " opacity-50 cursor-not-allowed" : "")}
    >
      <option value="">{placeholder ?? "Select…"}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );
}

function input() {
  return "h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none focus:border-[#4F46E5] focus:ring-1 focus:ring-[#EEF2FF]";
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-[#DCFCE7] text-[#166534]",
    DEACTIVE: "bg-[#F3F4F6] text-[#4B5563]",
    DELETED: "bg-[#FEE2E2] text-[#991B1B]",
    PENDING: "bg-[#FEF9C3] text-[#854D0E]",
    OUT_OF_STOCK: "bg-[#FEE2E2] text-[#991B1B]",
  };
  return (
    <span
      className={
        "rounded-full px-2 py-0.5 text-[10px] font-medium " +
        (map[status] ?? "bg-[#F3F4F6] text-[#4B5563]")
      }
    >
      {status}
    </span>
  );
}
