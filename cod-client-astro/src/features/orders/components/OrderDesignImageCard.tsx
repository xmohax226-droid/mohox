import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { useT } from "@/i18n/react";

/**
 * The customer's own photo for a custom frame order, resolved by the server
 * from the order notes. The merchant downloads the exact file the customer
 * put in the frame, or prints it — one per order, before production.
 */
export function OrderDesignImageCard({ designImage, orderNumber }: { designImage?: { key: string; url: string } | null; orderNumber: string }) {
  const t = useT("orders");
  const [busy, setBusy] = useState(false);
  if (!designImage) return null;
  const image = designImage;

  const extension = image.key.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";

  async function download() {
    setBusy(true);
    try {
      const res = await fetch(image.url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `design-${orderNumber}.${extension}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      window.open(image.url, "_blank", "noopener");
    } finally {
      setBusy(false);
    }
  }

  async function print() {
    setBusy(true);
    try {
      const res = await fetch(image.url);
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
      iframe.srcdoc = `<!doctype html><html><head><style>@page{margin:0}html,body{margin:0;padding:0}img{display:block;width:100vw;height:100vh;object-fit:contain}</style></head><body><img src="${url}" alt="" onload="window.print()" /></body></html>`;
      iframe.onload = () => {
        window.setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        }, 100);
      };
      document.body.appendChild(iframe);
      window.setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(url);
      }, 60000);
    } catch {
      window.open(image.url, "_blank", "noopener");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={t("detail.design_image")}>
      <img src={image.url} alt="" className="w-full max-h-96 object-contain rounded-lg border border-border bg-muted" />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={() => void download()} disabled={busy}>
          <Download size={14} aria-hidden="true" />
          {t("detail.design_download")}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => void print()} disabled={busy}>
          <Printer size={14} aria-hidden="true" />
          {t("detail.design_print")}
        </Button>
      </div>
    </Card>
  );
}
