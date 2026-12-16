/**
 * Fields more than one section offers, so every section means the same by
 * them: the colour scheme it wears and how it sits on the page.
 */
import type { FieldDefinition, JsonObject, RichTextDocument, StyleValue } from "@wocart/theme";
import { FIELD, ICON_OPTIONS, OPTION } from "./labels";

/** The scheme a page and a section wear unless the merchant picks another. */
export const PAGE_SCHEME = "light";
/** A quiet band that sets a section apart from the page. */
export const MUTED_SCHEME = "muted";
/** The accent band, for a section that should stand out. */
export const ACCENT_SCHEME = "accent";
/** The dark scheme the footer wears. */
export const DARK_SCHEME = "dark";

/** Room above and below a section, more on a wide screen; its content as wide as the page's. */
export function sectionStyle(room: "normal" | "tight" | "none" = "normal", width: "wide" | "content" | "narrow" | "full" = "wide"): StyleValue {
  const spacing =
    room === "none"
      ? { paddingBlockStart: { base: "s0" as const }, paddingBlockEnd: { base: "s0" as const } }
      : room === "tight"
        ? { paddingBlockStart: { base: "s5" as const, lg: "s6" as const }, paddingBlockEnd: { base: "s5" as const, lg: "s6" as const } }
        : { paddingBlockStart: { base: "s6" as const, lg: "s8" as const }, paddingBlockEnd: { base: "s6" as const, lg: "s8" as const } };
  return { spacing, size: { width: { base: width } } };
}

export const schemeField = (fallback: string = PAGE_SCHEME) =>
  ({ key: "scheme", kind: "colorScheme", label: FIELD.scheme, default: fallback }) as const satisfies FieldDefinition;

export const styleField = (fallback: StyleValue = sectionStyle()) =>
  ({ key: "style", kind: "style", label: FIELD.style, panels: ["spacing", "size"], default: fallback }) as const satisfies FieldDefinition;

/** A heading's title, its accent word and the line under it, each starting from the theme's text. */
export const headingFields = (prefix: string) =>
  [
    { key: "title", kind: "text", label: FIELD.title, contentKey: `${prefix}.title` },
    { key: "accent", kind: "text", label: FIELD.accent, contentKey: `${prefix}.accent` },
    { key: "subtitle", kind: "textarea", label: FIELD.subtitle, contentKey: `${prefix}.subtitle` },
  ] as const satisfies readonly FieldDefinition[];

export const alignField = {
  key: "align",
  kind: "select",
  label: FIELD.align,
  options: ["center", "start"],
  optionLabels: { center: OPTION.center, start: OPTION.start },
  default: "center",
  display: "segmented",
} as const satisfies FieldDefinition;

const ICONS = Object.keys(ICON_OPTIONS) as (keyof typeof ICON_OPTIONS)[];

export const iconField = (fallback: keyof typeof ICON_OPTIONS) =>
  ({ key: "icon", kind: "select", label: FIELD.icon, options: ICONS, optionLabels: ICON_OPTIONS, default: fallback }) as const satisfies FieldDefinition;

/** One paragraph of text as a rich-text document. */
const paragraph = (text: string): RichTextDocument => ({ type: "doc", version: 1, content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

/** The same paragraph in each of the theme's languages, as a preset's props hold it. */
export const paragraphs = (ar: string, fr: string, en: string): JsonObject => ({ ar: paragraph(ar), fr: paragraph(fr), en: paragraph(en) });
