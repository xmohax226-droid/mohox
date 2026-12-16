/**
 * What a listing's address asks for — its page and its order — read the same
 * way by every listing and by search, and written back into its links.
 */
import { PRODUCT_SORTS, type ProductSort } from "@wocart/storefront";
import type { ContentKey } from "@/theme/content";

/** Products a listing shows on one page. */
export const LISTING_PAGE_SIZE = 24;

/** The words for each order the SDK offers; a new one fails the type check until it has its own. */
export const SORT_LABELS: Record<ProductSort, ContentKey> = {
  newest: "listing.sort.newest",
  "price-ascending": "listing.sort.priceAscending",
  "price-descending": "listing.sort.priceDescending",
};

/** The page `?page=` asks for: a whole number from 1. */
export function requestedPage(value: string | null | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** The order `?sort=` asks for, or none for anything the SDK does not offer. */
export function requestedSort(value: string | null | undefined): ProductSort | undefined {
  return PRODUCT_SORTS.find((sort) => sort === value);
}

/** How many pages a listing of `total` products fills. */
export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / LISTING_PAGE_SIZE));
}

/** A listing's link at a page and an order, under its localized `path`; the first page carries no `page`. */
export function listingHref(path: string, page: number, sort: ProductSort | undefined, extra: Record<string, string> = {}): string {
  const query = new URLSearchParams(extra);
  if (page > 1) query.set("page", String(page));
  if (sort) query.set("sort", sort);
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}
