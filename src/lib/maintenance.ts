/**
 * Maintenance mode. When the client wants the shop "paused for a bit" (adding products, changing prices, a campaign set-up …) the admin switches this on in
 * Admin → Settings → Maintenance. Shoppers then see a friendly "we're adding products, please wait" page instead of the shop; the admin and seller panels
 * keep working, and the admin can still look at the real shop through "Preview the shop". Stored in settings.maintenance.
 */
export interface MaintenanceConfig {
  enabled: boolean;
  /** big heading */
  title: string;
  /** the friendly message under it */
  message: string;
  /** optional: "Back around 6 PM" */
  backAt: string;
}

export const DEFAULT_MAINTENANCE: MaintenanceConfig = {
  enabled: false,
  title: "We’re adding new products",
  message: "Please wait a little while — ManaBrand is getting ready with fresh fashion from local sellers. We’ll be back shortly.",
  backAt: "",
};

const clip = (v: unknown, max: number, fallback: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback);

/** Clean whatever is stored (or typed) into a safe, complete config. Nothing saved → switched off. */
export function normalizeMaintenance(raw: unknown): MaintenanceConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    enabled: r.enabled === true,
    title: clip(r.title, 80, DEFAULT_MAINTENANCE.title),
    message: clip(r.message, 260, DEFAULT_MAINTENANCE.message),
    backAt: typeof r.backAt === "string" ? r.backAt.trim().slice(0, 60) : "",
  };
}

/** The cookie that lets the admin look at the real shop while maintenance mode is on. (A convenience, not a security wall: it only hides a message.) */
export const PREVIEW_COOKIE = "mb_preview";
