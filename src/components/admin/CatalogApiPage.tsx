import { toast } from "sonner";
import { ListSearch, ListSummary, ListFeedback, SearchMatch } from "./ListTools";
import { WorkspaceDrawer } from "./WorkspaceDrawer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Plus, Upload, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";

const LIMIT = 10;

export interface CatalogColumn<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  align?: "left" | "right";
}

export interface CatalogSheetField {
  key: string;
  label: string;
  required?: boolean;
  type?: "text" | "textarea" | "select" | "email" | "tel";
  options?: { value: string; label: string }[];
  placeholder?: string;
  full?: boolean;
  validate?: (value: string) => string | null; // Return error message or null if valid
}

interface Props<T extends { id: string; status: string; createdAt: string }> {
  title: string;
  description: string;
  newLabel: string;
  columns: CatalogColumn<T>[];
  sheetFields: CatalogSheetField[];
  fetchFn: (params: {
    page: number;
    limit: number;
    search?: string;
    [key: string]: any;
  }) => Promise<any>;
  createFn: (data: any) => Promise<any>;
  updateFn: (id: string, data: any) => Promise<any>;
  changeStatusFn: (id: string, status: string) => Promise<any>;
  deleteFn: (id: string) => Promise<any>;
  defaultForm: Record<string, any>;
  extraSheetContent?: (
    form: Record<string, any>,
    setForm: (f: Record<string, any>) => void,
  ) => ReactNode;
  uploadProfileImageFn?: (id: string, file: File) => Promise<any>;
  profileImageField?: string;
  extraFilters?: ReactNode;
  activeExtraParams?: Record<string, any>;
}

export function CatalogApiPage<T extends { id: string; status: string; createdAt: string }>({
  title,
  description,
  newLabel,
  columns,
  sheetFields,
  fetchFn,
  createFn,
  updateFn,
  changeStatusFn,
  deleteFn,
  defaultForm,
  extraSheetContent,
  uploadProfileImageFn,
  profileImageField,
  extraFilters,
  activeExtraParams,
}: Props<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const settledQuery = useDebouncedValue(q);
  const requestId = useRef(0);
  const [listError, setListError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; item: T | null }>({
    open: false,
    item: null,
  });
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const busy = loading || q !== settledQuery;

  const load = async (p = page, search = settledQuery, request = { cancelled: false }) => {
    const currentRequest = ++requestId.current;
    setListError(null);
    setLoading(true);
    try {
      const res = await fetchFn({
        page: p,
        limit: LIMIT,
        ...(search ? { search } : {}),
        ...(activeExtraParams ?? {}),
      });
      if (request.cancelled || currentRequest !== requestId.current) return;
      // Handle both { data: [], total } and { data: { data: [], total } } shapes
      const inner = Array.isArray(res?.data) ? res : (res?.data ?? res);
      setItems(Array.isArray(inner?.data) ? inner.data : Array.isArray(inner) ? inner : []);
      setTotal(inner?.total ?? res?.total ?? 0);
    } catch {
      if (!request.cancelled && currentRequest === requestId.current)
        setListError("Could not load records. Please refresh the list.");
    } finally {
      if (!request.cancelled && currentRequest === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (q !== settledQuery) return;
    const request = { cancelled: false };
    void load(page, settledQuery, request);
    return () => {
      request.cancelled = true;
    };
  }, [page, q, settledQuery, activeExtraParams]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const handleStatusToggle = async (item: T) => {
    if (pendingId) return;
    const next = item.status === "ACTIVE" ? "DEACTIVE" : "ACTIVE";
    setPendingId(item.id);
    try {
      await changeStatusFn(item.id, next);
      await load();
    } catch {
      toast.error("Could not update status. Please try again.");
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleting(true);
    try {
      await deleteFn(id);
      setConfirmId(null);
      await load();
    } catch {
      toast.error("Could not delete this record. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleUploadProfileImage = async (item: T) => {
    if (!uploadProfileImageFn || !profileImageField) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploadingImage(true);
      try {
        await uploadProfileImageFn((item as any).id, file);
        load();
      } finally {
        setUploadingImage(false);
      }
    };
    input.click();
  };

  return (
    <div className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">{description}</p>
        </div>
        <button
          onClick={() => setSheet({ open: true, item: null })}
          className="flex h-8 items-center gap-1.5 rounded-md bg-[#353583] px-2.5 text-[12px] font-medium text-white hover:bg-[#292966]"
        >
          <Plus className="h-3.5 w-3.5" />
          {newLabel}
        </button>
      </div>

      <ListSummary
        items={[
          {
            label: "Matching records",
            value: busy || listError ? "—" : total.toLocaleString(),
            detail: "Across all pages · current filters",
          },
          {
            label: "Active",
            value:
              busy || listError ? "—" : items.filter((item) => item.status === "ACTIVE").length,
            detail: "On the current page",
          },
          {
            label: "Deactive",
            value:
              busy || listError ? "—" : items.filter((item) => item.status === "DEACTIVE").length,
            detail: "On the current page",
          },
        ]}
      />

      <div className="mt-5 overflow-hidden rounded-lg border border-[#E5E7EB] bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#F3F4F6] px-3 py-2">
          <ListSearch
            label={`Search ${title.toLowerCase()}`}
            placeholder={`Search ${title.toLowerCase()}…`}
            value={q}
            onChange={(value) => {
              setQ(value);
              setPage(1);
            }}
            busy={busy}
          />
          {extraFilters}
        </div>

        <ListFeedback
          error={listError}
          busy={busy}
          total={total}
          count={items.length}
          query={q}
          filtered={!!q}
          onReset={() => {
            setQ("");
            setPage(1);
          }}
          onRefresh={() => void load()}
        />
        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="text-[10px] uppercase tracking-wider text-[#6B7280]">
              <tr className="border-b border-[#E5E7EB] bg-[#FAFAF9]">
                {columns.map((c) => (
                  <th
                    key={c.key}
                    className={"px-4 py-2 " + (c.align === "right" ? "text-right" : "text-left")}
                  >
                    {c.label}
                  </th>
                ))}
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-left">Created</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {busy && (
                <tr>
                  <td colSpan={columns.length + 3} className="px-4 py-8 text-center text-[#6B7280]">
                    Loading…
                  </td>
                </tr>
              )}
              {!busy && !listError && items.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 3} className="px-4 py-8 text-center text-[#6B7280]">
                    No records found.
                  </td>
                </tr>
              )}
              {!busy &&
                !listError &&
                items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[#F3F4F6] last:border-0 hover:bg-[#FAFAF9]"
                  >
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        className={
                          "px-4 py-2.5 " + (c.align === "right" ? "text-right tabular-nums" : "")
                        }
                      >
                        {c.render ? (
                          c.render(item)
                        ) : (
                          <SearchMatch text={String((item as any)[c.key] ?? "—")} query={q} />
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => handleStatusToggle(item)}
                        disabled={!!pendingId}
                        aria-busy={pendingId === item.id}
                        aria-label={`Change status for ${String((item as Record<string, unknown>).name ?? item.id)}`}
                        className={
                          "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors " +
                          (item.status === "ACTIVE"
                            ? "bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]"
                            : item.status === "DELETED"
                              ? "bg-[#FEE2E2] text-[#991B1B] cursor-default"
                              : "bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]")
                        }
                      >
                        {pendingId === item.id ? "Updating…" : item.status}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-[#6B7280]">
                      {new Date(item.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSheet({ open: true, item })}
                          className="rounded-md border border-[#E5E7EB] px-2 py-1 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setConfirmId(item.id)}
                          className="rounded-md border border-[#FEE2E2] px-2 py-1 text-[11px] font-medium text-[#EF4444] hover:bg-[#FEF2F2]"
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

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#F3F4F6] px-3 py-2 text-[11px] text-[#6B7280]">
          <div>
            Showing <span className="font-medium text-[#111827]">{items.length}</span> of {total}
          </div>
          <div className="flex items-center gap-1">
            <PaginationBar page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </div>
      </div>

      {sheet.open && (
        <CatalogSheet
          title={title}
          item={sheet.item}
          fields={sheetFields}
          defaultForm={defaultForm}
          createFn={createFn}
          updateFn={updateFn}
          extraContent={extraSheetContent}
          uploadProfileImageFn={uploadProfileImageFn}
          profileImageField={profileImageField}
          onClose={() => setSheet({ open: false, item: null })}
          onSaved={() => {
            setSheet({ open: false, item: null });
            load();
          }}
        />
      )}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" />

      <ConfirmDialog
        open={!!confirmId}
        title={`Delete ${title.replace(/s$/, "").toLowerCase()}?`}
        description="This action cannot be undone."
        loading={deleting}
        onConfirm={() => confirmId && handleDelete(confirmId)}
        onCancel={() => setConfirmId(null)}
      />
    </div>
  );
}

// ─── Sheet ────────────────────────────────────────────────────────────────────

function CatalogSheet({
  title,
  item,
  fields,
  defaultForm,
  createFn,
  updateFn,
  extraContent,
  uploadProfileImageFn,
  profileImageField,
  onClose,
  onSaved,
}: {
  title: string;
  item: any | null;
  fields: CatalogSheetField[];
  defaultForm: Record<string, any>;
  createFn: (data: any) => Promise<any>;
  updateFn: (id: string, data: any) => Promise<any>;
  extraContent?: (
    form: Record<string, any>,
    setForm: (f: Record<string, any>) => void,
  ) => ReactNode;
  uploadProfileImageFn?: (id: string, file: File) => Promise<any>;
  profileImageField?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fieldId = useId();
  const isEdit = !!item;
  const [profileImage, setProfileImage] = useState<string | null>(
    item?.[profileImageField || ""] ?? null,
  );
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const profileFileRef = useRef<HTMLInputElement>(null);

  const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileImageFile(file);
    setProfileImage(URL.createObjectURL(file));
  };

  const [form, setForm] = useState<Record<string, any>>(() => {
    if (!item) return { ...defaultForm };
    const f: Record<string, any> = { ...defaultForm };
    fields.forEach((field) => {
      f[field.key] = (item as any)[field.key] ?? defaultForm[field.key] ?? "";
    });
    return f;
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: string, v: any) => {
    setForm((f) => ({ ...f, [k]: v }));
    // Clear error when user types
    if (fieldErrors[k]) {
      setFieldErrors((e) => {
        const ne = { ...e };
        delete ne[k];
        return ne;
      });
    }
  };

  // Validate field
  const validateField = (field: CatalogSheetField, value: string): string | null => {
    if (!field.validate) return null;
    return field.validate(value);
  };

  // Validate all fields
  const validateAll = (): boolean => {
    const errors: Record<string, string> = {};
    fields.forEach((field) => {
      const value = form[field.key] ?? "";
      if (field.required && !value.trim()) {
        errors[field.key] = `${field.label} is required`;
      } else if (value && field.validate) {
        const validationError = field.validate(value);
        if (validationError) errors[field.key] = validationError;
      }
    });
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Real-time validation on blur
  const handleBlur = (field: CatalogSheetField) => {
    const value = form[field.key] ?? "";
    if (field.required && !value.trim()) {
      setFieldErrors((e) => ({ ...e, [field.key]: `${field.label} is required` }));
    } else if (field.validate) {
      const validationError = field.validate(value);
      setFieldErrors((e) => ({ ...e, [field.key]: validationError || "" }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate before submit
    if (!validateAll()) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateFn(item.id, form);
        // Upload profile image if selected
        if (profileImageFile && item?.id && uploadProfileImageFn) {
          await uploadProfileImageFn(item.id, profileImageFile);
        }
      } else {
        await createFn(form);
      }
      onSaved();
    } catch (err: any) {
      const msg =
        err.response?.data?.data?.errors?.[0] ??
        err.response?.data?.message ??
        "Something went wrong";
      setError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setSaving(false);
    }
  };

  const inp =
    "h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none focus:border-[#4F46E5]";

  return (
    <WorkspaceDrawer
      title={`${isEdit ? "Edit" : "New"} ${title}`}
      description="Enter the record details, then save your changes."
      busy={saving}
      onClose={onClose}
    >
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">
            {isEdit ? "Edit" : "New"} {title.replace(/s$/, "")}
          </div>
          <div className="text-[15px] font-semibold">{form.name || "Untitled"}</div>
        </div>
        <button
          aria-busy={saving}
          aria-label="Close record form"
          disabled={saving}
          onClick={onClose}
          className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
        <fieldset disabled={saving} className="min-w-0 flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          {uploadProfileImageFn && profileImageField && (
            <div className="flex items-start gap-4">
              <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-full border border-[#E5E7EB] bg-[#F9FAFB]">
                {profileImage ? (
                  <img src={profileImage} alt="profile" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-[10px] text-[#9CA3AF]">
                    No image
                  </div>
                )}
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => profileFileRef.current?.click()}
                  className="flex h-8 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {profileImage ? "Change" : "Upload"}
                </button>
                <p className="mt-1.5 text-[10.5px] text-[#9CA3AF]">JPEG or PNG, max 5 MB.</p>
                <input
                  ref={profileFileRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  className="hidden"
                  onChange={handleProfileImageChange}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {fields.map((f) => (
              <div key={f.key} className={f.full || f.type === "textarea" ? "sm:col-span-3" : ""}>
                <label
                  htmlFor={`${fieldId}-${f.key}`}
                  className="mb-1 block text-[11px] font-medium text-[#374151]"
                >
                  {f.label}
                  {f.required && " *"}
                </label>
                {f.type === "textarea" ? (
                  <textarea
                    id={`${fieldId}-${f.key}`}
                    aria-invalid={!!fieldErrors[f.key]}
                    aria-describedby={fieldErrors[f.key] ? `${fieldId}-${f.key}-error` : undefined}
                    rows={3}
                    value={form[f.key] ?? ""}
                    onChange={(e) => set(f.key, e.target.value)}
                    onBlur={() => handleBlur(f)}
                    placeholder={f.placeholder}
                    className={`w-full rounded-md border border-[#E5E7EB] bg-white px-2 py-1.5 text-[12px] outline-none focus:border-[#4F46E5] ${fieldErrors[f.key] ? "border-red-500" : ""}`}
                  />
                ) : f.type === "select" ? (
                  <select
                    id={`${fieldId}-${f.key}`}
                    aria-invalid={!!fieldErrors[f.key]}
                    value={form[f.key] ?? ""}
                    onChange={(e) => set(f.key, e.target.value)}
                    className={`${inp} ${fieldErrors[f.key] ? "border-red-500" : ""}`}
                  >
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`${fieldId}-${f.key}`}
                    aria-invalid={!!fieldErrors[f.key]}
                    aria-describedby={fieldErrors[f.key] ? `${fieldId}-${f.key}-error` : undefined}
                    type={f.type ?? "text"}
                    required={f.required}
                    value={form[f.key] ?? ""}
                    onChange={(e) => set(f.key, e.target.value)}
                    onBlur={() => handleBlur(f)}
                    placeholder={f.placeholder}
                    className={`${inp} ${fieldErrors[f.key] ? "border-red-500" : ""}`}
                  />
                )}
                {fieldErrors[f.key] && (
                  <p id={`${fieldId}-${f.key}-error`} className="mt-1 text-[10px] text-red-500">
                    {fieldErrors[f.key]}
                  </p>
                )}
              </div>
            ))}
          </div>

          {extraContent?.(form, setForm)}
        </fieldset>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] px-5 py-3">
          <button
            aria-busy={saving}
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-8 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#374151]"
          >
            Cancel
          </button>
          <button
            aria-busy={saving}
            type="submit"
            disabled={saving}
            className="h-8 rounded-md bg-[#353583] px-4 text-[12px] font-medium text-white disabled:opacity-60"
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create"}
          </button>
        </div>
      </form>
    </WorkspaceDrawer>
  );
}
