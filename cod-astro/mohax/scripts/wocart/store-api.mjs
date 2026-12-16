import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { ROOT, STORE_STATE, fail, readJson } from "./lib.mjs";

export const LANGUAGES = ["ar", "fr", "en"];
export const PHOTO_TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export function localStore() {
  const store = readJson(join(STORE_STATE, "store.json"));
  if (!store) fail("This theme has no local store yet. Run: npm run store:setup");
  return store;
}

/** The store's merchant API, with the admin's key. Throws with the answer when a call fails. */
export function merchantApi(store) {
  return async function api(method, path, body, headers = {}) {
    const isBytes = body instanceof Uint8Array;
    const response = await fetch(`${store.apiUrl}${path}`, {
      method,
      headers: { "X-API-Key": store.admin.apiKey, ...(isBytes || body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
      body: body === undefined ? undefined : isBytes ? body : JSON.stringify(body),
    });
    const text = await response.text();
    const json = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}: ${text.slice(0, 300)}`);
    return json;
  };
}

/** Why a photo in a file cannot be uploaded, or null. A web address is checked when it is fetched. */
export function photoProblem(photo) {
  if (/^https?:\/\//.test(photo)) return null;
  const path = resolve(ROOT, photo);
  if (!existsSync(path)) return `${photo} does not exist`;
  if (!PHOTO_TYPES[extname(path).toLowerCase()]) return `${photo} must be .jpg, .png, .webp or .gif`;
  if (statSync(path).size > MAX_PHOTO_BYTES) return `${photo} is over 10 MB`;
  return null;
}

async function photoBytes(photo) {
  if (!/^https?:\/\//.test(photo)) {
    const path = resolve(ROOT, photo);
    return { bytes: new Uint8Array(readFileSync(path)), type: PHOTO_TYPES[extname(path).toLowerCase()] };
  }
  const response = await fetch(photo, { headers: { accept: "image/jpeg,image/png,image/webp;q=0.9,*/*;q=0.5" } });
  if (!response.ok) throw new Error(`${photo} answered ${response.status}`);
  const type = (response.headers.get("content-type") ?? "").split(";")[0];
  if (!Object.values(PHOTO_TYPES).includes(type)) throw new Error(`${photo} is ${type || "an unknown type"}; the store takes JPEG, PNG, WebP or GIF`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_PHOTO_BYTES) throw new Error(`${photo} is over 10 MB`);
  return { bytes, type };
}

/** A photo's pixel size from its header (PNG, JPEG, WebP, GIF), or undefined. */
export function photoSize(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let at = 2; at + 9 < bytes.length; ) {
      if (bytes[at] !== 0xff) return undefined;
      const marker = bytes[at + 1];
      const length = view.getUint16(at + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
      at += 2 + length;
    }
    return undefined;
  }
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    if (chunk === "VP8X") return { width: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)), height: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) };
    if (chunk === "VP8 ") return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    if (chunk === "VP8L") {
      const b = view.getUint32(21, true);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  return undefined;
}

/** Uploads a photo (a file or a web address) into the store's media; its Media Key and size. */
export async function uploadPhoto(api, photo) {
  const { bytes, type } = await photoBytes(photo);
  const ticket = (await api("POST", "/api/media/uploads", { folder: "products", contentType: type, bytes: bytes.length })).data;
  const send = ticket.send;
  if (send.kind !== "relay") throw new Error(`the store asked to send photos ${send.kind}; these commands send them through the store only`);
  await api(send.method, send.url, bytes, send.headers ?? { "Content-Type": type });
  const key = (await api("POST", `/api/media/uploads/${ticket.mediaId}/complete`)).data.key;
  return { key, ...(photoSize(bytes) ?? {}) };
}
