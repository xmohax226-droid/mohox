import { describe, expect, it } from "vitest";
import type { MediaDelivery } from "@wocart/storefront";
import { catalogPicture, imageSrcset, imageUrl, pickedImage } from "../../src/lib/images";

const IMAGEKIT: MediaDelivery = { kind: "imagekit", origin: "https://ik.imagekit.io/wocart/stores/demo" };
const DIRECT: MediaDelivery = { kind: "direct", origin: "http://localhost:8787/media" };
const PHOTO = `${IMAGEKIT.origin}/products/shirt.webp`;

describe("the theme's photos", () => {
  it("asks the store's delivery for a photo at its size, cropped to a ratio or kept in shape", () => {
    expect(imageUrl(PHOTO, IMAGEKIT, 240, 1)).toBe(`${PHOTO}?tr=w-240,h-240,c-maintain_ratio,q-82,f-auto`);
    expect(imageUrl(PHOTO, IMAGEKIT, 1080)).toBe(`${PHOTO}?tr=w-1080,c-at_max,q-82,f-auto`);
    expect(imageSrcset(PHOTO, IMAGEKIT, [360, 720], 1.25)).toBe(`${PHOTO}?tr=w-360,h-450,c-maintain_ratio,q-82,f-auto 360w, ${PHOTO}?tr=w-720,h-900,c-maintain_ratio,q-82,f-auto 720w`);
  });

  it("keeps a photo's URL when its delivery does not resize it, and has nothing for no photo", () => {
    expect(imageUrl(`${DIRECT.origin}/products/a.png`, DIRECT, 240)).toBe(`${DIRECT.origin}/products/a.png`);
    expect(imageSrcset(`${DIRECT.origin}/products/a.png`, DIRECT, [360])).toBeUndefined();
    expect(imageUrl(null, IMAGEKIT, 240)).toBeNull();
  });

  it("draws a picked image from its key, and a catalog photo with its size", () => {
    expect(pickedImage({ key: "products/hero.webp", alt: "Chemise" }, IMAGEKIT)?.src).toBe(`${IMAGEKIT.origin}/products/hero.webp`);
    expect(catalogPicture({ key: "products/shirt.webp", url: PHOTO, width: 1200, height: 1500, altText: null })).toEqual({ src: PHOTO, alt: "", width: 1200, height: 1500, position: undefined });
  });
});
