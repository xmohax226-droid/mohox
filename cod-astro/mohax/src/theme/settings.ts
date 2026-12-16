/**
 * The store-wide choices a merchant makes in the editor: colors, corners,
 * product cards, and the store's promises and social links. The defaults are
 * the starter's neutral look; a theme's brand lives in `src/styles/tokens.css`
 * and in the color schemes below.
 */
import { defineTheme, type SettingsGroup } from "@wocart/theme";
import { THEME_KEY, THEME_VERSION } from "./key";
import { LOCALES } from "./locales";
import { FIELD, OPTION, SETTINGS, HELP } from "./labels";
import { ACCENT_SCHEME, DARK_SCHEME, MUTED_SCHEME, PAGE_SCHEME, iconField } from "./fields";
import { BLACK, CHARCOAL, LINE, MIST, SILVER, STEEL, WHITE } from "./palette";

const l = (ar: string, fr: string, en: string) => ({ ar, fr, en });

export const THEME_SETTINGS = [
  {
    key: "appearance",
    label: SETTINGS.appearance,
    fields: [
      {
        key: "colorSchemes",
        kind: "colorSchemes",
        label: FIELD.colors,
        default: [
          {
            id: PAGE_SCHEME,
            name: l("فاتح", "Clair", "Light"),
            colors: { background: WHITE, text: CHARCOAL, heading: BLACK, accent: BLACK, button: BLACK, buttonText: WHITE, border: LINE },
          },
          {
            id: MUTED_SCHEME,
            name: l("هادئ", "Doux", "Muted"),
            colors: { background: MIST, text: CHARCOAL, heading: BLACK, accent: BLACK, button: BLACK, buttonText: WHITE, border: LINE },
          },
          {
            id: ACCENT_SCHEME,
            name: l("بارز", "Accent", "Accent"),
            colors: { background: CHARCOAL, text: SILVER, heading: WHITE, accent: WHITE, button: WHITE, buttonText: BLACK, border: STEEL },
          },
          {
            id: DARK_SCHEME,
            name: l("داكن", "Sombre", "Dark"),
            colors: { background: BLACK, text: SILVER, heading: WHITE, accent: WHITE, button: WHITE, buttonText: BLACK, border: STEEL },
          },
        ],
      },
      { key: "pageScheme", kind: "colorScheme", label: FIELD.pageScheme, description: HELP.pageScheme, default: PAGE_SCHEME },
      {
        key: "corners",
        kind: "select",
        label: FIELD.corners,
        description: HELP.corners,
        options: ["square", "soft", "round"],
        optionLabels: { square: OPTION.square, soft: OPTION.soft, round: OPTION.round },
        default: "round",
        display: "segmented",
      },
      {
        key: "cardRatio",
        kind: "select",
        label: FIELD.cardImage,
        description: HELP.cardRatio,
        options: ["square", "portrait"],
        optionLabels: { square: OPTION.squareImage, portrait: OPTION.portrait },
        default: "square",
        display: "segmented",
      },
      { key: "cardButton", kind: "boolean", label: FIELD.cardButton, description: HELP.cardButton, default: true },
    ],
  },
  {
    key: "store",
    label: SETTINGS.store,
    fields: [
      {
        key: "benefits",
        kind: "list",
        label: FIELD.benefits,
        itemLabel: "text",
        max: 6,
        fields: [{ key: "text", kind: "text", label: FIELD.text }, iconField("check")],
        default: [
          { id: "ben-1", props: { text: l("الدفع عند الاستلام", "Paiement à la livraison", "Cash on delivery"), icon: "cash" } },
          { id: "ben-2", props: { text: l("سعر التوصيل يظهر قبل التأكيد", "Frais de livraison affichés avant de confirmer", "Delivery fee shown before you confirm"), icon: "truck" } },
          { id: "ben-3", props: { text: l("تتبّع طلبك برقمه", "Suivez votre commande avec son numéro", "Track your order with its number"), icon: "package" } },
        ],
      },
      {
        key: "socialLinks",
        kind: "list",
        label: FIELD.socialLinks,
        itemLabel: "label",
        max: 5,
        fields: [
          {
            key: "network",
            kind: "select",
            label: FIELD.network,
            options: ["instagram", "facebook", "tiktok", "youtube"],
            optionLabels: { instagram: OPTION.instagram, facebook: OPTION.facebook, tiktok: OPTION.tiktok, youtube: OPTION.youtube },
            default: "instagram",
          },
          { key: "href", kind: "url", label: FIELD.link },
          { key: "label", kind: "text", label: FIELD.label },
        ],
        default: [],
      },
    ],
  },
] as const satisfies readonly SettingsGroup[];

/**
 * The settings alone, as a definition: what the middleware and the layout
 * resolve a store's settings against, so a request never loads every section
 * just to read the store's colors.
 */
export const settingsDefinition = defineTheme({
  key: THEME_KEY,
  version: THEME_VERSION,
  locales: LOCALES,
  settings: THEME_SETTINGS,
  components: {},
});
