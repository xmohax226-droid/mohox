#!/usr/bin/env node
/**
 * Fills the local store from one file, through the store's merchant API:
 * collections, products with their sizes or colours, photos, their words in
 * ar, fr and en, and reviews.
 *
 *   npm run store:catalog -- design/catalog.json
 *
 * The file (prices in whole dinars; ar is the store's primary language):
 *
 * {
 *   "collections": [{ "handle": "running", "title": { "ar": "…", "fr": "…", "en": "…" } }],
 *   "products": [{
 *     "handle": "trail-runner",
 *     "name": { "ar": "…", "fr": "…", "en": "…" },
 *     "description": { "ar": "…", "fr": "…", "en": "…" },
 *     "price": 8900, "compareAtPrice": 11000, "stock": 20,
 *     "options": [{ "name": "Size", "values": ["40", "41", "42"] }],
 *     "photos": ["design/photos/trail-runner-1.jpg", "https://…/photo.jpg"],
 *     "collections": ["running"],
 *     "reviews": [{ "name": "Amina", "rating": 5, "body": "Light and true to size." }]
 *   }]
 * }
 *
 * Every handle in a product's "collections" is listed in "collections" above,
 * or is a collection the store already has; the command checks this before it
 * adds anything.
 *
 * A product or collection whose handle the store already has is kept as it
 * is, so the command can run again after adding to the file.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT, fail, parseArgs } from "./lib.mjs";
import { LANGUAGES, localStore, merchantApi, photoProblem, uploadPhoto } from "./store-api.mjs";

process.on("uncaughtException", (error) => fail(error.message));

const { positional } = parseArgs();
const file = resolve(ROOT, positional[0] ?? "design/catalog.json");
if (!existsSync(file)) fail(`${file} is missing. Write the catalog first (the format is at the top of scripts/wocart/catalog.mjs).`);
const catalog = JSON.parse(readFileSync(file, "utf8"));
const store = localStore();
const api = merchantApi(store);

const problems = [];
const handle = /^[a-z0-9][a-z0-9-]{0,63}$/;
const words = (value, field, where, required = true) => {
  if (value === undefined && !required) return;
  if (typeof value === "string") return;
  if (!value || typeof value !== "object" || !LANGUAGES.some((l) => typeof value[l] === "string" && value[l].trim())) problems.push(`${where}: "${field}" needs text, as a string or { "ar", "fr", "en" }`);
};
for (const [i, c] of (catalog.collections ?? []).entries()) {
  if (!handle.test(c.handle ?? "")) problems.push(`collections[${i}]: "handle" must be lowercase letters, digits and hyphens`);
  words(c.title, "title", `collections[${i}]`);
}
if (!Array.isArray(catalog.products) || !catalog.products.length) problems.push(`"products" must list at least one product`);
for (const [i, p] of (catalog.products ?? []).entries()) {
  const where = `products[${i}]${p.handle ? ` (${p.handle})` : ""}`;
  if (!handle.test(p.handle ?? "")) problems.push(`${where}: "handle" must be lowercase letters, digits and hyphens`);
  words(p.name, "name", where);
  words(p.description, "description", where, false);
  if (!Number.isInteger(p.price) || p.price < 0) problems.push(`${where}: "price" must be whole dinars (an integer)`);
  if (p.compareAtPrice !== undefined && (!Number.isInteger(p.compareAtPrice) || p.compareAtPrice <= p.price)) problems.push(`${where}: "compareAtPrice" must be whole dinars above the price`);
  for (const photo of p.photos ?? []) {
    const problem = photoProblem(photo);
    if (problem) problems.push(`${where}: photo ${problem}`);
  }
  for (const [j, r] of (p.reviews ?? []).entries()) {
    if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) problems.push(`${where} reviews[${j}]: "rating" must be 1 to 5`);
    if (!r.name || (r.body ?? "").trim().length < 10) problems.push(`${where} reviews[${j}]: needs "name" and a "body" of at least 10 characters`);
  }
}
if (problems.length) fail(`${file} has ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);

const primaryOf = (value) => (typeof value === "string" ? value : value.ar ?? value.fr ?? value.en);
const inLanguage = (value, locale) => (typeof value === "string" ? null : value?.[locale] ?? null);

async function all(path) {
  const items = [];
  for (let offset = 0; ; offset += 100) {
    const page = await api("GET", `${path}${path.includes("?") ? "&" : "?"}limit=100&offset=${offset}`);
    const list = page.data ?? [];
    items.push(...list);
    if (list.length < 100) return items;
  }
}

function combinations(options) {
  return options.reduce((acc, option) => acc.flatMap((combo) => option.values.map((value) => ({ ...combo, [option.name]: value }))), [{}]);
}

await api("PATCH", "/api/stores/me", { languages: LANGUAGES.map((locale) => ({ locale, published: true })) });

const existingCollections = new Map((await all("/api/collections")).map((c) => [c.handle, c]));
const collectionIds = new Map();
for (const c of catalog.collections ?? []) {
  let id = existingCollections.get(c.handle)?.id;
  if (!id) {
    id = (await api("POST", "/api/collections", { handle: c.handle, title: primaryOf(c.title) })).data.id;
    console.log(`  + collection ${c.handle}`);
  }
  for (const locale of LANGUAGES.slice(1)) {
    const title = inLanguage(c.title, locale);
    if (title) await api("PATCH", `/api/collections/${id}/translations`, { locale, values: { title } });
  }
  collectionIds.set(c.handle, id);
}
for (const [handleName, c] of existingCollections) if (!collectionIds.has(handleName)) collectionIds.set(handleName, c.id);
const unknown = catalog.products.flatMap((p) => (p.collections ?? []).filter((h) => !collectionIds.has(h)).map((h) => `${p.handle} names the collection "${h}", which neither "collections" lists nor the store has`));
if (unknown.length) fail(`Nothing was added to the products:\n  ${unknown.join("\n  ")}\nAdd each to "collections" with its title in ar, fr and en.`);

const existingProducts = new Map((await all("/api/products")).map((p) => [p.handle, p]));
const members = new Map();
let created = 0;
for (const p of catalog.products) {
  let id = existingProducts.get(p.handle)?.id;
  if (id) console.log(`  = ${p.handle} (already in the store)`);
  else {
    const options = (p.options ?? []).filter((o) => o.values?.length);
    const sku = p.handle.toUpperCase();
    const description = p.description ? primaryOf(p.description) : undefined;
    const product = (
      await api("POST", "/api/products", {
        name: primaryOf(p.name),
        handle: p.handle,
        price: p.price,
        ...(p.compareAtPrice ? { compareAtPrice: p.compareAtPrice } : {}),
        ...(description ? { description, descriptionFormat: /<[a-z][\s\S]*>/i.test(description) ? "html" : "text" } : {}),
        ...(options.length
          ? { hasVariants: true, variantOptions: options.map((o) => ({ name: o.name, values: o.values.map((value) => ({ value: String(value) })) })) }
          : { sku, inventory: p.stock ?? 10 }),
      })
    ).data;
    id = product.id;
    try {
      if (options.length) {
        for (const [index, variations] of combinations(options).entries()) {
          await api("POST", `/api/products/${id}/variants`, {
            variations: Object.fromEntries(Object.entries(variations).map(([k, v]) => [k, String(v)])),
            price: p.price,
            ...(p.compareAtPrice ? { compareAtPrice: p.compareAtPrice } : {}),
            sku: `${sku}-${Object.values(variations).join("-")}`.toUpperCase().replace(/[^A-Z0-9-]+/g, "-"),
            inventory: p.stock ?? 10,
            position: index + 1,
            isDefault: index === 0,
          });
        }
      }
      for (const locale of LANGUAGES.slice(1)) {
        const values = {};
        if (inLanguage(p.name, locale)) values.name = inLanguage(p.name, locale);
        if (inLanguage(p.description, locale)) values.description = inLanguage(p.description, locale);
        if (Object.keys(values).length) await api("PATCH", `/api/products/${id}/translations`, { locale, values });
      }
      for (const [index, photo] of (p.photos ?? []).entries()) {
        try {
          const { key: mediaKey } = await uploadPhoto(api, photo);
          await api("POST", `/api/products/${id}/images`, { mediaKey, position: index + 1, altText: primaryOf(p.name) });
        } catch (error) {
          console.log(`    ! photo ${photo}: ${error.message}`);
        }
      }
      for (const r of p.reviews ?? []) {
        await api("POST", "/api/reviews", { productId: id, customerName: r.name, rating: r.rating, ...(r.title ? { title: r.title } : {}), body: r.body, publish: true });
      }
    } catch (error) {
      await api("DELETE", `/api/products/${id}`).catch(() => {});
      fail(`${p.handle} was not added (${error.message}). Fix the cause and run the command again.`);
    }
    created += 1;
    console.log(`  + ${p.handle}: ${(p.photos ?? []).length} photo(s), ${(p.reviews ?? []).length} review(s)`);
  }
  for (const handleName of p.collections ?? []) {
    if (!collectionIds.has(handleName)) fail(`${p.handle} names the collection "${handleName}", which "collections" does not list.`);
    if (!members.has(handleName)) members.set(handleName, []);
    members.get(handleName).push(id);
  }
}

for (const [handleName, ids] of members) {
  const id = collectionIds.get(handleName);
  const current = (await api("GET", `/api/collections/${id}`)).data;
  const kept = (current.productIds ?? current.products?.map((p) => p.id) ?? []).filter((pid) => !ids.includes(pid));
  await api("PUT", `/api/collections/${id}/products`, { productIds: [...kept, ...ids] });
}

console.log(`\n✔ ${created} product(s) added, ${catalog.products.length - created} kept. Check them: npm run store:status`);
