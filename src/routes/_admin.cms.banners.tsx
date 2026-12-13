import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  Loader2,
  Plus,
  Trash2,
  X,
  ImageIcon,
  Pencil,
  Eye,
  ExternalLink,
  Upload,
  LayoutGrid,
  Rows3,
  Link2,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import {
  bannerService,
  resolveBannerImage,
  type Banner,
  type BannerStatus,
} from "@/services/banner.service";
import { WorkspaceDrawer } from "@/components/admin/WorkspaceDrawer";
import { ListSearch, ListSummary, SearchMatch } from "@/components/admin/ListTools";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { isSafeBannerLink, validateBannerFields, validateBannerFile } from "@/lib/banner-security";
import { getErrorMessage } from "@/lib/axios";
import { isAxiosError } from "axios";

export const Route = createFileRoute("/_admin/cms/banners")({ component: BannersPage });
const STATUSES: BannerStatus[] = ["ACTIVE", "DEACTIVE", "PENDING"];
const STATUS_COLORS: Record<BannerStatus, string> = {
  ACTIVE: "bg-[#eaf6ed] text-[#137333]",
  DEACTIVE: "bg-[#f0f1f6] text-[#687087]",
  PENDING: "bg-[#fff7df] text-[#946600]",
  DELETED: "bg-[#fff0ee] text-[#b3261e]",
};
function errorMessage(error: unknown) {
  return isAxiosError(error)
    ? getErrorMessage(error)
    : error instanceof Error
      ? error.message
      : "Something went wrong. Please try again.";
}
function bannerName(banner: Banner) {
  return banner.title || "Untitled banner";
}

function BannersPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<BannerStatus | "">("ACTIVE");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [form, setForm] = useState<{ banner?: Banner } | null>(null);
  const [preview, setPreview] = useState<Banner | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["content-banners", page, statusFilter],
    queryFn: () => bannerService.getAll({ page, limit: 20, status: statusFilter || undefined }),
  });
  const banners = data?.data.data || [];
  const total = data?.data.total || 0;
  const visible = banners.filter((banner) =>
    `${banner.title || ""} ${banner.linkUrl || ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const busy = isLoading || isFetching;

  const changeStatus = async (banner: Banner, status: BannerStatus) => {
    if (pendingId || deleting) return;
    setPendingId(banner.id);
    try {
      await bannerService.changeStatus(banner.id, status);
      toast.success("Banner status updated");
      await refetch();
    } catch (error: unknown) {
      toast.error(errorMessage(error));
    } finally {
      setPendingId(null);
    }
  };
  const remove = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await bannerService.delete(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Banner deleted");
      if (page > 1 && banners.length === 1) setPage((current) => current - 1);
      else await refetch();
    } catch (error: unknown) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-6">
      <p className="text-[11px] font-medium uppercase tracking-wider text-[#687087]">Content</p>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Banners</h1>
          <p role="status" className="mt-2 text-sm text-[#687087]">
            {busy
              ? "Loading banners…"
              : isError
                ? "Banners could not be loaded"
                : `${total} ${total === 1 ? "banner" : "banners"}`}{" "}
            · Manage your storefront’s visual highlights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm({})}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#353583] px-4 text-sm font-semibold text-white hover:bg-[#292966]"
        >
          <Plus className="h-4 w-4" />
          Upload Banner
        </button>
      </div>
      <ListSummary
        items={[
          {
            label: "Matching banners",
            value: busy || isError ? "—" : total,
            detail: "Across all pages · current status filter",
          },
          {
            label: "Active",
            value:
              busy || isError ? "—" : banners.filter((banner) => banner.status === "ACTIVE").length,
            detail: "On the current page",
          },
          {
            label: "With destination links",
            value:
              busy || isError
                ? "—"
                : banners.filter((banner) => banner.linkUrl && isSafeBannerLink(banner.linkUrl))
                    .length,
            detail: "Valid destinations · this page",
          },
        ]}
      />
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#dfe4ef] bg-white p-4">
        <ListSearch
          label="Search banners on this page"
          placeholder="Search this page by title or destination…"
          value={query}
          onChange={setQuery}
        />
        <label className="flex items-center gap-2 text-xs text-[#687087]">
          Status
          <select
            aria-label="Filter banners by status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as BannerStatus | "");
              setPage(1);
            }}
            className="h-10 border bg-white px-3 text-xs"
          >
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status === "DEACTIVE"
                  ? "Inactive"
                  : status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <div
          role="group"
          aria-label="Banner display"
          className="flex rounded-lg border border-[#dfe4ef] bg-[#f7f8fc] p-1"
        >
          {(["grid", "list"] as const).map((mode) => {
            const Icon = mode === "grid" ? LayoutGrid : Rows3;
            return (
              <button
                type="button"
                key={mode}
                aria-label={`${mode === "grid" ? "Grid" : "List"} view`}
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
                className={`rounded-md p-2 ${view === mode ? "bg-white text-[#353583] shadow-sm" : "text-[#687087]"}`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void refetch()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-[#555570] hover:bg-[#ededfa] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
      {!busy && !isError && (
        <p role="status" className="mt-4 text-xs text-[#687087]">
          {visible.length} of {banners.length} banners visible on this page
          {query && <> for “{query}”</>}
        </p>
      )}
      <div className="mt-4">
        {busy ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[#dfe4ef] bg-white p-12 text-sm text-[#687087]"
          >
            <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            Loading banners…
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#f2b8b5] bg-white p-10 text-center text-sm text-[#b3261e]"
          >
            Could not load banners.{" "}
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : !visible.length ? (
          <div className="flex flex-col items-center rounded-2xl border border-[#dfe4ef] bg-white p-12 text-center">
            <ImageIcon className="h-10 w-10 text-[#aaa8ce]" />
            <h2 className="mt-4 text-lg font-semibold">No banners found</h2>
            <p className="mt-2 text-sm text-[#687087]">
              {query
                ? "Try a different title or destination."
                : "Upload a banner or change the status filter."}
            </p>
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-4 text-sm font-semibold text-[#353583] hover:underline"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div
            className={
              view === "grid"
                ? "grid min-w-0 gap-5 md:grid-cols-2 xl:grid-cols-3"
                : "grid min-w-0 gap-4"
            }
          >
            {visible.map((banner) => (
              <BannerCard
                key={`${banner.id}-${banner.image}-${banner.imagePath}`}
                banner={banner}
                query={query}
                list={view === "list"}
                disabled={!!pendingId || deleting}
                pending={pendingId === banner.id}
                onPreview={() => setPreview(banner)}
                onEdit={() => setForm({ banner })}
                onDelete={() => setDeleteTarget(banner)}
                onStatus={(status) => void changeStatus(banner, status)}
              />
            ))}
          </div>
        )}
      </div>
      {!busy && !isError && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#687087]">
          <span>
            {total} total · page {page} of {Math.max(1, Math.ceil(total / 20))}
          </span>
          <PaginationBar
            page={page}
            totalPages={Math.max(1, Math.ceil(total / 20))}
            onPageChange={setPage}
          />
        </div>
      )}
      {form && (
        <BannerForm
          banner={form.banner}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            void refetch();
          }}
        />
      )}
      {preview && (
        <WorkspaceDrawer
          title="Banner preview"
          description="Review the banner image and its destination."
          onClose={() => setPreview(null)}
        >
          <div className="flex items-center justify-between border-b border-[#dfe4ef] p-5">
            <h2 className="text-lg font-semibold">Banner preview</h2>
            <button
              type="button"
              aria-label="Close banner preview"
              onClick={() => setPreview(null)}
              className="rounded-lg p-2 text-[#687087]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            <BannerImage
              banner={preview}
              className="min-h-52 rounded-xl border border-[#dfe4ef] bg-[#f4f5fa]"
              contain
            />
            <h3 className="break-words text-lg font-semibold">{bannerName(preview)}</h3>
            <p className="text-xs text-[#687087]">Status: {preview.status}</p>
            <BannerDestination value={preview.linkUrl} />
          </div>
        </WorkspaceDrawer>
      )}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete banner?"
        description={`“${deleteTarget ? bannerName(deleteTarget) : ""}” will be removed. This action cannot be undone.`}
        loading={deleting}
        onConfirm={() => void remove()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function BannerImage({
  banner,
  className,
  contain = false,
}: {
  banner: Banner;
  className: string;
  contain?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = resolveBannerImage(banner);
  return (
    <div className={`flex items-center justify-center overflow-hidden ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={bannerName(banner)}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`h-full max-h-96 w-full ${contain ? "object-contain" : "object-cover"}`}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex flex-col items-center gap-2 p-8 text-[#9a9cb5]">
          <ImageIcon className="h-9 w-9" />
          <span className="text-xs">Image unavailable</span>
        </div>
      )}
    </div>
  );
}
function BannerDestination({ value }: { value?: string | null }) {
  if (!value?.trim())
    return (
      <p className="inline-flex items-center gap-1.5 text-xs text-[#80889a]">
        <Link2 className="h-3.5 w-3.5" />
        No destination link
      </p>
    );
  if (!isSafeBannerLink(value))
    return (
      <p className="text-xs text-[#b3261e]">
        Unsafe destination blocked. Edit this banner to replace its link.
      </p>
    );
  return (
    <a
      href={value.trim()}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1.5 break-all rounded text-xs text-[#5555a6] underline-offset-4 hover:underline"
    >
      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
      {value}
    </a>
  );
}
function BannerCard({
  banner,
  query,
  list,
  pending,
  disabled,
  onPreview,
  onEdit,
  onDelete,
  onStatus,
}: {
  banner: Banner;
  query: string;
  list: boolean;
  pending: boolean;
  disabled: boolean;
  onPreview: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatus: (status: BannerStatus) => void;
}) {
  return (
    <article
      aria-label={bannerName(banner)}
      className={`overflow-hidden rounded-2xl border border-[#dfe4ef] bg-white transition hover:shadow-md ${list ? "sm:grid sm:grid-cols-[240px_minmax(0,1fr)]" : ""}`}
    >
      <button
        type="button"
        aria-label={`Preview ${bannerName(banner)}`}
        onClick={onPreview}
        className="relative block w-full text-left"
      >
        <BannerImage banner={banner} className="aspect-[16/7] h-full bg-[#f4f5fa]" />
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-sm ${STATUS_COLORS[banner.status] || STATUS_COLORS.PENDING}`}
        >
          {banner.status === "DEACTIVE" ? "Inactive" : banner.status}
        </span>
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[10px] font-medium text-[#353583]">
          <Eye className="h-3 w-3" />
          Preview
        </span>
      </button>
      <div className="min-w-0 space-y-3 p-4">
        <div>
          <h2 className="break-words text-sm font-semibold text-[#252747]">
            <SearchMatch text={bannerName(banner)} query={query} />
          </h2>
          <p className="mt-1 text-[11px] text-[#80889a]">
            {banner.createdAt
              ? `Added ${new Date(banner.createdAt).toLocaleDateString("en-IN")}`
              : "Banner details"}
          </p>
        </div>
        <BannerDestination value={banner.linkUrl} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0f6] pt-3">
          <select
            aria-label={`Status for ${bannerName(banner)}`}
            disabled={disabled || banner.status === "DELETED"}
            value={banner.status}
            onChange={(event) => onStatus(event.target.value as BannerStatus)}
            className="h-9 min-w-0 rounded-lg border bg-white px-2 text-xs text-[#555570]"
          >
            {banner.status === "DELETED" && <option value="DELETED">Deleted</option>}
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status === "DEACTIVE"
                  ? "Inactive"
                  : status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            {pending && (
              <Loader2 aria-label="Updating banner status" className="h-4 w-4 animate-spin" />
            )}
            <button
              type="button"
              disabled={disabled || banner.status === "DELETED"}
              aria-label={`Edit ${bannerName(banner)}`}
              onClick={onEdit}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium text-[#353583] hover:bg-[#ededfa]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-label={`Delete ${bannerName(banner)}`}
              onClick={onDelete}
              className="rounded-lg border border-[#f2d9d6] p-2 text-[#b3261e] hover:bg-[#fff0ee]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function BannerForm({
  banner,
  onClose,
  onSaved,
}: {
  banner?: Banner;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(banner?.title || "Banner");
  const [linkUrl, setLinkUrl] = useState(banner?.linkUrl || "");
  const [status, setStatus] = useState<BannerStatus>(banner?.status || "ACTIVE");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const validationId = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const busy = saving || checking;
  const chooseFile = async (candidate?: File) => {
    if (!candidate || saving) return;
    const id = ++validationId.current;
    setChecking(true);
    setFileError(null);
    setSaveError(null);
    setFile(null);
    try {
      await validateBannerFile(candidate);
      if (mounted.current && id === validationId.current) setFile(candidate);
    } catch (error: unknown) {
      if (mounted.current && id === validationId.current) setFileError(errorMessage(error));
    } finally {
      if (mounted.current && id === validationId.current) setChecking(false);
    }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || fileError) return;
    setSaveError(null);
    try {
      validateBannerFields(title, linkUrl);
      if (!banner && !file) {
        setFileError("Choose a banner image before uploading.");
        return;
      }
      setSaving(true);
      if (banner)
        await bannerService.update(
          banner.id,
          file || undefined,
          status,
          title.trim(),
          linkUrl.trim(),
        );
      else await bannerService.create(file!, status, title.trim(), linkUrl.trim());
      toast.success(banner ? "Banner updated" : "Banner uploaded");
      onSaved();
    } catch (error: unknown) {
      setSaveError(errorMessage(error));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };
  const linkValid = isSafeBannerLink(linkUrl);

  return (
    <WorkspaceDrawer
      title={banner ? "Edit Banner" : "Upload Banner"}
      description="Choose an image, review its destination and save the banner."
      busy={busy}
      onClose={onClose}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#dfe4ef] px-5 py-4">
        <div>
          <p className="text-xs text-[#687087]">Content / Banners</p>
          <h2 className="mt-1 text-lg font-semibold">{banner ? "Edit Banner" : "Upload Banner"}</h2>
        </div>
        <button
          type="button"
          aria-label="Close banner form"
          onClick={onClose}
          disabled={busy}
          className="rounded-lg p-2 text-[#687087]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <fieldset disabled={busy} className="min-w-0 flex-1 space-y-5 overflow-y-auto p-5">
          {saveError && (
            <div
              role="alert"
              className="rounded-xl border border-[#f2b8b5] bg-[#fff4f2] p-3 text-sm text-[#b3261e]"
            >
              {saveError}
            </div>
          )}
          <div>
            <span className="mb-2 block text-xs font-semibold text-[#444762]">
              {banner ? "Banner image · replace if needed" : "Banner image"}
            </span>
            {preview ? (
              <div className="rounded-xl border border-[#dfe4ef] bg-[#f7f8fc] p-3">
                <img
                  src={preview}
                  alt="Selected banner preview"
                  className="max-h-56 w-full rounded-lg object-contain"
                />
              </div>
            ) : banner ? (
              <BannerImage
                banner={banner}
                className="min-h-40 rounded-xl border border-[#dfe4ef] bg-[#f7f8fc]"
                contain
              />
            ) : null}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void chooseFile(event.dataTransfer.files[0]);
              }}
              className={`mt-3 flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition ${dragging ? "border-[#5555a6] bg-[#ededfa]" : "border-[#cbd2e3] bg-[#fafbfe] hover:border-[#5555a6]"}`}
            >
              <Upload className="h-6 w-6 text-[#5555a6]" />
              <span className="text-sm font-semibold text-[#353583]">
                {preview || banner ? "Choose a replacement image" : "Choose image or drop it here"}
              </span>
              <span className="text-xs text-[#687087]">
                JPG, PNG or WebP · up to 5 MB · under 24 megapixels
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Banner image"
              className="hidden"
              onChange={(event) => {
                void chooseFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {checking && (
              <p role="status" className="mt-2 flex items-center gap-2 text-xs text-[#687087]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking image…
              </p>
            )}
            {file && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#687087]">
                <span className="break-all">
                  {file.name} · {(file.size / 1024).toFixed(1)} KB
                </span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="font-medium text-[#353583] hover:underline"
                >
                  {banner ? "Keep current image" : "Remove selected image"}
                </button>
              </div>
            )}
            {fileError && (
              <div
                role="alert"
                className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#b3261e]"
              >
                {fileError}
                <button
                  type="button"
                  onClick={() => {
                    setFileError(null);
                    setFile(null);
                  }}
                  className="underline"
                >
                  Clear selection
                </button>
              </div>
            )}
          </div>
          <div>
            <label
              htmlFor="banner-title"
              className="mb-2 block text-xs font-semibold text-[#444762]"
            >
              Title
            </label>
            <input
              id="banner-title"
              required
              maxLength={180}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Back-to-school collection"
              className="h-11 w-full border bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="banner-link"
              className="mb-2 block text-xs font-semibold text-[#444762]"
            >
              Destination link <span className="font-normal text-[#80889a]">(optional)</span>
            </label>
            <input
              id="banner-link"
              type="text"
              maxLength={2048}
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              aria-invalid={!linkValid}
              aria-describedby="banner-link-help"
              placeholder="https://kokbooks.com/browse or /browse"
              className="h-11 w-full border bg-white px-3 text-sm"
            />
            <p
              id="banner-link-help"
              className={`mt-2 text-xs leading-5 ${linkValid ? "text-[#80889a]" : "text-[#b3261e]"}`}
            >
              {linkValid
                ? "Use an http:// or https:// URL, or a local path such as /browse."
                : "Unsafe destination blocked. Use a web address or local /path."}
            </p>
          </div>
          <div>
            <label
              htmlFor="banner-status"
              className="mb-2 block text-xs font-semibold text-[#444762]"
            >
              Status
            </label>
            <select
              id="banner-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as BannerStatus)}
              className="h-11 w-full border bg-white px-3 text-sm"
            >
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value === "DEACTIVE"
                    ? "Inactive"
                    : value.charAt(0) + value.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-[#f4f5fa] p-3 text-xs leading-5 text-[#687087]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Image format, file contents, dimensions and destination are checked before upload.
            Choose a status carefully before saving.
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#dfe4ef] bg-[#fafbfe] p-5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-10 rounded-lg border bg-white px-4 text-xs font-medium text-[#555570]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !!fileError || !title.trim() || !linkValid || (!banner && !file)}
            aria-busy={saving}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#353583] px-4 text-xs font-semibold text-white hover:bg-[#292966] disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Saving…" : checking ? "Checking image…" : banner ? "Save changes" : "Upload"}
          </button>
        </div>
      </form>
    </WorkspaceDrawer>
  );
}
