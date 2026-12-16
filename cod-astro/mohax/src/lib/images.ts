import { mediaImageSrcset, mediaImageUrl, pictureOf, type MediaDelivery, type MediaImage, type PickedImage, type Picture } from "@wocart/storefront";

/**
 * Photos the theme shows: the catalog's (a store image, by URL) and the ones a
 * merchant picks for a section (a Media Key). Both are resized by the store's
 * media delivery (`config.media`), whatever host the store runs on; a photo
 * elsewhere, or a delivery that does not resize, keeps its original URL. These
 * only bind the SDK's helpers to the theme's quality.
 */

const QUALITY = 82;

/** `ratio` is height ÷ width: given, the photo is cropped to it; absent, it keeps its own shape. */
export function imageUrl(src: string | null | undefined, media: MediaDelivery, width: number, ratio?: number): string | null {
  if (!src) return null;
  const params = ratio
    ? { width, height: Math.round(width * ratio), fit: "cover" as const, format: "auto", quality: QUALITY }
    : { width, fit: "scale-down" as const, format: "auto", quality: QUALITY };
  return mediaImageUrl(src, params, media) ?? src;
}

/** The same photo at several widths, so a phone downloads a phone-sized file. Undefined when it cannot be resized. */
export function imageSrcset(src: string | null | undefined, media: MediaDelivery, widths: readonly number[], ratio?: number): string | undefined {
  if (!src) return undefined;
  return mediaImageSrcset(src, widths, { delivery: media, quality: QUALITY, ...(ratio ? { ratio } : {}) }) ?? undefined;
}

export type { Picture };

/** A merchant-picked image, by its Media Key; null when none is picked. */
export function pickedImage(image: PickedImage | undefined, media: MediaDelivery): Picture | null {
  return pictureOf(image, media);
}

/** A catalog photo — a product's, or the one a collection takes from its products — as a picture. */
export function catalogPicture(image: (MediaImage & { altText: string | null }) | null | undefined): Picture | null {
  return image ? { src: image.url, alt: image.altText ?? "", width: image.width ?? undefined, height: image.height ?? undefined, position: undefined } : null;
}

const SECTION_FILES = import.meta.glob<{ default: ImageMetadata }>("/src/assets/sections/*.{jpg,jpeg,png,webp,avif}", { eager: true });

/**
 * The theme's own photo for a section slot, when the theme ships one: a file
 * in src/assets/sections/ named after the slot (`hero-1.jpg` for the hero's
 * first slide, `image-banner.webp`). Used only when the merchant picked none.
 */
export function themePhoto(slot: string): Picture | null {
  const entry = Object.entries(SECTION_FILES).find(([path]) => path.slice(path.lastIndexOf("/") + 1, path.lastIndexOf(".")) === slot);
  if (!entry) return null;
  const { src, width, height } = entry[1].default;
  return { src, alt: "", width, height, position: undefined };
}
