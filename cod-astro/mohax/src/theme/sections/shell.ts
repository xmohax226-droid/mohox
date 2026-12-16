/** The parts every page shares, each composed of sections and edited once for the whole store. */
import { defineComponent } from "@wocart/theme";
import { ACCENT_SCHEME, DARK_SCHEME, PAGE_SCHEME, iconField, schemeField } from "../fields";
import { FIELD, GROUP, SECTION, HELP } from "../labels";
import TopBar from "@/components/shell/TopBar.astro";
import Header from "@/components/shell/Header.astro";
import Footer from "@/components/shell/Footer.astro";

const l = (ar: string, fr: string, en: string) => ({ ar, fr, en });

const announcementBar = defineComponent({
  type: "announcement-bar",
  component: TopBar,
  label: SECTION.announcementBar,
  group: GROUP.header,
  placement: "section",
  capabilities: { surfaces: ["area:header"] },
  fields: [
    {
      key: "announcements",
      kind: "list",
      label: FIELD.announcements,
      itemLabel: "text",
      max: 4,
      fields: [{ key: "text", kind: "text", label: FIELD.text }, iconField("sparkles"), { key: "link", kind: "url", label: FIELD.link }],
      default: [
        { id: "ann-1", props: { text: l("الدفع عند الاستلام", "Paiement à la livraison", "Cash on delivery"), icon: "cash" } },
        { id: "ann-2", props: { text: l("سعر التوصيل يظهر قبل تأكيد الطلب", "Frais de livraison affichés avant de commander", "Delivery fee shown before you order"), icon: "truck" } },
      ],
    },
    { key: "showSocial", kind: "boolean", label: FIELD.showSocial, default: true },
    { key: "showLanguage", kind: "boolean", label: FIELD.showLanguage, default: false },
    schemeField(ACCENT_SCHEME),
  ],
  presets: [
    {
      key: "promises",
      label: { ar: "وعود المتجر", fr: "Engagements de la boutique", en: "Store promises" },
      props: {
        showSocial: false,
        announcements: [
          { id: "cash", props: { text: { ar: "الدفع عند الاستلام", fr: "Paiement à la livraison", en: "Cash on delivery" }, icon: "cash" } },
          { id: "delivery", props: { text: { ar: "سعر التوصيل يظهر قبل تأكيد الطلب", fr: "Frais de livraison affichés avant de commander", en: "Delivery fee shown before you order" }, icon: "truck" } },
          { id: "no-prepay", props: { text: { ar: "لا دفع مسبق", fr: "Aucun paiement à l'avance", en: "No payment in advance" }, icon: "shield" } },
        ],
      },
    },
  ],
});

const header = defineComponent({
  type: "header",
  component: Header,
  label: SECTION.header,
  group: GROUP.header,
  placement: "section",
  capabilities: { surfaces: ["area:header"], insertable: false },
  fields: [
    { key: "menu", kind: "menu", label: FIELD.menu, default: "main-menu" },
    { key: "logoHeight", kind: "number", label: FIELD.logoHeight, description: HELP.logoHeight, min: 28, max: 72, step: 2, display: "slider", default: 42 },
    { key: "sticky", kind: "boolean", label: FIELD.stickyHeader, default: true },
    { key: "showSearch", kind: "boolean", label: FIELD.showSearch, default: true },
    { key: "showLanguage", kind: "boolean", label: FIELD.showLanguage, default: true },
    schemeField(PAGE_SCHEME),
  ],
  load: async ({ storefront, props, reads }) => ({ storeMenu: await reads.get(`menu:${props.menu}`, () => storefront.menus.get(props.menu)) }),
});

const footer = defineComponent({
  type: "footer",
  component: Footer,
  label: SECTION.footer,
  group: GROUP.footer,
  placement: "section",
  capabilities: { surfaces: ["area:footer"], insertable: false },
  fields: [
    { key: "menu", kind: "menu", label: FIELD.menu, default: "footer-menu" },
    { key: "about", kind: "textarea", label: FIELD.about, description: HELP.about, contentKey: "footer.about" },
    { key: "showPayment", kind: "boolean", label: FIELD.showPayment, description: HELP.payment, default: true },
    schemeField(DARK_SCHEME),
  ],
  load: async ({ storefront, props, reads }) => ({ storeMenu: await reads.get(`menu:${props.menu}`, () => storefront.menus.get(props.menu)) }),
});

export const shellComponents = { "announcement-bar": announcementBar, header, footer };
