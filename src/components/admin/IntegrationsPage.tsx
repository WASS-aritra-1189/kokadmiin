import { ListSearch, SearchMatch } from "./ListTools";
import { WorkspaceDrawer } from "./WorkspaceDrawer";
import { useState, useEffect, useId, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

export type ConfigServiceType = {
  getPaymentConfig?: () => Promise<any>;
  updatePaymentConfig?: (data: any) => Promise<any>;
  getCourierConfig?: () => Promise<any>;
  updateCourierConfig?: (data: any) => Promise<any>;
  getEmailConfig?: () => Promise<any>;
  updateEmailConfig?: (data: any) => Promise<any>;
  sendTestEmail?: (email: string) => Promise<any>;
  getSmsConfig?: () => Promise<any>;
  updateSmsConfig?: (data: any) => Promise<any>;
};

export type Provider = {
  id: string;
  name: string;
  tagline: string;
  logo: string; // 2-3 letter monogram
  color: string; // background color for monogram
  status: "connected" | "available" | "beta";
  meta?: { label: string; value: string }[];
  fields: FieldSpec[];
  data?: Record<string, any>; // Original config data for form population
};

export type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "password" | "select" | "toggle" | "textarea" | "url";
  placeholder?: string;
  options?: string[];
  help?: string;
  full?: boolean;
};

export function IntegrationsPage({
  group,
  title,
  description,
  providers: initialProviders,
  extras,
  isLoading = false,
  configEndpoint,
  configService,
}: {
  group: string;
  title: string;
  description: string;
  providers: Provider[];
  extras?: ReactNode;
  isLoading?: boolean;
  configEndpoint?: string;
  configService?: ConfigServiceType;
}) {
  const [providers, setProviders] = useState(initialProviders);

  // Sync when the async query resolves and initialProviders changes
  useEffect(() => {
    setProviders(initialProviders);
  }, [initialProviders]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "connected" | "available">("all");
  const [editing, setEditing] = useState<Provider | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const filtered = providers.filter((p) => {
    if (filter === "connected" && p.status !== "connected") return false;
    if (filter === "available" && p.status === "connected") return false;
    if (q && !`${p.name} ${p.tagline}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const connectedCount = providers.filter((p) => p.status === "connected").length;

  return (
    <div className="p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">{group}</div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-[#6B7280]">{description}</p>
        </div>
        <p className="max-w-xs text-xs leading-5 text-[#687087]">
          Choose a provider to view its configuration.
        </p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-4">
        <StatCard label="Providers" value={providers.length} />
        <StatCard label="Connected" value={connectedCount} tone="ok" />
        <StatCard label="Available" value={providers.length - connectedCount} />
        <StatCard label="Beta" value={providers.filter((p) => p.status === "beta").length} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <ListSearch
          label="Search providers"
          value={q}
          onChange={setQ}
          placeholder="Search providers…"
          busy={isLoading}
        />
        <div className="flex overflow-hidden rounded-md border border-[#E5E7EB] bg-white">
          {(["all", "connected", "available"] as const).map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={
                "h-8 px-3 text-[11px] font-medium capitalize " +
                (filter === f ? "bg-[#353583] text-white" : "text-[#374151] hover:bg-[#F9FAFB]")
              }
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {isLoading && (
          <div
            role="status"
            className="col-span-full rounded-2xl border border-[#dfe4ef] bg-white p-8 text-sm text-[#687087]"
          >
            Loading providers…
          </div>
        )}
        {!isLoading &&
          filtered.map((p) => (
            <div
              key={p.id}
              className="group flex flex-col rounded-lg border border-[#E5E7EB] bg-white p-4 hover:border-[#D1D5DB]"
            >
              <div className="flex items-start gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-md text-[11px] font-semibold text-white"
                  style={{ backgroundColor: p.color }}
                >
                  {p.logo}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="truncate text-[13px] font-semibold">
                      <SearchMatch text={p.name} query={q} />
                    </div>
                    {p.status === "beta" && (
                      <span className="rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-medium text-[#92400E]">
                        Beta
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6B7280]">{p.tagline}</p>
                </div>
                <StatusPill status={p.status} />
              </div>

              {p.meta && p.meta.length > 0 && (
                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-md bg-[#FAFAF9] p-2.5 text-[11px]">
                  {p.meta.map((m) => (
                    <div key={m.label}>
                      <dt className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">
                        {m.label}
                      </dt>
                      <dd className="mt-0.5 truncate font-medium text-[#111827]">{m.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => setEditing(p)}
                  className="h-7 flex-1 rounded-md border border-[#E5E7EB] bg-white text-[11px] font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  Configure
                </button>
                <button
                  onClick={() => setEditing(p)}
                  className={
                    "h-7 flex-1 rounded-md text-[11px] font-medium " +
                    (p.status === "connected"
                      ? "border border-[#E5E7EB] bg-white text-[#EF4444] hover:bg-[#FEF2F2]"
                      : "bg-[#4F46E5] text-white hover:bg-[#4338CA]")
                  }
                >
                  {p.status === "connected" ? "Manage" : "Connect"}
                </button>
              </div>
            </div>
          ))}
        {!isLoading && filtered.length === 0 && (
          <div className="col-span-full rounded-lg border border-dashed border-[#E5E7EB] bg-white p-10 text-center text-[12px] text-[#6B7280]">
            No providers match your filters.{" "}
            <button
              type="button"
              onClick={() => {
                setQ("");
                setFilter("all");
              }}
              className="font-medium text-[#353583] underline"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {extras}

      {editing && (
        <ConfigureSheet
          provider={editing}
          onClose={() => setEditing(null)}
          configEndpoint={configEndpoint}
          configService={configService}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number | string; tone?: "ok" }) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
      <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">{label}</div>
      <div
        className={
          "mt-1 text-[22px] font-semibold tabular-nums " + (tone === "ok" ? "text-[#10B981]" : "")
        }
      >
        {value}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: Provider["status"] }) {
  if (status === "connected") {
    return (
      <span className="flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-medium text-[#166534]">
        <Check className="h-3 w-3" />
        Connected
      </span>
    );
  }
  return (
    <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-medium text-[#4B5563]">
      Available
    </span>
  );
}

function ConfigureSheet({
  provider,
  onClose,
  configEndpoint,
  configService,
}: {
  provider: Provider;
  onClose: () => void;
  configEndpoint?: string;
  configService?: ConfigServiceType;
}) {
  // Build initial formData from provider.data (original config) or empty for available
  const getInitialFormData = (): Record<string, string> => {
    const initial: Record<string, string> = {};
    const data = provider.data;

    provider.fields.forEach((f) => {
      // Initialize toggles based on actual config value (default to false if not set)
      if (f.type === "toggle") {
        // Try to get boolean from data, or default to false
        const val = data?.[f.name];
        initial[f.name] = val === true ? "true" : "false";
        return;
      }

      if (data && data[f.name] !== undefined && data[f.name] !== null) {
        initial[f.name] = String(data[f.name]);
      } else if (f.type === "select" && f.options?.length) {
        initial[f.name] = f.options[0];
      }
    });

    return initial;
  };

  const fieldId = useId();
  const [formData, setFormData] = useState<Record<string, string>>(getInitialFormData());
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      if (configEndpoint === "payment-gateway" && configService?.updatePaymentConfig) {
        return configService.updatePaymentConfig(data);
      }
      if (configEndpoint === "courier-gateway" && configService?.updateCourierConfig) {
        return configService.updateCourierConfig(data);
      }
      if (configEndpoint === "email" && configService?.updateEmailConfig) {
        return configService.updateEmailConfig(data);
      }
      if (configEndpoint === "sms-gateway" && configService?.updateSmsConfig) {
        return configService.updateSmsConfig(data);
      }
      throw new Error("No update function available");
    },
    onSuccess: () => {
      toast.success("Configuration saved successfully");
      queryClient.invalidateQueries({ queryKey: [configEndpoint] });
      const queryKeys: Record<string, string> = {
        "payment-gateway": "paymentConfig",
        "courier-gateway": "courierConfig",
        email: "emailConfig",
        "sms-gateway": "smsConfig",
      };
      if (configEndpoint && queryKeys[configEndpoint])
        void queryClient.invalidateQueries({ queryKey: [queryKeys[configEndpoint]] });
      onClose();
    },
    onError: () => {
      toast.error("Failed to save configuration");
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      if (configEndpoint === "email" && configService?.sendTestEmail && formData.testEmail) {
        return configService.sendTestEmail(formData.testEmail);
      }
      throw new Error("Test not available");
    },
    onSuccess: () => {
      toast.success("Test email sent successfully");
    },
    onError: () => {
      toast.error("Failed to send test email");
    },
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      // Convert string "true"/"false" to boolean for toggle fields
      const dataToSend: Record<string, any> = {};
      provider.fields.forEach((f) => {
        if (f.type === "toggle") {
          dataToSend[f.name] = formData[f.name] === "true";
        } else if (formData[f.name]) {
          dataToSend[f.name] = formData[f.name];
        }
      });

      await updateMutation.mutateAsync(dataToSend);
    } catch {
      // The mutation displays the failure message.
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await testMutation.mutateAsync();
    } catch {
      // The mutation displays the failure message.
    } finally {
      setTesting(false);
    }
  };
  return (
    <WorkspaceDrawer
      title={`${provider.name} configuration`}
      description="Review the provider details before saving your configuration."
      busy={saving || testing}
      onClose={onClose}
    >
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-md text-[11px] font-semibold text-white"
            style={{ backgroundColor: provider.color }}
          >
            {provider.logo}
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#6B7280]">
              {provider.status === "connected" ? "Configure" : "Connect"}
            </div>
            <div className="text-[15px] font-semibold">{provider.name}</div>
          </div>
        </div>
        <button
          aria-label="Close provider configuration"
          disabled={saving || testing}
          onClick={onClose}
          className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="border-b border-[#edf0f6] bg-[#f7f8fc] px-5 py-4 text-xs leading-5 text-[#687087]">
        Verify your provider details before saving. Keep API keys and passwords private.
      </p>

      <fieldset disabled={saving || testing} className="min-w-0 flex-1 overflow-y-auto p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {provider.fields.map((f) => (
            <div key={f.name} className={f.full || f.type === "textarea" ? "sm:col-span-2" : ""}>
              <label
                htmlFor={`${fieldId}-${f.name}`}
                className="text-[11px] font-medium text-[#374151]"
              >
                {f.label}
              </label>
              {f.type === "textarea" ? (
                <textarea
                  rows={3}
                  placeholder={f.placeholder}
                  value={formData[f.name] || ""}
                  onChange={(e) => setFormData({ ...formData, [f.name]: e.target.value })}
                  className="mt-1 w-full rounded-md border border-[#E5E7EB] bg-white p-2 font-mono text-[11px] outline-none focus:border-[#4F46E5]"
                />
              ) : f.type === "select" ? (
                <select
                  className="mt-1 h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none focus:border-[#4F46E5]"
                  value={formData[f.name] || ""}
                  onChange={(e) => setFormData({ ...formData, [f.name]: e.target.value })}
                >
                  {f.options?.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : f.type === "toggle" ? (
                <div className="mt-1 flex h-8 items-center gap-2">
                  <button
                    type="button"
                    id={`${fieldId}-${f.name}`}
                    role="switch"
                    aria-label={f.label}
                    aria-checked={formData[f.name] === "true"}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        [f.name]: formData[f.name] === "true" ? "false" : "true",
                      })
                    }
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#4F46E5] focus:ring-offset-2 ${formData[f.name] === "true" ? "bg-[#4F46E5]" : "bg-[#D1D5DB]"}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${formData[f.name] === "true" ? "translate-x-5" : "translate-x-0"}`}
                    />
                  </button>
                  <span className="text-[12px] text-[#6B7280]">
                    {formData[f.name] === "true" ? "Enabled" : "Disabled"}
                  </span>
                </div>
              ) : (
                <input
                  id={`${fieldId}-${f.name}`}
                  type={f.type === "password" ? "password" : f.type === "url" ? "url" : "text"}
                  autoComplete={f.type === "password" ? "new-password" : "off"}
                  placeholder={f.placeholder}
                  value={formData[f.name] || ""}
                  onChange={(e) => setFormData({ ...formData, [f.name]: e.target.value })}
                  className="mt-1 h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 font-mono text-[11px] outline-none focus:border-[#4F46E5]"
                />
              )}
              {f.help && <div className="mt-1 text-[10px] text-[#6B7280]">{f.help}</div>}
            </div>
          ))}
        </div>

        {configEndpoint === "email" && configService?.sendTestEmail && (
          <label className="mt-6 block text-xs font-medium text-[#444762]">
            Test recipient
            <input
              type="email"
              aria-label="Test email recipient"
              value={formData.testEmail || ""}
              onChange={(event) => setFormData({ ...formData, testEmail: event.target.value })}
              placeholder="name@example.com"
              className="mt-2 h-10 w-full border bg-white px-3 text-sm"
            />
          </label>
        )}
      </fieldset>

      <div className="flex items-center justify-between border-t border-[#E5E7EB] px-5 py-3">
        {provider.status === "connected" ? (
          <span className="text-xs text-[#687087]">Provider settings</span>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2">
          <button
            disabled={saving || testing}
            onClick={onClose}
            className="h-8 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium"
          >
            Cancel
          </button>
          {configEndpoint === "email" && configService?.sendTestEmail && (
            <button
              onClick={handleTest}
              disabled={
                saving ||
                testing ||
                configEndpoint !== "email" ||
                !configService?.sendTestEmail ||
                !formData.testEmail
              }
              className="h-8 rounded-md border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium"
            >
              {testing ? "Sending…" : "Send test email"}
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || testing}
            className="h-8 rounded-md bg-[#353583] px-3 text-[12px] font-medium text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </WorkspaceDrawer>
  );
}
