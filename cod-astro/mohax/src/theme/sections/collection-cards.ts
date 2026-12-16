/** Cards that lead to collections, each with the collection's photo or one the merchant picks. */
import { defineComponent } from "@wocart/theme";
import { localeRouting, localizeHref, storefrontPath } from "@wocart/storefront";
import CollectionCards, { type CollectionCard } from "@/components/sections/CollectionCards.astro";
import { catalogPicture, pickedImage } from "@/lib/images";
import { alignField, headingFields, schemeField, styleField } from "../fields";
import { FIELD, GROUP, OPTION, SECTION, HELP } from "../labels";
import { ANYWHERE, l } from "./shared";

export const collectionCards = defineComponent({
  type: "collection-cards",
  component: CollectionCards,
  label: SECTION.collectionCards,
  group: GROUP.collections,
  placement: "section",
  capabilities: ANYWHERE,
  fields: [
    ...headingFields("home.collections"),
    alignField,
    {
      key: "layout",
      kind: "select",
      label: FIELD.layout, description: HELP.cardsLayout,
      options: ["tiles", "large"],
      optionLabels: { tiles: OPTION.tiles, large: OPTION.large },
      default: "tiles",
      display: "segmented",
    },
    {
      key: "cards",
      kind: "list",
      label: FIELD.cards,
      itemLabel: "label",
      max: 8,
      fields: [
        { key: "collection", kind: "collection", label: FIELD.collection },
        { key: "image", kind: "image", label: FIELD.image },
        { key: "label", kind: "text", label: FIELD.customLabel },
      ],
    },
    { key: "showCount", kind: "boolean", label: FIELD.showCount, default: true },
    schemeField(),
    styleField(),
  ],
  // A card whose collection no longer exists is left out; without a picked photo, a card shows the collection's own.
  load: async ({ storefront, context, props, reads }): Promise<{ cards: CollectionCard[] }> => {
    const routing = localeRouting(context.store);
    const cards: CollectionCard[] = [];
    for (const card of props.cards ?? []) {
      const handle = card.collection;
      if (!handle) continue;
      const collection = await reads.get(`collection:${handle}`, () => storefront.collections.get(handle));
      if (!collection) continue;
      cards.push({
        id: card.id,
        title: card.label || collection.title,
        href: localizeHref(storefrontPath("collection", { handle: collection.handle }), context.locale, routing),
        photo: pickedImage(card.image, context.store.media) ?? catalogPicture(collection.image),
        count: collection.productCount ?? null,
      });
    }
    return { cards };
  },
  presets: [{ key: "large", label: l("بطاقتان كبيرتان", "Deux grandes cartes", "Two large cards"), props: { layout: "large" } }],
});
