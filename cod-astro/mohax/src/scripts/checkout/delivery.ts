/**
 * Where the order goes: the wilaya, its communes (read from the theme's SDK
 * route when a wilaya is picked), home or desk delivery, and whether the
 * address is required for it.
 */
import { storefrontApiPath } from "@wocart/storefront";
import { escapeHtml } from "../public-config";
import { config, type CheckoutForm } from "./form";

type Commune = { id: string; name: string; nameAr?: string | null };

/**
 * One wilaya's communes from the theme's SDK route, cached for a year at the
 * edge and kept here for the page: the 1,541-row dataset never ships to the
 * browser.
 */
const communeCache = new Map<number, Promise<Commune[]>>();
function communesOf(wilayaId: number) {
  let rows = communeCache.get(wilayaId);
  if (!rows) {
    rows = fetch(storefrontApiPath("communes", { wilayaId }))
      .then((response) => (response.ok ? response.json() : { data: [] }))
      .then((payload: { data?: Commune[] }) => payload.data ?? [])
      .catch(() => {
        communeCache.delete(wilayaId);
        return [];
      });
    communeCache.set(wilayaId, rows);
  }
  return rows;
}

export interface Delivery {
  type(): "home" | "stop_desk";
  /** What the quote prices delivery to; null until a wilaya is picked. */
  destination(): { wilayaId: number; communeId?: string; deliveryType: "home" | "stop_desk" } | null;
  updateAddressRequirement(): void;
}

/** Binds the delivery fields; `onChange` runs once the destination changed (communes loaded first). */
export function bindDelivery({ form, field }: CheckoutForm, onChange: () => void): Delivery {
  const wilayaSelect = field<HTMLSelectElement>("[data-wilaya]");
  const communeSelect = field<HTMLSelectElement>("[data-commune]");
  const addressInput = field<HTMLInputElement>("[name=address]");
  const addressField = field<HTMLElement>("[data-address-field]");

  const type = (): "home" | "stop_desk" => (field<HTMLInputElement>("[name=deliveryType]:checked")?.value === "stop_desk" ? "stop_desk" : "home");

  async function loadCommunes(wilayaId: number) {
    if (!communeSelect) return;
    const arabic = config.locale.startsWith("ar");
    const placeholder = communeSelect.querySelector("option")?.outerHTML ?? '<option value=""></option>';
    communeSelect.disabled = true;
    const rows = await communesOf(wilayaId);
    // The shopper may have picked another wilaya meanwhile.
    if (Number(wilayaSelect?.value) !== wilayaId) return;
    communeSelect.innerHTML = placeholder + rows.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(arabic ? row.nameAr || row.name : row.name)}</option>`).join("");
    communeSelect.disabled = false;
  }

  function updateAddressRequirement() {
    const required = config.checkoutForm.address === "required" && type() === "home";
    if (addressInput) addressInput.required = required;
    addressField?.toggleAttribute("data-required", required);
  }

  wilayaSelect?.addEventListener("change", async () => {
    const wilayaId = Number(wilayaSelect.value);
    if (wilayaId) await loadCommunes(wilayaId);
    onChange();
  });
  communeSelect?.addEventListener("change", onChange);
  form.querySelectorAll<HTMLInputElement>("[name=deliveryType]").forEach((input) => input.addEventListener("change", onChange));
  updateAddressRequirement();

  return {
    type,
    destination() {
      const wilayaId = Number(wilayaSelect?.value ?? 0);
      if (!wilayaId) return null;
      const communeId = communeSelect?.value || undefined;
      return { wilayaId, ...(communeId ? { communeId } : {}), deliveryType: type() };
    },
    updateAddressRequirement,
  };
}
