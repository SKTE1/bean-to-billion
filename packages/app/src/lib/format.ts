import { formatUSD, type Cents } from "@b2b/engine";

export const usd = (c: Cents) => formatUSD(c);
export const usdShort = (c: Cents) => formatUSD(c, { compact: true });
export const usd0 = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const stars = (r: number) => "★".repeat(Math.round(r)) + "☆".repeat(5 - Math.round(r));

/** "97 Rua do Ouro" → "Rua do Ouro" */
export const streetOf = (address: string) => address.replace(/^\d+\s+/, "");
export const shopNameFor = (company: string, address: string) => `${company} · ${streetOf(address)}`;
