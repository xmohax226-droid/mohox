/**
 * A landing page — an ad's destination, each page with its own document: the
 * page's images (all, or a range, so sections can sit between them), its one
 * order form, and the sections that help an Algerian shopper decide to order
 * cash on delivery — the product's name and price, a countdown to the end of
 * the offer, how ordering works, and the theme's content sections. Presets
 * hold the words merchants reach for first, in ar/fr/en, ready to edit.
 */
import { defineComponent, type FieldDefinition } from "@wocart/theme";
import { ACCENT_SCHEME, alignField, headingFields, iconField, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, HELP, OPTION, SECTION } from "../labels";
import { routeLanding } from "./shared";
import LandingImages from "@/components/landing/LandingImages.astro";
import LandingOrder from "@/components/landing/LandingOrder.astro";
import LandingProduct from "@/components/landing/LandingProduct.astro";
import Countdown from "@/components/sections/Countdown.astro";
import Steps from "@/components/sections/Steps.astro";

const l = (ar: string, fr: string, en: string) => ({ ar, fr, en });
const ON_LANDING = { surfaces: ["landing"] };
const step = (id: string, icon: string, title: ReturnType<typeof l>, text: ReturnType<typeof l>) => ({ id, props: { icon, title, text } });

export const landingImages = defineComponent({
  type: "landing-images",
  component: LandingImages,
  label: SECTION.landingImages,
  group: GROUP.landing,
  placement: "section",
  capabilities: ON_LANDING,
  fields: [
    { key: "first", kind: "number", label: FIELD.firstImage, description: HELP.firstImage, default: 1, min: 1, max: 40, step: 1 },
    { key: "count", kind: "number", label: FIELD.imageCount, description: HELP.imageCount, default: 0, min: 0, max: 40, step: 1 },
    schemeField(),
    styleField(sectionStyle("none", "narrow")),
  ],
  load: async (input) => ({ landing: await routeLanding(input) }),
  presets: [
    { key: "opening", label: l("الصور الأولى", "Premières images", "Opening images"), props: { first: 1, count: 3 } },
    { key: "rest", label: l("بقية الصور", "Images suivantes", "The other images"), props: { first: 4, count: 0 } },
  ],
});

export const landingOrder = defineComponent({
  type: "landing-order",
  component: LandingOrder,
  label: SECTION.landingOrder,
  group: GROUP.landing,
  placement: "section",
  role: "order-form",
  capabilities: { ...ON_LANDING, insertable: false },
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "product.completeOrder" },
    { key: "showAssurances", kind: "boolean", label: FIELD.showAssurances, default: true },
    { key: "mobileBar", kind: "boolean", label: FIELD.mobileBar, default: true },
    schemeField(),
    styleField(sectionStyle("tight", "narrow")),
  ],
  load: async (input) => ({ landing: await routeLanding(input) }),
});

export const landingProduct = defineComponent({
  type: "landing-product",
  component: LandingProduct,
  label: SECTION.landingProduct,
  group: GROUP.landing,
  placement: "section",
  capabilities: ON_LANDING,
  fields: [{ key: "showRating", kind: "boolean", label: FIELD.showRating, default: true }, schemeField(), styleField(sectionStyle("tight", "narrow"))],
  presets: [
    {
      key: "no-rating",
      label: { ar: "بدون التقييم", fr: "Sans la note", en: "Without the rating" },
      props: { showRating: false },
    },
  ],
  load: async (input) => ({ landing: await routeLanding(input) }),
});

const endsFields = [
  {
    key: "mode",
    kind: "select",
    label: FIELD.countdownEnds, description: HELP.countdownMode,
    options: ["midnight", "date"],
    optionLabels: { midnight: OPTION.midnight, date: OPTION.onDate },
    default: "midnight",
    display: "segmented",
  },
  { key: "endsOn", kind: "text", label: FIELD.endsOn, description: HELP.endsOn, visibleIf: { field: "mode", equals: "date" } },
  { key: "endsAt", kind: "text", label: FIELD.endsAt, description: HELP.endsAt, visibleIf: { field: "mode", equals: "date" } },
] as const satisfies readonly FieldDefinition[];

export const countdown = defineComponent({
  type: "countdown",
  component: Countdown,
  label: SECTION.countdown,
  group: GROUP.content,
  placement: "section",
  capabilities: { surfaces: ["landing", "home", "product", "page"] },
  fields: [{ key: "title", kind: "text", label: FIELD.title, contentKey: "countdown.title" }, ...endsFields, schemeField(ACCENT_SCHEME), styleField(sectionStyle("tight", "narrow"))],
  presets: [{ key: "today", label: l("عرض اليوم فقط", "Offre du jour", "Today only"), props: { mode: "midnight" } }],
});

export const steps = defineComponent({
  type: "steps",
  component: Steps,
  label: SECTION.steps,
  group: GROUP.content,
  placement: "section",
  capabilities: { surfaces: ["landing", "home", "product", "page"] },
  fields: [
    ...headingFields("landing.steps"),
    alignField,
    {
      key: "steps",
      kind: "list",
      label: FIELD.steps,
      itemLabel: "title",
      max: 4,
      fields: [iconField("check"), { key: "title", kind: "text", label: FIELD.title }, { key: "text", kind: "text", label: FIELD.text }],
      default: [
        step("order", "check", l("املأ الاستمارة", "Remplissez le formulaire", "Fill in the form"), l("الاسم، الهاتف والولاية فقط.", "Nom, téléphone et wilaya, rien de plus.", "Name, phone and wilaya, nothing more.")),
        step("confirm", "package", l("يؤكد المتجر طلبك", "La boutique confirme", "The store confirms"), l("يؤكد المتجر طلبك قبل إرساله.", "La boutique confirme votre commande avant de l'expédier.", "The store confirms your order before shipping it.")),
        step("deliver", "truck", l("تستلم وتدفع", "Vous recevez et payez", "Receive it, then pay"), l("تدفع نقدًا عند استلام الطلب.", "Vous payez en espèces à la livraison.", "You pay in cash on delivery.")),
      ],
    },
    schemeField(),
    styleField(sectionStyle("normal", "content")),
  ],
  presets: [
    {
      key: "two-steps",
      label: { ar: "خطوتان", fr: "Deux étapes", en: "Two steps" },
      props: {
        steps: [
          { id: "order", props: { icon: "check", title: { ar: "اطلب", fr: "Commandez", en: "Order" }, text: { ar: "الاسم والهاتف والولاية فقط.", fr: "Nom, téléphone et wilaya, rien de plus.", en: "Name, phone and wilaya, nothing more." } } },
          { id: "pay", props: { icon: "cash", title: { ar: "استلم وادفع", fr: "Recevez et payez", en: "Receive and pay" }, text: { ar: "تدفع نقدًا عند استلام طلبك.", fr: "Vous payez en espèces à la livraison.", en: "You pay in cash on delivery." } } },
        ],
      },
    },
  ],
});

export const landingComponents = {
  "landing-images": landingImages,
  "landing-order": landingOrder,
  "landing-product": landingProduct,
  countdown,
  steps,
};
