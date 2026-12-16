/** Questions and answers that open one at a time. */
import { defineComponent } from "@wocart/theme";
import Faq from "@/components/sections/Faq.astro";
import { alignField, headingFields, paragraphs, schemeField, sectionStyle, styleField } from "../fields";
import { FIELD, GROUP, SECTION } from "../labels";
import { WITH_LANDING, l } from "./shared";

export const faq = defineComponent({
  type: "faq",
  component: Faq,
  label: SECTION.faq,
  group: GROUP.content,
  placement: "section",
  capabilities: WITH_LANDING,
  fields: [
    ...headingFields("home.faq"),
    alignField,
    {
      key: "items",
      kind: "list",
      label: FIELD.questions,
      itemLabel: "question",
      max: 12,
      fields: [
        { key: "question", kind: "text", label: FIELD.question },
        { key: "answer", kind: "richtext", label: FIELD.answer, formats: ["bold", "italic", "link", "list"] },
      ],
    },
    schemeField(),
    styleField(sectionStyle("normal", "content")),
  ],
  presets: [
    {
      key: "cash-on-delivery",
      label: l("أسئلة الدفع عند الاستلام", "Questions sur le paiement à la livraison", "Cash-on-delivery questions"),
      props: {
        title: { ar: "أسئلة", fr: "Vos", en: "Your" },
        accent: { ar: "متكررة", fr: "questions", en: "questions" },
        subtitle: { ar: "", fr: "", en: "" },
        items: [
          {
            id: "pay",
            props: {
              question: { ar: "كيف أدفع؟", fr: "Comment je paie ?", en: "How do I pay?" },
              answer: paragraphs("نقدًا عند استلام طلبك. لا شيء تدفعه الآن.", "En espèces, à la livraison. Rien à payer maintenant.", "In cash, when your order arrives. Nothing to pay now."),
            },
          },
          {
            id: "fee",
            props: {
              question: { ar: "كم سعر التوصيل؟", fr: "Combien coûte la livraison ?", en: "How much is delivery?" },
              answer: paragraphs(
                "يختلف حسب ولايتك: تعرض استمارة الطلب سعر التوصيل قبل أن تؤكد.",
                "Cela dépend de votre wilaya : le formulaire de commande affiche les frais avant que vous confirmiez.",
                "It depends on your wilaya: the order form shows the fee before you confirm.",
              ),
            },
          },
          {
            id: "where",
            props: {
              question: { ar: "هل توصلون إلى ولايتي؟", fr: "Livrez-vous dans ma wilaya ?", en: "Do you deliver to my wilaya?" },
              answer: paragraphs(
                "اختر ولايتك في استمارة الطلب: تُظهر لك إن كان التوصيل متاحًا إليها وبأي سعر.",
                "Choisissez votre wilaya dans le formulaire de commande : il indique si la livraison y est possible et à quel prix.",
                "Pick your wilaya in the order form: it shows whether delivery is available there, and at what price.",
              ),
            },
          },
        ],
      },
    },
  ],
});
