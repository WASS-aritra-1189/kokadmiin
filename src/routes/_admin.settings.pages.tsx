import { lazy, Suspense, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { pagesService, PAGE_TYPES, type Page } from "@/services/pages.service";
import { toast } from "sonner";
import { FileText, Pencil, Plus, X, Loader2, ShieldCheck } from "lucide-react";
import { WorkspaceDrawer } from "@/components/admin/WorkspaceDrawer";
import { ListSearch, SearchMatch } from "@/components/admin/ListTools";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { sanitizePolicyHtml } from "@/lib/policy-html";
import { getErrorMessage } from "@/lib/axios";

const PolicyEditor = lazy(() =>
  import("@/components/admin/PolicyEditor").then((module) => ({ default: module.PolicyEditor })),
);
const emptyForm = { title: "", pageType: "ABOUT_US", description: "" };
const LIMIT = 20;

export const Route = createFileRoute("/_admin/settings/pages")({
  component: PagesSettings,
  head: () => ({ meta: [{ title: "Pages — KOK Books" }] }),
});

function PagesSettings() {
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editPage, setEditPage] = useState<Page | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const settledQuery = useDebouncedValue(query);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["content-pages", page, statusFilter, settledQuery],
    queryFn: () =>
      pagesService.getAll({
        page,
        limit: LIMIT,
        ...(statusFilter ? { status: [statusFilter] } : {}),
        ...(settledQuery ? { search: settledQuery } : {}),
      }),
    enabled: query === settledQuery,
  });
  const pages = data?.data || [];
  const total = data?.total ?? pages.length;
  const busy = isLoading || isFetching || query !== settledQuery;

  const closeForm = () => {
    setShowForm(false);
    setEditPage(null);
    setFormData(emptyForm);
    setSaveError(null);
  };
  const openForm = (record?: Page) => {
    setEditPage(record || null);
    setFormData(
      record
        ? {
            title: record.title || "",
            pageType: record.pageType || "ABOUT_US",
            description: record.description || "",
          }
        : emptyForm,
    );
    setSaveError(null);
    setShowForm(true);
  };
  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !formData.title.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      const payload = {
        title: formData.title.trim(),
        pageType: formData.pageType,
        description: sanitizePolicyHtml(formData.description),
      };
      if (editPage) await pagesService.update(editPage.id, payload);
      else await pagesService.create(payload);
      toast.success(editPage ? "Page saved successfully" : "Page created successfully");
      closeForm();
      if (!editPage && page !== 1) setPage(1);
      else await refetch();
    } catch (error: unknown) {
      setSaveError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  const handleStatusChange = async (id: string, status: string) => {
    if (pendingStatus) return;
    setPendingStatus(id);
    try {
      await pagesService.updateStatus(id, status);
      toast.success("Status updated successfully");
      await refetch();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setPendingStatus(null);
    }
  };

  return (
    <div className="p-6">
      <p className="text-[11px] font-medium uppercase tracking-wider text-[#687087]">Content</p>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Pages</h1>
          <p role="status" className="mt-2 text-sm text-[#687087]">
            {busy
              ? "Loading pages…"
              : isError
                ? "Pages could not be loaded"
                : `${total} ${total === 1 ? "page" : "pages"}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openForm()}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#353583] px-4 text-sm font-medium text-white hover:bg-[#292966]"
        >
          <Plus className="h-4 w-4" />
          Add New Page
        </button>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[#dfe4ef] bg-white p-4">
        <ListSearch
          label="Search pages"
          placeholder="Search page titles…"
          value={query}
          busy={busy}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
        <label className="flex items-center gap-2 text-xs text-[#687087]">
          Status
          <select
            aria-label="Filter pages by status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border bg-white px-3 text-xs text-[#444762]"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DEACTIVE">Deactive</option>
            <option value="PENDING">Pending</option>
          </select>
        </label>
        {(query || statusFilter) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("");
              setPage(1);
            }}
            className="text-xs font-medium text-[#353583] hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#dfe4ef] bg-white">
        {busy ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 p-12 text-sm text-[#687087]"
          >
            <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            Loading pages…
          </div>
        ) : isError ? (
          <div role="alert" className="p-10 text-center text-sm text-[#b3261e]">
            Could not load pages.{" "}
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : !pages.length ? (
          <div className="flex flex-col items-center p-12 text-center">
            <FileText className="h-9 w-9 text-[#a5a7c8]" />
            <h2 className="mt-4 text-base font-semibold text-[#444762]">No pages found</h2>
            <p className="mt-2 text-sm text-[#687087]">
              {query || statusFilter
                ? "Try another search or reset your filters."
                : "Add a page to manage your store’s policies and information."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#edf0f6]">
            {pages.map((record) => (
              <li
                key={record.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:bg-[#fafbfe] sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ededfa] text-[#353583]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => openForm(record)}
                      className="break-words rounded text-left text-sm font-semibold text-[#252747] underline-offset-4 hover:underline"
                    >
                      <SearchMatch text={record.title} query={query} />
                    </button>
                    <p className="mt-1 text-xs text-[#687087]">
                      {PAGE_TYPES.find((type) => type.value === record.pageType)?.label ||
                        record.pageType}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label={`Status for ${record.title}`}
                    value={record.status}
                    disabled={!!pendingStatus}
                    onChange={(event) => void handleStatusChange(record.id, event.target.value)}
                    className={`h-9 rounded-lg border border-[#dfe4ef] px-3 text-xs ${record.status === "ACTIVE" ? "bg-[#eff8f1] text-[#137333]" : record.status === "PENDING" ? "bg-[#fff8e5] text-[#946600]" : "bg-[#f3f4f6] text-[#687087]"}`}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="DEACTIVE">Deactive</option>
                    <option value="PENDING">Pending</option>
                  </select>
                  {pendingStatus === record.id && (
                    <Loader2 aria-label="Updating status" className="h-4 w-4 animate-spin" />
                  )}
                  <button
                    type="button"
                    aria-label={`Edit ${record.title}`}
                    onClick={() => openForm(record)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#dfe4ef] px-3 text-xs font-medium text-[#353583] hover:bg-[#ededfa]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!busy && !isError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0f6] px-5 py-3 text-xs text-[#687087]">
            <span>
              {pages.length} shown · {total} total
            </span>
            <PaginationBar
              page={page}
              totalPages={Math.max(1, Math.ceil(total / LIMIT))}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
      <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-[#687087]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        Manage policy content here and use each page’s status to control its availability.
      </p>

      {showForm && (
        <WorkspaceDrawer
          title={editPage ? "Edit Page" : "Add New Page"}
          description="Write and format your page content, preview it, and save your changes."
          busy={saving}
          onClose={closeForm}
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#dfe4ef] px-5 py-4">
            <div>
              <p className="text-xs text-[#687087]">Content / Pages</p>
              <h2 className="mt-1 text-lg font-semibold text-[#252747]">
                {editPage ? "Edit Page" : "Add New Page"}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close page editor"
              disabled={saving}
              onClick={closeForm}
              className="rounded-lg p-2 text-[#687087] hover:bg-[#ededfa]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
            <fieldset disabled={saving} className="min-w-0 flex-1 space-y-5 overflow-y-auto p-5">
              {saveError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#f2b8b5] bg-[#fff4f2] p-3 text-sm text-[#b3261e]"
                >
                  {saveError}
                </div>
              )}
              <div>
                <label
                  htmlFor="page-title"
                  className="mb-2 block text-xs font-semibold text-[#444762]"
                >
                  Page Title <span aria-hidden="true">*</span>
                </label>
                <input
                  id="page-title"
                  type="text"
                  required
                  value={formData.title}
                  onChange={(event) =>
                    setFormData((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="e.g. Privacy Policy"
                  className="h-11 w-full border bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="page-type"
                  className="mb-2 block text-xs font-semibold text-[#444762]"
                >
                  Page Type
                </label>
                <select
                  id="page-type"
                  value={formData.pageType}
                  onChange={(event) =>
                    setFormData((current) => ({ ...current, pageType: event.target.value }))
                  }
                  className="h-11 w-full border bg-white px-3 text-sm"
                >
                  {!PAGE_TYPES.some((type) => type.value === formData.pageType) && (
                    <option value={formData.pageType}>{formData.pageType}</option>
                  )}
                  {PAGE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <Suspense
                fallback={
                  <div role="status" className="rounded-xl border p-8 text-sm text-[#687087]">
                    Loading rich text editor…
                  </div>
                }
              >
                <PolicyEditor
                  value={formData.description}
                  onChange={(description) =>
                    setFormData((current) => ({ ...current, description }))
                  }
                  disabled={saving}
                />
              </Suspense>
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfe4ef] bg-[#fafbfe] px-5 py-4">
              <span className="text-xs text-[#687087]">Changes are saved with Save Page.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="h-10 rounded-lg border border-[#dfe4ef] bg-white px-4 text-xs font-medium text-[#555570]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !formData.title.trim()}
                  aria-busy={saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#353583] px-4 text-xs font-semibold text-white hover:bg-[#292966] disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? "Saving…" : "Save Page"}
                </button>
              </div>
            </div>
          </form>
        </WorkspaceDrawer>
      )}
    </div>
  );
}
