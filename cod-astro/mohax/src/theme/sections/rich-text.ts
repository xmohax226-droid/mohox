/** A title, formatted text and an optional button: the store's own words anywhere. */
import { defineComponent } from "@wocart/theme";
import RichText from "@/components/sections/RichText.astro";
import { MUTED_SCHEME, alignField, paragraphs, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { WITH_LANDING, l } from "./shared";

export const richText = defineComponent({
  type: "rich-text",
  component: RichText,
  label: SECTION.richText,
  group: GROUP.content,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    { key: "title", kind: "text", label: FIELD.title },
    { key: "body", kind: "richtext", label: FIELD.body, formats: ["bold", "italic", "underline", "link", "list", "heading"] },
    { key: "ctaLabel", kind: "text", label: FIELD.buttonLabel },
    { key: "ctaHref", kind: "url", label: FIELD.buttonLink },
    alignField,
    schemeField(),
    styleField(sectionStyle("normal", "content")),
  ],
  presets: [
    {
      key: "how-to-order",
      label: l("كيف تطلب", "Comment commander", "How to order"),
      props: {
        title: { ar: "كيف تطلب", fr: "Comment commander", en: "How to order" },
        body: paragraphs(
          "اختر منتجك، املأ استمارة الطلب، وادفع نقدًا عند استلام طلبك.",
          "Choisissez votre produit, remplissez le formulaire de commande et payez en espèces à la réception.",
          "Pick your product, fill in the order form, and pay in cash when your order arrives.",
        ),
        scheme: MUTED_SCHEME,
      },
    },
  ],
});
