import { defineComponent } from "@wocart/theme";
import FrameHero from "@/components/sections/FrameHero.astro";
import FrameShowcase from "@/components/sections/FrameShowcase.astro";
import FrameCards from "@/components/sections/FrameCards.astro";
import FrameFeatures from "@/components/sections/FrameFeatures.astro";
import { iconField, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { WITH_LANDING, l } from "./shared";

export const frameHero = defineComponent({
  type: "frame-hero",
  component: FrameHero,
  label: SECTION.frameHero,
  group: GROUP.hero,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    { key: "badge", kind: "text", label: FIELD.badge },
    { key: "title", kind: "text", label: FIELD.title },
    { key: "subtitle", kind: "textarea", label: FIELD.subtitle },
    { key: "primaryLabel", kind: "text", label: FIELD.buttonLabel },
    { key: "primaryHref", kind: "url", label: FIELD.buttonLink, default: "/customize" },
    { key: "secondaryLabel", kind: "text", label: FIELD.buttonLabel },
    { key: "secondaryHref", kind: "url", label: FIELD.buttonLink, default: "/#showcase" },
    schemeField(),
    styleField(sectionStyle("normal", "wide")),
  ],
  presets: [
    {
      key: "frames",
      label: l("واجهة الإطارات", "Accueil cadres", "Frames hero"),
      props: {
        badge: l("إطارات مخصصة · 5 مقاسات قياسية", "Cadres personnalisés · 5 formats standards", "Custom frames · 5 standard sizes"),
        title: l("ابني هديتك لنفسك", "Créez votre cadeau pour vous-même", "Build your gift for yourself"),
        subtitle: l("اختر لحظتك المفضلة، لوحتك الفنية، أو البوستر الأقرب لذوقك، وصمّم لها إطاراً بالأسود أو الأبيض يليق بمساحتك الخاصة ويبقى معك لسنوات.", "Choisissez votre moment préféré, votre œuvre ou votre affiche favorite, et encadrez-la en noir ou blanc, digne de votre espace, pour des années.", "Pick your favorite moment, artwork or poster, and frame it in black or white for your space, made to last for years."),
        primaryLabel: l("صمّم إطارك الآن", "Créez votre cadre", "Design your frame now"),
        primaryHref: "/customize",
        secondaryLabel: l("استكشف الإطارات", "Découvrir les cadres", "Explore frames"),
        secondaryHref: "/#showcase",
      },
    },
  ],
});

export const frameShowcase = defineComponent({
  type: "frame-showcase",
  component: FrameShowcase,
  label: SECTION.frameShowcase,
  group: GROUP.hero,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    { key: "image", kind: "image", label: FIELD.image },
    { key: "title", kind: "text", label: FIELD.title },
    { key: "body", kind: "textarea", label: FIELD.body },
    { key: "sizes", kind: "text", label: FIELD.sizes },
    schemeField(),
    styleField(sectionStyle("normal", "wide")),
  ],
  presets: [
    {
      key: "showcase",
      label: l("عرض الإطارات", "Présentation des cadres", "Frames showcase"),
      props: {
        title: l("صورك الشخصية، لوحاتك الفنية، وبوستراتك الأيقونية في إطار واحد", "Vos photos, vos œuvres et vos affiches iconiques dans un seul cadre", "Your photos, artwork and iconic posters in one frame"),
        body: l("تحكم كامل في لون الإطار، عرض الحاشية البيضاء، والمقاس المناسب لجدارك من 20 × 30 سم حتى 70 × 100 سم.", "Contrôle total de la couleur du cadre, de la passe-partout et du format adapté à votre mur, de 20 × 30 cm à 70 × 100 cm.", "Full control over frame color, mat width and the size that fits your wall, from 20 × 30 cm to 70 × 100 cm."),
        sizes: "20×30 — 70×100 cm",
      },
    },
  ],
});

export const frameCards = defineComponent({
  type: "frame-cards",
  component: FrameCards,
  label: SECTION.frameCards,
  group: GROUP.hero,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    {
      key: "cards",
      kind: "list",
      label: FIELD.cards,
      itemLabel: "title",
      min: 1,
      max: 4,
      fields: [
        { key: "image", kind: "image", label: FIELD.image },
        { key: "title", kind: "text", label: FIELD.title },
        { key: "body", kind: "textarea", label: FIELD.body },
        { key: "href", kind: "url", label: FIELD.link, default: "/customize" },
      ],
    },
    schemeField(),
    styleField(sectionStyle("none", "wide")),
  ],
  presets: [
    {
      key: "customize",
      label: l("بطاقتا تخصيص", "Deux cartes de personnalisation", "Two customize cards"),
      props: {
        cards: [
          { id: "personal", props: { title: l("الذكريات والصور الشخصية", "Souvenirs et photos personnelles", "Memories & personal photos"), body: l("ارفع صورتك مباشرة واحصل على معاينة فورية داخل إطار أسود مطفي أو أبيض نقي.", "Téléversez votre photo et voyez-la aussitôt dans un cadre noir mat ou blanc pur.", "Upload your photo and preview it instantly in a matte black or pure white frame."), href: "/customize" } },
          { id: "posters", props: { title: l("اللوحات والبوسترات الأيقونية", "Tableaux et affiches iconiques", "Artwork & iconic posters"), body: l("تشكيلة مختارة من البوسترات الفنية والطباعات المحدودة جاهزة للتأطير والتعليق فوراً.", "Une sélection d'affiches artistiques et d'impressions limitées, prêtes à encadrer et accrocher.", "A curated selection of artwork posters and limited prints, ready to frame and hang."), href: "/customize" } },
        ],
      },
    },
  ],
});

export const frameFeatures = defineComponent({
  type: "frame-features",
  component: FrameFeatures,
  label: SECTION.frameFeatures,
  group: GROUP.content,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    { key: "title", kind: "text", label: FIELD.title },
    { key: "subtitle", kind: "textarea", label: FIELD.subtitle },
    {
      key: "items",
      kind: "list",
      label: FIELD.cards,
      itemLabel: "title",
      min: 1,
      max: 8,
      fields: [
        iconField("sparkles"),
        { key: "tag", kind: "text", label: FIELD.tag },
        { key: "title", kind: "text", label: FIELD.title },
        { key: "body", kind: "textarea", label: FIELD.body },
      ],
    },
    schemeField(),
    styleField(sectionStyle("none", "wide")),
  ],
  presets: [
    {
      key: "standards",
      label: l("مواصفات الإطارات", "Qualités des cadres", "Frame standards"),
      props: {
        title: l("جودة المعارض في كل تفصيل", "La qualité d'exposition dans chaque détail", "Gallery quality in every detail"),
        items: [
          { id: "print", props: { icon: "image", tag: "300 DPI", title: l("طباعة فائقة الوضوح", "Impression ultra-nette", "Ultra-clear printing"), body: l("طباعة أرشيفية بدقة 300 نقطة في البوصة على ورق فني قطني بوزن 250 جم يحفظ أدق التفاصيل دون بهتان.", "Impression archivistique 300 dpi sur papier coton 250 g qui conserve les moindres détails sans jaunir.", "Archival 300 dpi printing on 250 g cotton art paper that keeps the finest detail from fading.") } },
          { id: "build", props: { icon: "shield", tag: "2 FINISHES", title: l("متانة وإتقان بالأسود والأبيض", "Solidité et finition noir et blanc", "Built to last in black & white"), body: l("إطارات خشبية صلبة بتشطيب أسود عميق أو أبيض نقي، مزودة بزجاج أكريليك شفاف مضاد للانعكاس والكسر.", "Cadres en bois massif, finition noir profond ou blanc pur, avec verre acrylique transparent anti-reflet et anti-casse.", "Solid wood frames in deep black or pure white, with clear anti-glare acrylic glazing.") } },
        ],
      },
    },
  ],
});
