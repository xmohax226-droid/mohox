import type { Context } from "hono";
import type { AppContext } from "@/types";
import { configuredMedia, mediaAppError, mediaDeliveryOf } from "@/lib/media";
import { parseImageDimensions } from "@/lib/image-dimensions";
import { MediaError } from "../../../../../cod-shared/media/errors";
import { sniffMedia } from "../../../../../cod-shared/media/keys";
import { mediaUrl } from "../../../../../cod-shared/media/delivery";
import { readCapped } from "../../../../../cod-shared/media/stream";
import { REVIEW_PHOTO_MAX_BYTES } from "../../../../../cod-shared/reviews/policy";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/**
 * PUT /store/custom-designs/uploads — the customer's own photo for a custom
 * frame order, sent by the storefront's server with the store key. The bytes
 * are kept as uploaded (read by their sniffed type, capped) in the Media
 * Library under `products/custom/`, ready for the merchant to download and
 * print from the order. The theme puts the returned key in the order notes.
 */
export async function uploadCustomDesign(c: Context<AppContext>) {
  const media = configuredMedia(c.env);
  if (!media) throw mediaAppError(new MediaError("not_configured", "Media is not configured for this store"));

  if (!c.req.raw.body) throw mediaAppError(new MediaError("upload_missing", "The file is empty"));
  const bytes = await readCapped(c.req.raw.body, REVIEW_PHOTO_MAX_BYTES);
  if (bytes === null) throw mediaAppError(new MediaError("too_large", "The file is larger than allowed", { maxBytes: REVIEW_PHOTO_MAX_BYTES }));
  if (bytes.byteLength === 0) throw mediaAppError(new MediaError("upload_missing", "The file is empty"));

  const sniffed = sniffMedia(bytes.subarray(0, 16));
  if (!sniffed || sniffed.kind !== "image") {
    throw mediaAppError(new MediaError("type_refused", "The file is not a photo (JPEG, PNG, WebP or GIF)"));
  }

  const extension = EXTENSIONS[sniffed.contentType] ?? "jpg";
  const key = `products/custom/${crypto.randomUUID().replace(/-/g, "")}.${extension}`;
  const dimensions = parseImageDimensions(bytes);

  try {
    await media.store({
      key,
      contentType: sniffed.contentType,
      body: bytes,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
    });
  } catch (error) {
    if (error instanceof MediaError) throw mediaAppError(error);
    throw error;
  }

  return c.json(
    {
      success: true,
      data: {
        key,
        url: mediaUrl(key, mediaDeliveryOf(c.env)),
        width: dimensions?.width ?? null,
        height: dimensions?.height ?? null,
        contentType: sniffed.contentType,
        bytes: bytes.byteLength,
      },
    },
    201,
  );
}
