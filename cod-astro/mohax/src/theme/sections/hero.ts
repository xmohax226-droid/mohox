/** The opening of a page: one or more slides, each a photo, a title and a button. */
import { defineComponent } from "@wocart/theme";
import Hero from "@/components/sections/Hero.astro";
import { alignField, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { ANYWHERE, heightField, l } from "./shared";

export const hero = defineComponent({
  type: "hero",
  component: Hero,
  label: SECTION.hero,
  group: GROUP.hero,
  placement: "section",
  capabilities: ANYWHERE,
  fields: [
    {
      key: "slides",
      kind: "list",
      label: FIELD.slides,
      itemLabel: "title",
      min: 1,
      max: 5,
      fields: [
        { key: "image", kind: "image", label: FIELD.image },
        { key: "title", kind: "text", label: FIELD.title },
        { key: "accent", kind: "text", label: FIELD.accent },
        { key: "subtitle", kind: "textarea", label: FIELD.subtitle },
        { key: "ctaLabel", kind: "text", label: FIELD.buttonLabel },
        { key: "ctaHref", kind: "url", label: FIELD.buttonLink },
      ],
    },
    heightField,
    { ...alignField, default: "start" },
    schemeField(),
    styleField(sectionStyle("none", "full")),
  ],
  presets: [
    {
      key: "sale",
      label: l("بانر تخفيضات", "Bannière soldes", "Sale banner"),
      props: {
        height: "medium",
        slides: [{ id: "s1", props: { title: { ar: "تخفيضات", fr: "Soldes", en: "Sale" }, accent: { ar: "على منتجات مختارة", fr: "sur une sélection", en: "on selected products" }, ctaLabel: { ar: "تسوّق الآن", fr: "J'en profite", en: "Shop now" }, ctaHref: "/products" } }],
      },
    },
  ],
});
