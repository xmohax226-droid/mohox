/**
 * Custom frame designs on the storefront: the customer's own photo, sent by
 * the theme's server with the store key, kept in the Media Library so the
 * merchant can download and print it from the order. Mounted under
 * /store/custom-designs (store API key).
 */
import { OpenAPIHono, z } from "@hono/zod-openapi";
import type { AppContext } from "@/types";
import { defineRoute } from "@/lib/route-builder";
import * as h from "./handlers";

const jsonContent = <T extends z.ZodType>(schema: T) => ({ "application/json": { schema } });
const envelope = <T extends z.ZodType>(data: T) => jsonContent(z.object({ success: z.boolean().openapi({ example: true }), data }));

const uploadRoute = defineRoute({
  method: "put",
  path: "/uploads",
  auth: "store",
  tags: ["Store API"],
  summary: "Send the customer's custom frame photo",
  description: `The photo itself as the request body, sent by the storefront's server with the store key. Its type is read from its bytes (JPEG, PNG, WebP or GIF, 8 MB at most); the bytes are kept as uploaded. The returned key is what the theme writes into the order notes, so the merchant finds the photo on the order.`,
  operationId: "uploadStoreCustomDesign",
  bodyContent: {
    "application/octet-stream": { schema: z.any().openapi({ type: "string", format: "binary" }) },
  },
  responses: {
    201: {
      description: "Received and kept",
      content: envelope(
        z.object({
          key: z.string().openapi({ description: "The media key the photo is kept under" }),
          url: z.string().url().openapi({ description: "The photo's public delivery URL" }),
          width: z.number().int().nullable(),
          height: z.number().int().nullable(),
          contentType: z.string(),
          bytes: z.number().int(),
        }),
      ),
    },
    400: { description: "No file, an empty one, too large, or not a photo (FILE_TOO_LARGE / INVALID_FILE_TYPE / UPLOAD_MISSING)" },
    503: { description: "The store's media is not configured (MEDIA_NOT_CONFIGURED)" },
  },
  handler: h.uploadCustomDesign,
});

const router = new OpenAPIHono<AppContext>();
router.openapi(uploadRoute.route, uploadRoute.handler);

export default router;
