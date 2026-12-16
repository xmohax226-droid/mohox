/**
 * Reviews: play a voice note, open a photo, show the next page, write one.
 * Writing proves the purchase first, then sends each photo (shrunk in the
 * browser) and the voice note the moment it is added, with its progress and a
 * retry, so sending the review only names what already arrived. Every rule is
 * the server's; this script shows its answers in the page's words.
 */
import { REVIEW_TEXT_LIMITS, STOREFRONT_API_PATHS, storefrontApiPath, type Review, type ReviewEligibility } from "@wocart/storefront";
import { canRecordVoice, createReviewSession, createVoiceRecorder, type VoiceRecorder } from "@wocart/storefront/review-media";
import { formatMessage } from "@wocart/theme/messages";
import { bindEach } from "@wocart/theme/lifecycle";
import { reviewRefusalWords, type ReviewStep } from "@/lib/review-refusals";
import { readPublicConfig } from "./public-config";
import { bindVoice, clock } from "./voice-note";

const config = readPublicConfig();
const PAGE = 6;

// ── Photos and the next page ──────────────────────────────────────────────

bindEach<HTMLElement>("#reviews", (section) => {
  const dialog = section.querySelector<HTMLDialogElement>("[data-photo-dialog]");
  const full = dialog?.querySelector<HTMLImageElement>("[data-photo-full]");
  section.addEventListener("click", (event) => {
    const photo = (event.target as HTMLElement).closest<HTMLElement>("[data-review-photo]");
    if (!photo || !dialog || !full) return;
    full.src = photo.dataset.reviewPhoto ?? "";
    dialog.showModal();
  });
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog || (event.target as HTMLElement).closest("[data-photo-close]")) dialog.close();
  });

  const list = section.querySelector<HTMLElement>("[data-reviews-list]");
  const template = section.querySelector<HTMLTemplateElement>("[data-review-template]");
  const more = section.querySelector<HTMLButtonElement>("[data-reviews-more]");
  if (!list || !template || !more) return;
  more.addEventListener("click", async () => {
    more.disabled = true;
    try {
      const loaded = Number(list.dataset.loaded) || 0;
      const response = await fetch(`${storefrontApiPath("reviewsList", { productId: list.dataset.productId ?? "" })}?limit=${PAGE}&offset=${loaded}`);
      const answer = (await response.json()) as { data?: Review[]; total?: number };
      for (const review of answer.data ?? []) list.append(card(template, review));
      list.dataset.loaded = String(loaded + (answer.data?.length ?? 0));
      if (Number(list.dataset.loaded) >= (answer.total ?? 0) || (answer.data?.length ?? 0) === 0) more.parentElement?.remove();
    } finally {
      more.disabled = false;
    }
  });
});

function card(template: HTMLTemplateElement, review: Review): HTMLElement {
  const node = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const set = (selector: string, text: string | null | undefined) => {
    const element = node.querySelector<HTMLElement>(selector);
    if (!element) return;
    element.textContent = text ?? "";
    element.hidden = !text;
  };
  set("[data-review-name]", review.customerName);
  set("[data-review-initial]", review.customerName.slice(0, 1));
  set("[data-review-title]", review.title);
  set("[data-review-body]", review.body);
  const date = node.querySelector<HTMLTimeElement>("[data-review-date]");
  if (date) {
    date.dateTime = review.createdAt;
    date.textContent = new Intl.DateTimeFormat(config.localeTag, { day: "numeric", month: "long", year: "numeric" }).format(new Date(review.createdAt));
  }
  node.querySelector<HTMLElement>("[data-review-verified]")!.hidden = !review.verified;
  const rating = Math.round(review.rating);
  const stars = node.querySelector<HTMLElement>("[data-review-stars]");
  stars?.querySelectorAll("svg").forEach((star, index) => star.classList.toggle("star-empty", index >= rating));
  stars?.setAttribute("aria-label", formatMessage(config.content, "a11y.rating", { rating: String(rating) }, { locale: config.localeTag }));
  const photos = node.querySelector<HTMLElement>("[data-review-photos]");
  const images = review.media.filter((media) => media.kind === "image");
  if (photos) {
    photos.hidden = images.length === 0;
    for (const image of images) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "review-card__photo";
      button.dataset.reviewPhoto = image.url;
      button.setAttribute("aria-label", config.content["reviews.openPhoto"] ?? "");
      const img = document.createElement("img");
      img.src = image.thumbUrl ?? image.url;
      img.alt = "";
      img.width = 76;
      img.height = 76;
      img.loading = "lazy";
      button.append(img);
      photos.append(button);
    }
  }
  const voice = review.media.find((media) => media.kind === "audio");
  const voiceBox = node.querySelector<HTMLElement>("[data-review-voice]");
  if (voiceBox) {
    voiceBox.hidden = !voice;
    if (voice) {
      const player = voiceBox.querySelector<HTMLElement>("[data-voice-note]")!;
      player.querySelector<HTMLAudioElement>("[data-voice-audio]")!.src = voice.url;
      player.dataset.durationMs = String(voice.durationMs ?? 0);
      const time = player.querySelector<HTMLElement>("[data-voice-time]")!;
      time.dataset.length = voice.durationMs ? clock(voice.durationMs / 1000) : "";
      time.textContent = time.dataset.length;
      bindVoice(player);
    }
  }
  return node;
}

// ── Writing a review ──────────────────────────────────────────────────────

type Copy = Record<string, string>;
interface Upload {
  kind: "image" | "audio";
  node: HTMLLIElement;
  file: Blob;
  durationMs?: number;
  uploadId: string | null;
  state: "sending" | "sent" | "failed";
  cancel?: () => void;
}

bindEach<HTMLDialogElement>("[data-review-dialog]", (dialog) => {
  const root = dialog.querySelector<HTMLElement>("[data-review-form]")!;
  const copy: Copy = JSON.parse(root.dataset.copy ?? "{}");
  const say = (key: string, values?: Record<string, string | number>) => formatMessage(copy, key, values, { locale: config.localeTag });
  const $ = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const find = $<HTMLFormElement>("[data-review-find]");
  const write = $<HTMLFormElement>("[data-review-write]");
  const error = $<HTMLElement>("[data-review-error]");
  const success = $<HTMLElement>("[data-review-success]");
  const fileTemplate = $<HTMLTemplateElement>("[data-review-file-template]");
  const recordButton = $<HTMLButtonElement>("[data-review-record]");
  const stopButton = $<HTMLButtonElement>("[data-review-stop]");
  const timer = $<HTMLElement>("[data-review-timer]");
  const stars = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-star]"));

  const session = createReviewSession({ routes: { eligibility: STOREFRONT_API_PATHS.reviewEligibility, upload: STOREFRONT_API_PATHS.reviewUpload, submit: STOREFRONT_API_PATHS.reviewSubmit } });
  let rating = 0;
  let files: Upload[] = [];
  let recorder: VoiceRecorder | null = null;

  const showError = (message: string) => {
    error.textContent = message;
    error.hidden = false;
    error.scrollIntoView({ block: "nearest" });
  };
  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };
  const refusal = (code: string | null, step: ReviewStep) => say(reviewRefusalWords(code, step), { count: REVIEW_TEXT_LIMITS.bodyMin });
  const busy = (button: HTMLButtonElement, on: boolean) => {
    button.disabled = on;
    button.toggleAttribute("aria-busy", on);
  };

  document.querySelectorAll<HTMLElement>("[data-review-open]").forEach((button) => button.addEventListener("click", () => dialog.showModal()));
  dialog.querySelectorAll<HTMLElement>("[data-review-close]").forEach((button) => button.addEventListener("click", () => dialog.close()));
  dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
  dialog.addEventListener("close", () => recorder?.cancel());

  find.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError();
    const data = new FormData(find);
    const orderNumber = String(data.get("orderNumber") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    if (!orderNumber || !phone) return showError(say("reviews.errorOrder"));
    const button = $<HTMLButtonElement>("[data-review-find-button]");
    busy(button, true);
    const found = await session.find({ orderNumber, phone });
    busy(button, false);
    if (found.status === "refused") return showError(refusal(found.code, "find"));
    if (!found.eligibility.products.some((product) => !product.reviewed)) return showError(say("reviews.nothingLeft"));
    openWriting(found.eligibility);
  });

  function openWriting(eligibility: ReviewEligibility) {
    $<HTMLElement>("[data-review-order]").textContent = say("reviews.orderFound", { order: eligibility.orderNumber });
    const list = $<HTMLElement>("[data-review-product-list]");
    const template = $<HTMLTemplateElement>("[data-review-product-template]");
    list.replaceChildren();
    const preferred =
      eligibility.products.find((product) => product.productId === root.dataset.productId && !product.reviewed) ??
      eligibility.products.find((product) => !product.reviewed);
    for (const product of eligibility.products) {
      const option = template.content.firstElementChild!.cloneNode(true) as HTMLLabelElement;
      const input = option.querySelector("input")!;
      input.value = product.productId;
      input.disabled = product.reviewed;
      input.checked = product.productId === preferred?.productId;
      option.querySelector<HTMLElement>("[data-name]")!.textContent = product.name;
      option.querySelector<HTMLElement>("[data-done]")!.hidden = !product.reviewed;
      list.append(option);
    }
    $<HTMLElement>("[data-review-products]").hidden = eligibility.products.length < 2;
    const media = eligibility.media;
    $<HTMLElement>("[data-review-photos-block]").hidden = !media || media.maxPhotos === 0;
    $<HTMLElement>("[data-review-voice-block]").hidden = !media || media.voiceMaxSeconds === null;
    if (media?.maxPhotos) $<HTMLElement>("[data-review-photos-limit]").textContent = say("reviews.photosLimit", { count: media.maxPhotos });
    if (media?.voiceMaxSeconds) {
      $<HTMLElement>("[data-review-voice-limit]").textContent = say("reviews.voiceLimit", { count: media.voiceMaxSeconds });
      recordButton.hidden = !canRecordVoice();
    }
    find.hidden = true;
    write.hidden = false;
    stars[0]?.focus();
  }

  $<HTMLButtonElement>("[data-review-change]").addEventListener("click", () => {
    recorder?.cancel();
    session.reset();
    files = [];
    $<HTMLElement>("[data-review-photo-list]").replaceChildren();
    $<HTMLElement>("[data-review-voice-list]").replaceChildren();
    write.hidden = true;
    find.hidden = false;
    clearError();
  });

  const paintStars = (value: number) => stars.forEach((star) => star.classList.toggle("is-on", Number(star.dataset.star) <= value));
  stars.forEach((star) => {
    star.addEventListener("click", () => {
      rating = Number(star.dataset.star);
      stars.forEach((other) => other.setAttribute("aria-checked", String(other === star)));
      paintStars(rating);
    });
    star.addEventListener("mouseenter", () => paintStars(Number(star.dataset.star)));
    star.addEventListener("mouseleave", () => paintStars(rating));
  });

  const sentVoice = () => files.some((item) => item.kind === "audio" && item.state === "sent");
  const bodyHint = () => ($<HTMLElement>("[data-review-body-hint]").hidden = !files.some((item) => item.kind === "audio"));

  function show(item: Upload, state: Upload["state"], progress = 0, message?: string) {
    item.state = state;
    item.node.dataset.state = state;
    item.node.querySelector<HTMLElement>("[data-status]")!.textContent = state === "failed" ? message ?? say("reviews.notSent") : state === "sent" ? "" : say("reviews.sending");
    item.node.querySelector<HTMLElement>("[data-progress]")!.style.inlineSize = `${Math.round((state === "sent" ? 1 : progress) * 100)}%`;
    item.node.querySelector<HTMLElement>("[data-retry]")!.hidden = state !== "failed";
  }

  function send(item: Upload) {
    show(item, "sending");
    const upload = session.upload(item.file, { kind: item.kind, ...(item.durationMs ? { durationMs: item.durationMs } : {}), onProgress: (share) => show(item, "sending", share) });
    item.cancel = upload.cancel;
    void upload.result.then((result) => {
      if (result.status === "cancelled" || !files.includes(item)) return;
      if (result.status === "sent") {
        item.uploadId = result.uploadId;
        show(item, "sent");
      } else show(item, "failed", 0, refusal(result.code, "upload"));
    });
  }

  function add(kind: Upload["kind"], file: Blob, durationMs?: number) {
    const node = fileTemplate.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
    const item: Upload = { kind, node, file, ...(durationMs ? { durationMs } : {}), uploadId: null, state: "sending" };
    const preview = URL.createObjectURL(file);
    const media = node.querySelector<HTMLImageElement | HTMLAudioElement>(kind === "image" ? "img" : "audio")!;
    media.src = preview;
    media.hidden = false;
    node.querySelector<HTMLButtonElement>("[data-remove]")!.addEventListener("click", () => {
      item.cancel?.();
      URL.revokeObjectURL(preview);
      node.remove();
      files = files.filter((other) => other !== item);
      bodyHint();
    });
    node.querySelector<HTMLButtonElement>("[data-retry]")!.addEventListener("click", () => send(item));
    files.push(item);
    $<HTMLElement>(kind === "image" ? "[data-review-photo-list]" : "[data-review-voice-list]").append(node);
    bodyHint();
    send(item);
  }

  $<HTMLInputElement>("[data-review-photo-file]").addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    const max = session.eligibility?.media?.maxPhotos ?? 0;
    const room = max - files.filter((item) => item.kind === "image").length;
    const picked = Array.from(input.files ?? []).filter((file) => file.type.startsWith("image/"));
    if (picked.length > room) showError(say("reviews.tooManyPhotos", { count: max }));
    for (const file of picked.slice(0, Math.max(room, 0))) add("image", file);
    input.value = "";
  });

  const replaceVoice = (blob: Blob, durationMs?: number) => {
    for (const item of files.filter((other) => other.kind === "audio")) item.node.querySelector<HTMLButtonElement>("[data-remove]")!.click();
    add("audio", blob, durationMs);
  };
  $<HTMLInputElement>("[data-review-voice-file]").addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) replaceVoice(file);
    input.value = "";
  });

  const finishRecording = (blob: Blob, durationMs: number) => {
    recorder = null;
    stopButton.hidden = true;
    recordButton.hidden = false;
    replaceVoice(blob, durationMs);
  };
  recordButton.addEventListener("click", async () => {
    const max = session.eligibility?.media?.voiceMaxSeconds;
    if (!max) return;
    recorder = createVoiceRecorder({
      maxSeconds: max,
      onTick: (elapsed) => (timer.textContent = clock(elapsed / 1000)),
      onLimit: (voice) => finishRecording(voice.blob, voice.durationMs),
    });
    try {
      await recorder.start();
      recordButton.hidden = true;
      stopButton.hidden = false;
      timer.textContent = "0:00";
    } catch {
      recorder = null;
      showError(say("reviews.micDenied"));
    }
  });
  stopButton.addEventListener("click", async () => {
    if (!recorder || recorder.state !== "recording") return;
    const voice = await recorder.stop();
    finishRecording(voice.blob, voice.durationMs);
  });

  write.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError();
    const opened = session.eligibility;
    if (!opened) return;
    const productId = new FormData(write).get("productId")?.toString() ?? opened.products.find((product) => !product.reviewed)?.productId;
    if (!productId) return showError(say("reviews.nothingLeft"));
    if (!rating) return showError(say("reviews.ratingRequired"));
    const body = $<HTMLTextAreaElement>("#review-body").value.trim();
    if (body.length < REVIEW_TEXT_LIMITS.bodyMin && !sentVoice()) return showError(say("reviews.tooShort", { count: REVIEW_TEXT_LIMITS.bodyMin }));
    if (files.some((item) => item.state !== "sent")) return showError(say("reviews.waitUploads"));
    const button = $<HTMLButtonElement>("[data-review-submit]");
    busy(button, true);
    const title = $<HTMLInputElement>("#review-title").value.trim();
    const submitted = await session.submit({
      productId,
      rating,
      body,
      ...(title ? { title } : {}),
      uploads: files.flatMap((item) => (item.uploadId ? [item.uploadId] : [])),
    });
    busy(button, false);
    if (submitted.status === "refused") return showError(refusal(submitted.code, "submit"));
    $<HTMLElement>("[data-review-success-text]").textContent = say(submitted.result.visibility === "published" ? "reviews.thanksPublished" : "reviews.thanksPending");
    write.hidden = true;
    success.hidden = false;
  });
});
