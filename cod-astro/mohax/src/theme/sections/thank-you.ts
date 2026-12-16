/**
 * The thank-you page: the order's confirmation, the page's one required
 * section, which content sections can follow. The route hands it the order's
 * number and total from its link; the editor's preview, with no order, an
 * example number.
 */
import { defineComponent } from "@wocart/theme";
import { schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { ORDER_EXAMPLE } from "@/lib/order-outcome";
import ThankYouMain from "@/components/checkout/ThankYouMain.astro";

export const thankYouMain = defineComponent({
  type: "thank-you-main",
  component: ThankYouMain,
  label: SECTION.thankYouMain,
  group: GROUP.page,
  placement: "section",
  capabilities: { surfaces: ["thank-you"], insertable: false },
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "thankYou.title" },
    { key: "subtitle", kind: "textarea", label: FIELD.subtitle, contentKey: "thankYou.subtitle" },
    { key: "note", kind: "textarea", label: FIELD.whatNext, contentKey: "thankYou.next" },
    { key: "showContact", kind: "boolean", label: FIELD.showContact, default: true },
    { key: "showTrack", kind: "boolean", label: FIELD.showTrack, default: true },
    { key: "showContinue", kind: "boolean", label: FIELD.showContinue, default: true },
    schemeField(),
    styleField(sectionStyle("normal", "narrow")),
  ],
  load: async ({ context }): Promise<{ order: { number: string; total: number | null } }> => {
    const params = context.params ?? {};
    const total = params.total ? Number(params.total) : NaN;
    return { order: { number: params.orderNumber || ORDER_EXAMPLE, total: Number.isFinite(total) ? total : null } };
  },
});
