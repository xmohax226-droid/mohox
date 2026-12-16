/** A wide photo with a title and a button over it. */
import { defineComponent } from "@wocart/theme";
import ImageBanner from "@/components/sections/ImageBanner.astro";
import { ACCENT_SCHEME, alignField, headingFields, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { WITH_LANDING, buttonFields, heightField, l } from "./shared";

export const imageBanner = defineComponent({
  type: "image-banner",
  component: ImageBanner,
  label: SECTION.imageBanner,
  group: GROUP.hero,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    { key: "image", kind: "image", label: FIELD.image },
    ...headingFields("home.banner"),
    ...buttonFields("home.banner.cta"),
    { ...heightField, default: "medium" },
    alignField,
    schemeField(ACCENT_SCHEME),
    styleField(sectionStyle("none", "full")),
  ],
  presets: [{ key: "boxed", label: l("بانر داخل الصفحة", "Bannière encadrée", "Boxed banner"), props: { style: { ...sectionStyle("normal", "wide") } } }],
});
