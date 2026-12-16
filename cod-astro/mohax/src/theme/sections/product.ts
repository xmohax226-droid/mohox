/**
 * The product template: the product itself — its photos, always there, and a
 * column of blocks the merchant arranges around the order form, which can
 * move but never leave — then its reviews and products like it.
 */
import { defineComponent, type LoadContext } from "@wocart/theme";
import { routeProduct } from "./shared";
import { iconField, schemeField, styleField } from "../fields";
import { BLOCK, FIELD, GROUP, HELP, OPTION, SECTION } from "../labels";
import ProductMain from "@/components/product/ProductMain.astro";
import ProductReviews from "@/components/product/ProductReviews.astro";
import RelatedProducts from "@/components/product/RelatedProducts.astro";
import GalleryBlock from "@/components/product/blocks/GalleryBlock.astro";
import RatingBlock from "@/components/product/blocks/RatingBlock.astro";
import TitleBlock from "@/components/product/blocks/TitleBlock.astro";
import PriceBlock from "@/components/product/blocks/PriceBlock.astro";
import StockBlock from "@/components/product/blocks/StockBlock.astro";
import OrderBlock from "@/components/product/blocks/OrderBlock.astro";
import BenefitsBlock from "@/components/product/blocks/BenefitsBlock.astro";
import DescriptionBlock from "@/components/product/blocks/DescriptionBlock.astro";
import CollapsibleBlock from "@/components/product/blocks/CollapsibleBlock.astro";
import DetailsBlock from "@/components/product/blocks/DetailsBlock.astro";
import TextBlock from "@/components/product/blocks/TextBlock.astro";

const ON_PRODUCT = { surfaces: ["product"] };

const load = async (input: LoadContext) => ({ product: await routeProduct(input) });

const productGallery = defineComponent({
  type: "product-gallery",
  component: GalleryBlock,
  label: BLOCK.gallery,
  group: GROUP.product,
  placement: "block",
  capabilities: { insertable: false, ...ON_PRODUCT },
  fields: [
    {
      key: "thumbnails",
      kind: "select",
      label: FIELD.thumbnails, description: HELP.thumbnails,
      options: ["side", "below"],
      optionLabels: { side: OPTION.side, below: OPTION.below },
      default: "side",
      display: "segmented",
    },
  ],
  load,
});

const productRating = defineComponent({
  type: "product-rating",
  component: RatingBlock,
  label: BLOCK.rating,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  load,
});

const productTitle = defineComponent({
  type: "product-title",
  component: TitleBlock,
  label: BLOCK.title,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [{ key: "showCategory", kind: "boolean", label: FIELD.showCategory, default: true }],
  load,
});

const productPrice = defineComponent({
  type: "product-price",
  component: PriceBlock,
  label: BLOCK.price,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [{ key: "showSaving", kind: "boolean", label: FIELD.showSaving, default: true }],
  load,
});

const productStock = defineComponent({
  type: "product-stock",
  component: StockBlock,
  label: BLOCK.stock,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [{ key: "showLowStock", kind: "boolean", label: FIELD.showLowStock, default: true }],
  load,
});

/**
 * The options, the offers and the cash-on-delivery form whose fields are the
 * store's checkout form, set in the merchant dashboard; the theme only lays
 * it out. Every product page holds exactly one.
 */
const productOrder = defineComponent({
  type: "product-order",
  component: OrderBlock,
  label: BLOCK.order,
  group: GROUP.product,
  placement: "block",
  role: "order-form",
  capabilities: { insertable: false, ...ON_PRODUCT },
  fields: [
    { key: "showAssurances", kind: "boolean", label: FIELD.showAssurances, default: true },
    { key: "scheme", kind: "colorScheme", label: FIELD.formScheme, description: HELP.formScheme },
  ],
  load,
});

const productBenefits = defineComponent({
  type: "product-benefits",
  component: BenefitsBlock,
  label: BLOCK.benefits,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
});

const productDescription = defineComponent({
  type: "product-description",
  component: DescriptionBlock,
  label: BLOCK.description,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "product.description" },
    { key: "open", kind: "boolean", label: FIELD.open, default: true },
  ],
  load,
});

const productCollapsible = defineComponent({
  type: "product-collapsible",
  component: CollapsibleBlock,
  label: BLOCK.collapsible,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [
    { key: "title", kind: "text", label: FIELD.title },
    { key: "body", kind: "richtext", label: FIELD.body, formats: ["bold", "italic", "link", "list"] },
    iconField("truck"),
    { key: "open", kind: "boolean", label: FIELD.open, default: false },
  ],
});

const productDetails = defineComponent({
  type: "product-details",
  component: DetailsBlock,
  label: BLOCK.details,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "product.details" },
    { key: "open", kind: "boolean", label: FIELD.open, default: false },
  ],
  load,
});

const productText = defineComponent({
  type: "product-text",
  component: TextBlock,
  label: BLOCK.text,
  group: GROUP.product,
  placement: "block",
  capabilities: ON_PRODUCT,
  fields: [{ key: "text", kind: "richtext", label: FIELD.text, formats: ["bold", "italic", "link"], inline: true }],
});

const INFO_BLOCKS = [
  "product-rating",
  "product-title",
  "product-price",
  "product-stock",
  "product-order",
  "product-benefits",
  "product-description",
  "product-collapsible",
  "product-details",
  "product-text",
];

const productMain = defineComponent({
  type: "product-main",
  component: ProductMain,
  label: SECTION.productMain,
  group: GROUP.product,
  placement: "section",
  capabilities: { insertable: false, ...ON_PRODUCT },
  fixed: [{ name: "gallery", type: "product-gallery", label: BLOCK.gallery }],
  slots: [{ name: "info", allow: INFO_BLOCKS, max: 16, required: [{ type: "product-order", max: 1 }] }],
  fields: [schemeField(), styleField({ spacing: { paddingBlockStart: { base: "s0", md: "s5" }, paddingBlockEnd: { base: "s6", lg: "s8" } }, size: { width: { base: "wide" } } })],
  load,
});

const productReviews = defineComponent({
  type: "product-reviews",
  component: ProductReviews,
  label: SECTION.productReviews,
  group: GROUP.product,
  placement: "section",
  capabilities: { surfaces: ["product", "landing"] },
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "product.reviews" },
    { key: "showForm", kind: "boolean", label: FIELD.showForm, default: true },
    schemeField(),
    styleField(),
  ],
  presets: [
    {
      key: "read-only",
      label: { ar: "آراء فقط", fr: "Avis seulement", en: "Reviews only" },
      props: { showForm: false },
    },
  ],
  load: async (input) => {
    const product = await routeProduct(input);
    const empty = { rows: [], total: 0 };
    if (!product || !input.context.store.reviewsEnabled) return { product, reviews: empty };
    return { product, reviews: await input.reads.get(`reviews:${product.id}`, () => input.storefront.products.reviews.list(product.id, { limit: 6 })) };
  },
});

const relatedProducts = defineComponent({
  type: "related-products",
  component: RelatedProducts,
  label: SECTION.relatedProducts,
  group: GROUP.product,
  placement: "section",
  capabilities: ON_PRODUCT,
  fields: [
    { key: "title", kind: "text", label: FIELD.title, contentKey: "product.related" },
    {
      key: "source",
      kind: "select",
      label: FIELD.source, description: HELP.relatedSource,
      options: ["category", "collection"],
      optionLabels: { category: OPTION.sameCategory, collection: FIELD.collection },
      default: "category",
      display: "segmented",
    },
    { key: "collection", kind: "collection", label: FIELD.collection, default: "best-sellers", visibleIf: { field: "source", equals: "collection" } },
    { key: "limit", kind: "number", label: FIELD.limit, description: HELP.productsShown, default: 4, min: 2, max: 12, step: 1, display: "slider" },
    { key: "columns", kind: "number", label: FIELD.columns, min: 2, max: 5, step: 1, default: 4, display: "slider" },
    schemeField(),
    styleField(),
  ],
  // Products like this one: its category's, else the chosen collection's —
  // never the product itself. A product without a category falls back to the collection.
  presets: [
    {
      key: "same-collection",
      label: { ar: "من نفس المجموعة", fr: "Même collection", en: "Same collection" },
      props: {
        title: { ar: "من نفس المجموعة", fr: "Dans la même collection", en: "From the same collection" },
        source: "collection",
        collection: "best-sellers",
        limit: 8,
        columns: 4,
      },
    },
  ],
  load: async (input) => {
    const { storefront, props, reads } = input;
    const product = await routeProduct(input);
    if (!product) return { products: [] };
    const others = (rows: { id: string }[]) => rows.filter((row) => row.id !== product.id);
    const byCategory = props.source === "category" && product.category
      ? others(await reads.get(`related:category:${product.category.id}`, () => storefront.products.list({ categoryId: product.category!.id, limit: props.limit + 1 })))
      : [];
    const fromCollection = byCategory.length > 0 ? [] : others(await reads.get(`related:collection:${props.collection}`, () => storefront.products.list({ collection: props.collection, limit: props.limit + 1 })));
    return { products: [...byCategory, ...fromCollection].slice(0, props.limit) };
  },
});

export const productComponents = {
  "product-main": productMain,
  "product-gallery": productGallery,
  "product-rating": productRating,
  "product-title": productTitle,
  "product-price": productPrice,
  "product-stock": productStock,
  "product-order": productOrder,
  "product-benefits": productBenefits,
  "product-description": productDescription,
  "product-collapsible": productCollapsible,
  "product-details": productDetails,
  "product-text": productText,
  "product-reviews": productReviews,
  "related-products": relatedProducts,
};

