import { formatMoney } from "@wocart/storefront";
import { localeTag } from "./i18n";

/**
 * Whole-DZD presentation. The symbol comes from the store config; the server
 * remains the only authority on the amount.
 */
export function money(amount: number | null | undefined, symbol: string, locale: string, decimals = 0): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "—";
  return formatMoney(Math.round(amount), {
    symbol: symbol || "DZD",
    locale: localeTag(locale),
    decimals,
  });
}

