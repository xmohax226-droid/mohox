import { bindEach } from "@wocart/theme/lifecycle";
import { motionMs } from "@/lib/motion";
import { PRODUCT_CHANGE_EVENT } from "./events";

bindEach<HTMLElement>("[data-customizer]", initCustomizer);

function initCustomizer(root: HTMLElement) {
  const q = <T extends Element>(selector: string) => root.querySelector<T>(selector);
  const frameImage = q<HTMLImageElement>("#frame-image");
  const emptyHint = q<HTMLElement>("#frame-empty-hint");
  const photoUploadInput = q<HTMLInputElement>("#photo-upload-input");
  const removePhotoBtn = q<HTMLButtonElement>("#remove-photo-btn");
  const presetBtns = root.querySelectorAll<HTMLButtonElement>(".preset-img-btn");
  const saveDesignBtn = q<HTMLButtonElement>("#save-design-btn");
  const saveDesignLabel = q<HTMLElement>("#save-design-label");
  const designLockedPill = q<HTMLElement>("#design-locked-pill");
  const orderFormCard = q<HTMLElement>("#order-form-card");
  const sizeSelect = q<HTMLSelectElement>("#frame-size-select");
  const liveSizeBadge = q<HTMLElement>("#live-size-badge");
  const orderForm = q<HTMLFormElement>("form[data-order-form]");
  const uploadStatus = q<HTMLElement>("#design-upload-status");

  let imageName = "";
  let pendingFile: File | null = null;
  let uploadedKey: string | null = null;
  let uploadPromise: Promise<boolean> | null = null;

  function designSummary(): string {
    const sizeOption = sizeSelect?.selectedOptions[0];
    const parts = [
      `Frame: black`,
      `Size: ${sizeOption?.dataset.sizeLabel ?? ""}`,
      `Photo: ${imageName || "none"}`,
      ...(uploadedKey ? [`DesignImage: ${uploadedKey}`] : []),
    ];
    return parts.join(" | ").slice(0, 500);
  }

  function syncNotes() {
    if (!orderForm) return;
    let notes = orderForm.querySelector<HTMLTextAreaElement | HTMLInputElement>('[name="notes"]');
    if (!notes) {
      notes = document.createElement("input");
      notes.type = "hidden";
      notes.name = "notes";
      orderForm.appendChild(notes);
    }
    notes.value = "";
  }

  function syncSize(dispatch: boolean) {
    const option = sizeSelect?.selectedOptions[0];
    if (!option) return;
    if (liveSizeBadge) liveSizeBadge.textContent = option.dataset.sizeLabel ?? option.textContent ?? "";
    root.querySelectorAll<HTMLInputElement>("[data-size-mirror]").forEach((input) => {
      if (input.name === "variantId") input.value = option.value;
      else if (input.name === "variantLabel") input.value = option.dataset.sizeLabel ?? "";
      else if (input.name === "pricePerUnit") input.value = option.dataset.price ?? "";
    });
    if (dispatch) root.dispatchEvent(new Event(PRODUCT_CHANGE_EVENT));
    syncNotes();
  }

  photoUploadInput?.addEventListener("change", (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file || !frameImage) return;
    pendingFile = file;
    uploadedKey = null;
    uploadPromise = null;
    if (uploadStatus) uploadStatus.hidden = true;
    const reader = new FileReader();
    reader.onload = (ev) => {
      frameImage.src = String(ev.target?.result ?? "");
      frameImage.hidden = false;
      if (emptyHint) emptyHint.hidden = true;
      imageName = "uploaded photo";
      syncNotes();
    };
    reader.readAsDataURL(file);
    void uploadPendingPhoto();
  });

  removePhotoBtn?.addEventListener("click", () => {
    if (frameImage) frameImage.hidden = true;
    if (emptyHint) emptyHint.hidden = false;
    if (photoUploadInput) photoUploadInput.value = "";
    presetBtns.forEach((b) => b.classList.remove("is-selected"));
    pendingFile = null;
    uploadedKey = null;
    uploadPromise = null;
    if (uploadStatus) uploadStatus.hidden = true;
    imageName = "";
    syncNotes();
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!frameImage) return;
      frameImage.src = btn.dataset.presetSrc ?? "";
      frameImage.hidden = false;
      if (emptyHint) emptyHint.hidden = true;
      imageName = btn.dataset.presetName ?? "";
      pendingFile = null;
      uploadedKey = null;
      uploadPromise = null;
      if (uploadStatus) uploadStatus.hidden = true;
      presetBtns.forEach((b) => b.classList.toggle("is-selected", b === btn));
      syncNotes();
    });
  });

  sizeSelect?.addEventListener("change", () => syncSize(true));

  async function prepareUpload(file: File): Promise<Blob | File> {
    try {
      const bitmap = await createImageBitmap(file);
      const maxEdge = 3000;
      if (file.size <= 3_500_000 && Math.max(bitmap.width, bitmap.height) <= maxEdge) return file;
      const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
      for (const quality of [0.75, 0.65, 0.55, 0.45]) {
        if (!blob || blob.size <= 3_500_000) break;
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      }
      return blob ?? file;
    } catch {
      return file;
    }
  }

  function uploadPendingPhoto(): Promise<boolean> {
    if (uploadedKey) return Promise.resolve(true);
    if (!pendingFile) return Promise.resolve(true);
    if (uploadPromise) return uploadPromise;
    const fileAtStart = pendingFile;
    uploadPromise = (async () => {
      try {
        const uploadBlob = await prepareUpload(fileAtStart);
        const form = new FormData();
        form.set("photo", uploadBlob, uploadBlob instanceof File ? uploadBlob.name : "customer-photo.jpg");
        const res = await fetch("/_actions/uploadDesignImage", { method: "POST", body: form, headers: { Accept: "application/json" } });
        const raw = (await res.json().catch(() => null)) as unknown;
        let result: { ok?: boolean; key?: string } | null = null;
        if (Array.isArray(raw) && raw[0] && typeof raw[0] === "object") {
          const resolved: Record<string, unknown> = {};
          for (const [field, ref] of Object.entries(raw[0] as Record<string, unknown>)) {
            resolved[field] = typeof ref === "number" ? raw[ref] : ref;
          }
          result = resolved as { ok?: boolean; key?: string };
        } else if (raw && typeof raw === "object") {
          result = (raw as { data?: { ok?: boolean; key?: string } }).data ?? (raw as { ok?: boolean; key?: string });
        }
        if (pendingFile !== fileAtStart) return false;
        if (!res.ok || !result?.ok || !result.key) {
          if (uploadStatus && saveDesignBtn) {
            uploadStatus.textContent = saveDesignBtn.dataset.uploadFailedLabel ?? "";
            uploadStatus.hidden = false;
          }
          return false;
        }
        uploadedKey = result.key;
        if (uploadStatus) uploadStatus.hidden = true;
        syncNotes();
        return true;
      } catch {
        if (pendingFile === fileAtStart && uploadStatus && saveDesignBtn) {
          uploadStatus.textContent = saveDesignBtn.dataset.uploadFailedLabel ?? "";
          uploadStatus.hidden = false;
        }
        return false;
      } finally {
        uploadPromise = null;
      }
    })();
    return uploadPromise;
  }

  const orderFormElement = orderForm;
  if (orderFormElement) {
    const syncDesignNotesForSubmit = () => {
      if (!uploadedKey) return;
      const notes = orderFormElement.querySelector<HTMLTextAreaElement | HTMLInputElement>('[name="notes"]');
      if (!notes || notes.value.includes("DesignImage:")) return;
      const typed = notes.value.trim();
      notes.value = (typed ? `${typed} | ${designSummary()}` : designSummary()).slice(0, 500);
    };
    root.addEventListener(
      "submit",
      (event) => {
        if (!pendingFile || uploadedKey) {
          syncDesignNotesForSubmit();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        void uploadPendingPhoto().then((uploaded) => {
          if (uploaded) {
            syncDesignNotesForSubmit();
            orderFormElement.requestSubmit();
          }
        });
      },
      { capture: true },
    );
  }

  saveDesignBtn?.addEventListener("click", async () => {
    if (!(await uploadPendingPhoto())) return;
    if (designLockedPill) designLockedPill.hidden = false;
    if (saveDesignLabel && saveDesignBtn.dataset.savedLabel) saveDesignLabel.textContent = saveDesignBtn.dataset.savedLabel;
    orderFormCard?.classList.add("is-ready");
    syncNotes();
    orderFormCard?.scrollIntoView({ behavior: "smooth", block: "center" });
    const nameInput = root.querySelector<HTMLInputElement>("[name='customerName']");
    window.setTimeout(() => nameInput?.focus(), motionMs("--motion-frame-focus-delay"));
  });

  syncNotes();
}
