/**
 * Every section and block this theme offers, by the type a page document
 * names. A new section is registered here once; its `capabilities.surfaces`
 * decide which pages the editor offers it on.
 */
import { hero } from "./hero";
import { collectionCards } from "./collection-cards";
import { imageBanner } from "./image-banner";
import { productGrid } from "./product-grid";
import { featuredProduct } from "./featured-product";
import { testimonials } from "./testimonials";
import { richText } from "./rich-text";
import { faq } from "./faq";
import { productComponents } from "./product";
import { listingMain, pageMain } from "./listing";
import { checkoutMain, contactMain, searchMain, trackOrderMain } from "./store-pages";
import { thankYouMain } from "./thank-you";
import { landingComponents } from "./landing";
import { shellComponents } from "./shell";
import { frameHero, frameShowcase, frameCards, frameFeatures } from "./frames";

export const components = {
  hero,
  "collection-cards": collectionCards,
  "image-banner": imageBanner,
  "product-grid": productGrid,
  "featured-product": featuredProduct,
  testimonials,
  "rich-text": richText,
  faq,
  ...productComponents,
  "listing-main": listingMain,
  "page-main": pageMain,
  "search-main": searchMain,
  "track-order-main": trackOrderMain,
  "checkout-main": checkoutMain,
  "contact-main": contactMain,
  "thank-you-main": thankYouMain,
  ...landingComponents,
  ...shellComponents,
  "frame-hero": frameHero,
  "frame-showcase": frameShowcase,
  "frame-cards": frameCards,
  "frame-features": frameFeatures,
};
