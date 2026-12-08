/** All money is stored as integer cents (USD). Never use floats for balances. */
export type Cents = number;

export const cents = (dollars: number): Cents => Math.round(dollars * 100);

/** Multiply cents by a rate and round half away from zero to whole cents. */
export const mulRate = (amount: Cents, rate: number): Cents => {
  const v = amount * rate;
  return v < 0 ? -Math.round(-v) : Math.round(v);
};

export const formatUSD = (amount: Cents, opts: { compact?: boolean } = {}): string => {
  const dollars = amount / 100;
  if (opts.compact && Math.abs(dollars) >= 1000) {
    const units: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
    for (const [div, suffix] of units) {
      if (Math.abs(dollars) >= div) {
        return `${dollars < 0 ? "-" : ""}$${(Math.abs(dollars) / div).toFixed(1)}${suffix}`;
      }
    }
  }
  return dollars.toLocaleString("en-US", { style: "currency", currency: "USD" });
};
