/**
 * What several sections share: where they may be placed, common fields, and
 * the reads a page's sections make of its route — a product page's product,
 * a landing page and the product it sells — once per render, whichever
 * section asks first.
 */
import { defineCapabilities, type FieldDefinition, type LoadContext } from "@wocart/theme";
import type { LandingPage, Product } from "@wocart/storefront";
import { FIELD, OPTION, HELP } from "../labels";

/** Every page a store composes; a section names the ones it serves. */
export const PAGE_SURFACES = ["home", "product", "collection", "category", "catalog", "page", "thank-you", "search", "track-order", "checkout", "contact"] as const;
/** A section a merchant may add to any page. */
export const ANYWHERE = defineCapabilities({ surfaces: PAGE_SURFACES });
/** A content section a landing page may hold too: it helps a shopper decide and leads nowhere else. */
export const WITH_LANDING = defineCapabilities({ surfaces: [...PAGE_SURFACES, "landing"] });

export const l = (ar: string, fr: string, en: string) => ({ ar, fr, en });

export const buttonFields = (labelKey?: string) =>
  [
    labelKey ? { key: "ctaLabel", kind: "text", label: FIELD.buttonLabel, contentKey: labelKey } : { key: "ctaLabel", kind: "text", label: FIELD.buttonLabel },
    { key: "ctaHref", kind: "url", label: FIELD.buttonLink, default: "/products" },
  ] as const satisfies readonly FieldDefinition[];

export const heightField = {
  key: "height",
  kind: "select",
  label: FIELD.height,
  options: ["medium", "tall"],
  optionLabels: { medium: OPTION.medium, tall: OPTION.tall },
  default: "tall",
  display: "segmented",
} as const satisfies FieldDefinition;

export const columnsField = { key: "columns", kind: "number", label: FIELD.columns, description: HELP.columns, min: 2, max: 5, step: 1, default: 4, display: "slider" } as const satisfies FieldDefinition;

type Route = Pick<LoadContext, "storefront" | "context" | "reads">;

/** The read key of a landing page by its slug. The landing route and the preview fill it before rendering. */
export const landingRead = (slug: string) => `landing:${slug}`;

/** The landing page a landing route names; null on any other page. */
export async function routeLanding({ storefront, context, reads }: Route): Promise<LandingPage | null> {
  const slug = context.params?.slug ?? "";
  return context.params?.surface === "landing" && slug ? reads.get(landingRead(slug), () => storefront.pages.landing(slug)) : null;
}

/** The product a page is about: the product page's, or the one its landing page sells. */
export async function routeProduct(route: Route): Promise<Product | null> {
  const handle = route.context.params?.handle ?? "";
  if (handle) return route.reads.get(`product:${handle}`, () => route.storefront.products.get(handle));
  return (await routeLanding(route))?.product ?? null;
}
