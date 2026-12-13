import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Search, X, Edit3, KeyRound, Eye, EyeOff, ToggleLeft, ToggleRight } from "lucide-react";
import { staffService, type StaffDetail, type CreateStaffWithAccountPayload, type StaffPayload } from "@/services/staff.service";
import { designationService } from "@/services/designation.service";
import { authService } from "@/services/auth.service";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";

export const Route = createFileRoute("/_admin/users/staff")({ component: StaffPage });

const LIMIT = 12;

function StaffPage() {
  const [items, setItems] = useState<StaffDetail[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; item: StaffDetail | null }>({ open: false, item: null });
  const [resetSheet, setResetSheet] = useState<{ open: boolean; item: StaffDetail | null }>({ open: false, item: null });
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [accountStatuses, setAccountStatuses] = useState<Record<string, string>>({});

  const load = async (p = page, search = q) => {
    setLoading(true);
    try {
      const res = await staffService.getAll({ page: p, limit: LIMIT, ...(search ? { search } : {}) });
      const list: StaffDetail[] = res?.data ?? [];
      setItems(list);
      setTotal(res?.total ?? 0);
      // fetch account statuses in parallel
      const statuses: Record<string, string> = {};
      await Promise.all(
        list.map(async (s) => {
          try {
            const full: any = await staffService.getOne(s.id);
            statuses[s.id] = full?.account?.status ?? "ACTIVE";
          } catch { statuses[s.id] = "ACTIVE"; }
        })
      );
      setAccountStatuses(statuses);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (item: StaffDetail) => {
    const current = accountStatuses[item.id] ?? "ACTIVE";
    const next = current === "ACTIVE" ? "DEACTIVE" : "ACTIVE";
    setTogglingId(item.id);
    try {
      await staffService.updateStatus(item.accountId, next as "ACTIVE" | "DEACTIVE");
      setAccountStatuses((prev) => ({ ...prev, [item.id]: next }));
      toast.success(`${item.firstName} ${item.lastName} is now ${next === "ACTIVE" ? "active" : "inactive"}.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Failed to update status.");
    } finally {
      setTogglingId(null);
    }
  };

  useEffect(() => { load(); }, [page]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">Users & Admin</div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#111827]">User Name</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-[#6B7280]">Manage users, their profiles, roles, and salaries.</p>
        </div>
        <button
          onClick={() => setSheet({ open: true, item: null })}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#353583] px-4 text-[12px] font-semibold text-white shadow-sm hover:bg-[#292966]"
        >
          <Plus className="h-4 w-4" /> Add user
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-[#F3F4F6] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); load(1, q); } }}
              placeholder="Search staff members…"
              className="h-10 w-full rounded-full border border-[#E5E7EB] bg-white pl-10 pr-4 text-[12px] outline-none focus:border-[#4F46E5]"
            />
          </div>
          <div className="text-[12px] text-[#6B7280]">{items.length} of {total} users</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] table-auto">
            <thead className="bg-[#FAFAFB] text-[10px] uppercase tracking-wider text-[#6B7280]">
              <tr>
                <th className="px-4 py-3 text-left w-10">#</th>
                <th className="px-4 py-3 text-left">Employee ID</th>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-[#6B7280]">Loading...</td></tr>
              )}
              {!loading && items.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[#6B7280]">No users found.</td></tr>
              )}
              {!loading && items.map((item, i) => (
                <tr key={item.id} className="border-t border-[#F3F4F6] hover:bg-[#F9FAFB]">
                  <td className="px-4 py-3 text-[#9CA3AF]">{(page - 1) * LIMIT + i + 1}</td>
                  <td className="px-4 py-3 font-semibold text-[#111827]">{item.employeeId || "—"}</td>
                  <td className="px-4 py-3 font-medium text-[#111827]">{item.firstName} {item.lastName}</td>
                  <td className="px-4 py-3">
                    {(() => {
                      const status = accountStatuses[item.id];
                      if (!status) return <span className="text-[11px] text-[#9CA3AF]">—</span>;
                      const isActive = status === "ACTIVE";
                      return (
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isActive ? "bg-[#D1FAE5] text-[#065F46]" : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}>
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => handleToggleStatus(item)}
                        disabled={togglingId === item.id || !accountStatuses[item.id]}
                        title={accountStatuses[item.id] === "ACTIVE" ? "Deactivate" : "Activate"}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium disabled:opacity-40 ${
                          accountStatuses[item.id] === "ACTIVE"
                            ? "border-[#FCA5A5] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                            : "border-[#6EE7B7] bg-white text-[#065F46] hover:bg-[#ECFDF5]"
                        }`}
                      >
                        {accountStatuses[item.id] === "ACTIVE"
                          ? <><ToggleRight className="h-3.5 w-3.5" /> Deactivate</>
                          : <><ToggleLeft className="h-3.5 w-3.5" /> Activate</>}
                      </button>
                      <button
                        onClick={() => setSheet({ open: true, item })}
                        className="inline-flex h-8 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => setResetSheet({ open: true, item })}
                        className="inline-flex h-8 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 text-[11px] font-medium text-[#374151] hover:bg-[#FEF2F2] hover:text-[#B91C1C] hover:border-[#FECACA]"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Reset password
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#F3F4F6] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[11px] text-[#6B7280]">Page {page} of {totalPages}</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full border border-[#E5E7EB] px-3 py-1 text-[11px] disabled:opacity-40"
            >Prev</button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full border border-[#E5E7EB] px-3 py-1 text-[11px] disabled:opacity-40"
            >Next</button>
          </div>
        </div>
      </div>

      {sheet.open && (
        <StaffSheet
          item={sheet.item}
          onClose={() => setSheet({ open: false, item: null })}
          onSaved={() => { setSheet({ open: false, item: null }); load(1, q); }}
        />
      )}
      {resetSheet.open && resetSheet.item && (
        <ResetPasswordSheet
          item={resetSheet.item}
          onClose={() => setResetSheet({ open: false, item: null })}
        />
      )}
    </div>
  );
}

type StaffFormData = Pick<StaffPayload, 'firstName' | 'lastName' | 'middleName' | 'designationId'> & {
  loginId?: string;
  password?: string;
  designationIds?: string[];
};

function StaffSheet({ item, onClose, onSaved }: { item: StaffDetail | null; onClose: () => void; onSaved: () => void }) {
  const isEdit = !!item;
  const { user } = useSelector((s: RootState) => s.auth);
  const [accountLoginId, setAccountLoginId] = useState<string>("");

  useEffect(() => {
    if (isEdit && item) {
      staffService.getOne(item.id).then((full: any) => {
        setAccountLoginId(full?.account?.loginId ?? "");
        const ids = full?.designations?.map((d: any) => d.id) ?? (full?.designationId ? [full.designationId] : []);
        if (ids.length) setForm(f => ({ ...f, designationIds: ids }));
      }).catch(() => {});
    }
  }, [item?.id]);

  const [form, setForm] = useState<StaffFormData>({
    firstName: item?.firstName ?? "",
    middleName: item?.middleName ?? "",
    lastName: item?.lastName ?? "",
    designationId: item?.designationId ?? "",
    designationIds: item?.designations?.map((d) => d.id) ?? (item?.designationId ? [item.designationId] : []),
    loginId: "",
    password: "",
  });

  const [saving, setSaving] = useState(false);
  const [designations, setDesignations] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await designationService.getAll({ page: 1, limit: 100 });
        setDesignations(res?.data ?? []);
      } catch { /* Silent fail */ }
    })();
  }, []);

  const setField = (key: keyof StaffFormData, value: string | number) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!form.firstName || !form.lastName) {
      toast.error("First name and last name are required");
      return;
    }

    if (!isEdit) {
      if (!form.loginId || !form.password) {
        toast.error("Login ID and password are required");
        return;
      }
      if (form.password.length < 6) {
        toast.error("Password must be at least 6 characters");
        return;
      }
      if (!form.designationIds?.length) {
        toast.error("At least one designation is required");
        return;
      }
    }

    setSaving(true);

    try {
      if (isEdit && item) {
        await staffService.update(item.id, {
          firstName: form.firstName,
          middleName: form.middleName,
          lastName: form.lastName,
          designationId: form.designationIds?.[0] ?? form.designationId,
          designationIds: form.designationIds,
        });
      } else {
        await staffService.createWithAccount({
          loginId: form.loginId!,
          password: form.password!,
          firstName: form.firstName,
          middleName: form.middleName,
          lastName: form.lastName,
          designationId: form.designationIds![0],
          designationIds: form.designationIds,
        } as CreateStaffWithAccountPayload);
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? "Unable to save staff member.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="flex h-full w-full max-w-3xl flex-col overflow-hidden bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">{isEdit ? "Edit user" : "Add user"}</div>
            <div className="mt-1 text-[17px] font-semibold text-[#111827]">{item ? `${item.firstName} ${item.lastName}` : "Create new user"}</div>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6]"><X className="h-4 w-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* Name */}
            <div>
              <div className="text-[12px] font-semibold text-[#374151] mb-3">Name</div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#374151]">First name *</label>
                  <input required value={form.firstName} onChange={(e) => setField("firstName", e.target.value)} placeholder="First name" className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#374151]">Last name *</label>
                  <input required value={form.lastName} onChange={(e) => setField("lastName", e.target.value)} placeholder="Last name" className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
                </div>
              </div>
            </div>

            {/* Designations */}
            <div>
              <div className="text-[12px] font-semibold text-[#374151] mb-3">Roles {isEdit ? "" : "*"}</div>
              <div>
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 max-h-40 overflow-y-auto space-y-2">
                  {designations.length === 0 && (
                    <p className="text-[11px] text-[#9CA3AF]">No roles available</p>
                  )}
                  {designations.map((d) => {
                    const checked = form.designationIds?.includes(d.id) ?? false;
                    return (
                      <label key={d.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const ids = form.designationIds ?? [];
                            setForm((f) => ({
                              ...f,
                              designationIds: e.target.checked
                                ? [...ids, d.id]
                                : ids.filter((id) => id !== d.id),
                              designationId: e.target.checked && ids.length === 0 ? d.id : f.designationId,
                            }));
                          }}
                          className="h-4 w-4 rounded border-[#E5E7EB] accent-[#4F46E5]"
                        />
                        <span className="text-[12px] text-[#374151]">{d.name}</span>
                      </label>
                    );
                  })}
                </div>
                {!isEdit && !form.designationIds?.length && (
                  <p className="mt-1 text-[10px] text-[#EF4444]">Select at least one role</p>
                )}
              </div>
            </div>

            {/* Login Credentials */}
            <div>
              <div className="text-[12px] font-semibold text-[#374151] mb-3">Login Credentials</div>
              {isEdit ? (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#374151]">Login ID</label>
                  <input
                    readOnly
                    value={accountLoginId || "Loading…"}
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-[12px] text-[#6B7280] cursor-not-allowed outline-none font-mono"
                  />
                  <p className="mt-1 text-[10px] text-[#9CA3AF]">Login ID cannot be changed. Use Reset Password to update the password.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#374151]">Login ID *</label>
                    <input required value={form.loginId ?? ""} onChange={(e) => setField("loginId", e.target.value)} placeholder="Login ID" className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#374151]">Password *</label>
                    <input type="password" required value={form.password ?? ""} onChange={(e) => setField("password", e.target.value)} placeholder="Password (min 6 chars)" className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
                  </div>
                </div>
              )}
            </div>          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E5E7EB] px-5 py-4">
            <button type="button" onClick={onClose} className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-4 text-[12px] font-medium text-[#374151]">Cancel</button>
            <button aria-busy={saving} type="submit" disabled={saving} className="h-10 rounded-xl bg-[#353583] px-4 text-[12px] font-medium text-white disabled:opacity-60">
              {saving ? "Saving…" : isEdit ? "Update user" : "Add user"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordSheet({ item, onClose }: { item: StaffDetail; onClose: () => void }) {
  const [loginId, setLoginId] = useState("");
  const [targetRole, setTargetRole] = useState("ROOT_STAFF");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    staffService.getOne(item.id).then((full: any) => {
      setLoginId(full?.account?.loginId ?? "");
      setTargetRole(full?.account?.roles ?? "ROOT_STAFF");
    }).catch(() => {});
  }, [item.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!loginId.trim()) { setError("Login ID is required."); return; }
    if (newPin !== confirmPin) { setError("Passwords do not match."); return; }
    if (newPin.length < 4) { setError("Password must be at least 4 characters."); return; }
    setError(""); setSaving(true);
    try {
      await authService.directResetPin(loginId.trim(), targetRole, newPin, confirmPin);
      setDone(true);
      toast.success(`Password reset for ${item.firstName} ${item.lastName}`);
    } catch (err: any) {
      const msg = err?.response?.data?.data?.errors?.[0]?.constraints
        ? Object.values(err.response.data.data.errors[0].constraints)[0] as string
        : err?.response?.data?.message ?? "Failed to reset password.";
      setError(msg);
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">Reset password</div>
            <div className="mt-0.5 text-[15px] font-semibold text-[#111827]">{item.firstName} {item.lastName}</div>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6]"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-5">
          {done ? (
            <div className="py-4 text-center">
              <p className="text-[14px] font-semibold text-[#10B981]">Password reset successfully!</p>
              <button onClick={onClose} className="mt-4 h-9 rounded-xl bg-[#353583] px-5 text-[12px] font-medium text-white">Close</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#B91C1C]">{error}</div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">Staff login ID</label>
                <input type="text" required value={loginId} onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Loading…"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] font-mono outline-none focus:border-[#4F46E5]" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">Role</label>
                <input readOnly value={targetRole}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-[12px] text-[#6B7280] cursor-not-allowed outline-none font-mono" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">New password</label>
                <div className="relative">
                  <input type={showPw ? "text" : "password"} required minLength={4} value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 pr-9 text-[12px] outline-none focus:border-[#4F46E5]" />
                  <button type="button" onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#9CA3AF] hover:bg-[#F3F4F6]">
                    {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">Confirm password</label>
                <input type="password" required minLength={4} value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]" />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={onClose}
                  className="h-10 flex-1 rounded-xl border border-[#E5E7EB] text-[12px] font-medium text-[#374151]">Cancel</button>
                <button aria-busy={saving} type="submit" disabled={saving}
                  className="h-10 flex-1 rounded-xl bg-[#353583] text-[12px] font-medium text-white disabled:opacity-60">
                  {saving ? "Resetting…" : "Reset password"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}