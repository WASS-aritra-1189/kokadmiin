import { useMemo, useState, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search as SearchIcon,
  ShoppingCart,
  Check,
  KeyRound,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { NAV, findNavLabel } from "./nav-config";
import { useAppDispatch, useAppSelector } from "@/store";
import { logout } from "@/store/slices/authSlice";
import { hydrateAuth } from "@/store/slices/authSlice";
import { fetchMyMenus } from "@/store/slices/permissionsSlice";
import { cn } from "@/lib/utils";
import { notificationsApi, type AdminNotification } from "@/services/notificationsApi";
import { toast } from "sonner";

export function AdminLayout({ children }: { children?: ReactNode }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const { menus: allowedMenus, loaded: permsLoaded } = useAppSelector((s) => s.permissions);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!user) dispatch(hydrateAuth());
  }, []);

  useEffect(() => {
    if (user && !permsLoaded) dispatch(fetchMyMenus());
  }, [user?.id, permsLoaded]);

  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!user)
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );

  const crumb = findNavLabel(pathname);

  return (
    <div className="admin-workspace flex min-h-screen bg-[#f3f5fa] text-[#202238]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#202238]/35 backdrop-blur-sm md:hidden"
        />
      )}
      <Sidebar
        open={sidebarOpen}
        pathname={pathname}
        allowedMenus={allowedMenus}
        userRoles={user.roles}
        permsLoaded={permsLoaded}
        filter={query}
        onFilterChange={setQuery}
        onToggle={() => setSidebarOpen((v) => !v)}
      />

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[margin]",
          sidebarOpen ? "md:ml-64" : "md:ml-16",
        )}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-[#dfe4ef] bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            aria-label="Toggle sidebar"
            aria-expanded={sidebarOpen}
          >
            <Menu className="h-4 w-4" />
          </button>
          <img
            src="/koklogo.jpeg"
            alt="KOK Books"
            className="h-8 w-8 rounded-full border border-[#dfe4ef] object-contain md:hidden"
          />
          <div className="hidden items-center gap-1.5 text-xs text-[#6B7280] md:flex">
            <span>KOK Workspace</span>
            <ChevronRight className="h-3 w-3" />
            <span>{crumb?.group ?? "Admin"}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-[#111827]">{crumb?.label ?? "Page"}</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="relative hidden md:block">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a page…"
                aria-label="Find a navigation page"
                className="h-10 w-56 rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-2 text-[13px] outline-none placeholder:text-[#9CA3AF] focus:border-[#4F46E5]"
              />
            </div>
            <NotificationBell />
            <div className="flex items-center gap-2 border-l border-[#E5E7EB] pl-3">
              <UserMenu
                user={user}
                onLogout={() => {
                  dispatch(logout());
                  // Drop cached API data and permissions before another staff member signs in.
                  window.location.assign("/login");
                }}
              />
            </div>
          </div>
        </header>

        <main className="admin-content min-w-0 flex-1">{children ?? <Outlet />}</main>
      </div>
      <Toaster position="top-right" richColors closeButton />
    </div>
  );
}

function UserMenu({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [showChangePw, setShowChangePw] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <>
      <div ref={ref} className="relative flex items-center gap-2">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-[#F3F4F6] transition-colors"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#9333EA] text-[11px] font-semibold text-white">
            {user.loginId.slice(0, 2).toUpperCase()}
          </div>
          <div className="hidden md:block text-left">
            <div className="text-[12px] font-medium leading-tight">{user.loginId}</div>
            <div className="text-[10px] leading-tight text-[#6B7280]">{user.roles}</div>
          </div>
          <ChevronDown className="h-3 w-3 text-[#9CA3AF] hidden md:block" />
        </button>

        {open && (
          <div className="absolute right-0 top-10 z-50 w-48 rounded-xl border border-[#E5E7EB] bg-white shadow-xl py-1">
            <div className="px-3 py-2 border-b border-[#F3F4F6]">
              <p className="text-[12px] font-semibold text-[#111827]">{user.loginId}</p>
              <p className="text-[10px] text-[#6B7280]">{user.roles}</p>
            </div>
            <button
              onClick={() => {
                setOpen(false);
                setShowChangePw(true);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-[12px] text-[#374151] hover:bg-[#F9FAFB]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#6B7280]" /> Change password
            </button>
            <button
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-[12px] text-[#EF4444] hover:bg-[#FEF2F2]"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        )}
      </div>

      {showChangePw &&
        createPortal(<ChangePasswordModal onClose={() => setShowChangePw(false)} />, document.body)}
    </>
  );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPin !== confirmPin) {
      setError("Passwords do not match.");
      return;
    }
    if (newPin.length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("bookadmin.token") : null;
      const BASE = import.meta.env.VITE_API_URL ?? "";
      const res = await fetch(`${BASE}/auth/change-pin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPin, newPin, confirmPin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.data?.errors?.[0] ?? data?.message ?? `Error ${res.status}`);
        return;
      }
      setDone(true);
      toast.success("Password changed successfully!");
    } catch (err: any) {
      setError(err?.message ?? "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">Account</div>
            <div className="text-[15px] font-semibold text-[#111827]">Change password</div>
          </div>
          <button aria-label="Close panel" onClick={onClose} className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">
          {done ? (
            <div className="py-4 text-center">
              <p className="text-[14px] font-semibold text-[#10B981]">Password changed!</p>
              <p className="mt-1 text-[12px] text-[#6B7280]">Your new password is active.</p>
              <button
                onClick={onClose}
                className="mt-4 h-9 rounded-xl bg-[#353583] px-5 text-[12px] font-medium text-white"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#B91C1C]">
                  {error}
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">
                  Current password
                </label>
                <input
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showNew ? "text" : "password"}
                    required
                    minLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 pr-9 text-[12px] outline-none focus:border-[#4F46E5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#9CA3AF] hover:bg-[#F3F4F6]"
                  >
                    {showNew ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#374151]">
                  Confirm new password
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none focus:border-[#4F46E5]"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 flex-1 rounded-xl border border-[#E5E7EB] text-[12px] font-medium text-[#374151]"
                >
                  Cancel
                </button>
                <button aria-busy={loading}
                  type="submit"
                  disabled={loading}
                  className="h-10 flex-1 rounded-xl bg-[#353583] text-[12px] font-medium text-white disabled:opacity-60"
                >
                  {loading ? "Updating…" : "Change password"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function Sidebar({
  open,
  pathname,
  allowedMenus,
  userRoles,
  permsLoaded,
  filter,
  onFilterChange,
  onToggle,
}: {
  filter: string;
  onFilterChange: (value: string) => void;
  onToggle: () => void;
  open: boolean;
  pathname: string;
  allowedMenus: { menu: string; permissions: string[] }[];
  userRoles: string;
  permsLoaded: boolean;
}) {
  const isRoot = ["ROOT", "ADMIN", "ROOT_STAFF"].includes(userRoles);
  const allowedSet = new Set(allowedMenus.map((m) => m.menu.toLowerCase().trim()));

  const NAV_MENU_MAP: Record<string, string> = {
    "/dashboard": "dashboard",
    "/books": "books",
    "/bunch/orders": "bunch-orders",
    "/bunch/order-analysis": "bunch-orders",
    "/bunch/returns": "bunch-orders",
    "/bunch/exchanges": "bunch-orders",
    "/bunch": "bunches",
    "/schools": "schools",
    "/schools/classes": "school-class",
    "/catalog/genres": "genre",
    "/catalog/subjects": "subject",
    "/catalog/authors": "author",
    "/catalog/publishers": "publishers",
    "/catalog/boards": "board",
    "/catalog/languages": "language",
    "/catalog/streams": "stream",
    "/customers": "user_details",
    "/customers/reviews": "rating-review",
    "/customers/tickets": "contact",
    "/customers/wishlist": "user_details",
    "/orders": "orders",
    "/orders/cancellations": "orders",
    "/orders/returns": "orders",
    "/orders/exchanges": "orders",
    "/orders/processing": "orders",
    "/orders/refunds": "orders",
    "/payments/refunds": "orders",
    "/payments/transactions": "Transactions",
    "/payments/cod": "COD",
    "/marketing/coupons": "coupon",
    "/cms/banners": "banner",
    "/cms/home-sections": "home-sections",
    "/cms/blog": "blog",
    "/cms/faq": "faqs",
    "/settings/pages": "pages",
    "/reports/sales": "reports",
    "/reports/revenue": "reports",
    "/reports/inventory": "reports",
    "/reports/sold-analysis": "reports",
    "/reports/erp-logs": "reports",
    "/reports/erp-push-payloads": "reports",
    "/dashboard/product-analytics": "dashboard",
    "/dashboard/order-analysis": "dashboard",
    "/users/designations": "designations",
    "/users/staff": "staff_details",
    "/users/staff-permissions": "account-permissions",
    "/users/designation-permissions": "designations",
    "/users/menus": "account-permissions",
    "/activity-logs": "activity-logs",
    "/settings/general": "settings",
    "/integrations/payment": "payment",
    "/integrations/email": "email",
    "/integrations/sms": "sms-config",
    "/integrations/courier": "courier-gateway",
    "/locale/countries": "country",
    "/locale/states": "state",
    "/locale/cities": "city",
    "/comms/templates": "email",
    "/comms/broadcasts": "notifications",
    "/shipping/shipments": "orders",
    "/shipping/pickup": "orders",
    "/shipping/labels": "orders",
    "/shipping/awb": "orders",
    "/shipping/tracking": "orders",
    "/shipping/return-pickup": "orders",
    "/shipping/eta": "orders",
  };

  const isAllowed = (to: string) => {
    if (isRoot) return true;
    if (!permsLoaded) return false;
    const menuName = NAV_MENU_MAP[to];
    if (!menuName) return false;
    return allowedSet.has(menuName.toLowerCase().trim());
  };
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    NAV.forEach((g) => (init[g.label] = g.items.some((i) => pathname.startsWith(i.to))));
    init["Overview"] = true;
    return init;
  });

  const groups = useMemo(() => {
    const filtered = NAV.map((g) => ({
      ...g,
      items: g.items.filter((i) => isAllowed(i.to)),
    })).filter((g) => g.items.length > 0);
    if (!filter.trim()) return filtered;
    const q = filter.toLowerCase();
    return filtered
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (i) => i.label.toLowerCase().includes(q) || g.label.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.items.length);
  }, [filter, allowedMenus, userRoles, permsLoaded]);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#E5E7EB] bg-white transition-all duration-200",
        open ? "w-64 shadow-xl md:shadow-none" : "hidden w-16 md:flex",
      )}
    >
      <div
        className={cn(
          "flex h-[72px] shrink-0 items-center border-b border-[#E5E7EB]",
          open ? "px-4" : "justify-center",
        )}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#dfe4ef] bg-white p-1 overflow-hidden">
          <img
            src="/koklogo.jpeg"
            alt="KOK Books"
            className="h-full w-full rounded-full object-contain"
          />
        </div>
        {open && (
          <div className="ml-2.5">
            <div className="text-[13px] font-semibold leading-tight">KOK Books</div>
            <div className="text-[10px] leading-tight text-[#6B7280]">Staff workspace</div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onToggle}
        aria-label="Close navigation"
        className="absolute right-3 top-6 rounded-md p-1 text-[#687087] md:hidden"
      >
        <X className="h-4 w-4" />
      </button>

      {open && (
        <div className="border-b border-[#E5E7EB] p-3">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={filter}
              onChange={(e) => onFilterChange(e.target.value)}
              placeholder="Jump to…"
              className="h-8 w-full rounded-md border border-[#E5E7EB] bg-[#FAFAF9] pl-8 pr-2 text-[12px] outline-none placeholder:text-[#9CA3AF] focus:border-[#4F46E5] focus:bg-white"
            />
          </div>
        </div>
      )}

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-3">
        {groups.length === 0 && (
          <p role="status" className="px-4 py-5 text-xs leading-5 text-[#6B7280]">
            {!permsLoaded && !isRoot
              ? "Loading your navigation…"
              : "No matching pages. Try another search."}
          </p>
        )}
        {groups.map((g) => {
          const isOpen = !!filter.trim() || (expanded[g.label] ?? false);
          const Icon = g.icon;
          const activeInside = g.items.some((i) => pathname === i.to);
          return (
            <div key={g.label} className="px-2">
              <button
                onClick={() => {
                  if (!open) onToggle();
                  setExpanded((s) => ({ ...s, [g.label]: !isOpen }));
                }}
                aria-expanded={open && isOpen}
                className={cn(
                  "flex w-full items-center rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors",
                  open
                    ? "justify-between text-[#374151] hover:bg-[#F3F4F6]"
                    : "justify-center text-[#6B7280] hover:text-[#111827]",
                  activeInside && "text-[#111827]",
                )}
                title={!open ? g.label : undefined}
              >
                <span className="flex items-center gap-2">
                  <Icon
                    className={cn("h-4 w-4", activeInside ? "text-[#4F46E5]" : "text-[#6B7280]")}
                  />
                  {open && <span>{g.label}</span>}
                </span>
                {open && (
                  <ChevronDown
                    className={cn(
                      "h-3 w-3 text-[#9CA3AF] transition-transform",
                      isOpen && "rotate-180",
                    )}
                  />
                )}
              </button>
              {open && isOpen && (
                <div className="ml-6 mb-1 mt-0.5 border-l border-[#F3F4F6] pl-2">
                  {g.items.map((i) => {
                    const active = pathname === i.to;
                    return (
                      <Link
                        key={i.to}
                        to={i.to}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "block rounded-md px-2 py-1 text-[12px] transition-colors",
                          active
                            ? "bg-[#EEF2FF] font-medium text-[#4F46E5]"
                            : "text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]",
                        )}
                      >
                        {i.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {open && (
        <div className="border-t border-[#E5E7EB] p-3">
          <div className="rounded-md bg-gradient-to-br from-[#EEF2FF] to-[#F5F3FF] p-3">
            <div className="text-[11px] font-semibold text-[#353583]">Your staff workspace</div>
            <div className="mt-1 text-[11px] leading-5 text-[#6B7280]">
              Books, orders and your team, together.
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

// ─── Notification Bell ───────────────────────────────────────────────────────
function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Poll unread count every 30 seconds
  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await notificationsApi.getUnreadCount();
        const payload = res.data?.data as any;
        setUnread(payload?.unread ?? (typeof payload === "number" ? payload : 0));
      } catch {}
    };
    fetchCount();
    const interval = setInterval(fetchCount, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Load notifications when dropdown opens
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    notificationsApi
      .getMyNotifications(1, 15)
      .then((res) => {
        const payload = res.data?.data as any;
        const arr = Array.isArray(payload) ? payload : (payload?.data ?? []);
        setNotifications(arr);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationsApi.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnread((c) => Math.max(0, c - 1));
    } catch {}
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    } catch {}
  };

  const formatTime = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#EF4444] text-[9px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-80 rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-3.5 w-3.5 text-[#4F46E5]" />
              <span className="text-[13px] font-semibold">Notifications</span>
              {unread > 0 && (
                <span className="rounded-full bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#4F46E5]">
                  {unread} new
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="flex items-center gap-1 text-[11px] text-[#4F46E5] hover:underline"
              >
                <Check className="h-3 w-3" /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-[12px] text-[#9CA3AF]">
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-[#9CA3AF]">
                <Bell className="h-6 w-6 mb-2 opacity-30" />
                <span className="text-[12px]">No notifications yet</span>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "flex items-start gap-3 border-b border-[#F3F4F6] px-4 py-3 transition-colors last:border-0",
                    !n.isRead ? "bg-[#FAFBFF]" : "hover:bg-[#F9FAFB]",
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                      n.category === "TRANSACTIONAL" ? "bg-[#ECFDF5]" : "bg-[#EEF2FF]",
                    )}
                  >
                    <ShoppingCart
                      className={cn(
                        "h-3.5 w-3.5",
                        n.category === "TRANSACTIONAL" ? "text-[#10B981]" : "text-[#4F46E5]",
                      )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-[12px] leading-snug",
                        !n.isRead ? "font-semibold text-[#111827]" : "text-[#374151]",
                      )}
                    >
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280] leading-snug line-clamp-2">
                      {n.message}
                    </p>
                    <p className="mt-1 text-[10px] text-[#9CA3AF]">{formatTime(n.createdAt)}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      onClick={() => handleMarkRead(n.id)}
                      className="mt-1 shrink-0 rounded p-0.5 text-[#9CA3AF] hover:text-[#4F46E5]"
                      title="Mark as read"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-[#E5E7EB] px-4 py-2.5">
            <Link
              to="/orders"
              onClick={() => setOpen(false)}
              className="block text-center text-[11px] font-medium text-[#4F46E5] hover:underline"
            >
              View all orders →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
