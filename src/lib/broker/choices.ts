import { BROKER_MANIFESTS, manifestById, type BrokerManifest } from "./registry";

export type BrokerChoice = {
  id: string;
  name: string;
  /** Practice broker: no real money or market. */
  simulated: boolean;
  /** Can be picked now. Planned brokers are listed but disabled. */
  available: boolean;
  note: string;
};

/**
 * Brokers a user can link an account with. Quote-only providers are left out.
 * Planned brokers are listed as "coming soon" so users can see what is on the way.
 */
export function brokerChoices(manifests: BrokerManifest[] = BROKER_MANIFESTS): BrokerChoice[] {
  return manifests
    .filter((m) => m.supports_orders)
    .map((m) => ({
      id: m.id,
      name: m.name,
      simulated: m.simulated,
      available: m.status === "active",
      note: m.simulated
        ? "Practice only. No real money."
        : m.status === "active"
          ? `Trades on ${m.exchanges.join(", ")}`
          : "Coming soon",
    }))
    .sort((a, b) => Number(b.available) - Number(a.available));
}

/** Display name for a stored broker id; unknown ids are shown as-is. */
export function brokerName(id: string | null | undefined): string {
  if (!id) return "Broker";
  return manifestById(id)?.name ?? id;
}

export const DEFAULT_BROKER_ID = "mock";
