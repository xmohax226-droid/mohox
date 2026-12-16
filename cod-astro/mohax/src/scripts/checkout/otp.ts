/**
 * The phone check, when the store asks for one: the SDK's OTP machine sends
 * a code by WhatsApp through the theme's routes, the shopper types it, and a
 * verified (or, when the service is down, bypassed) phone places the order.
 */
import { STOREFRONT_API_PATHS, STOREFRONT_OPERATIONS, createOtpMachine, createOtpTransport, mapOtpResponse, normalizeAlgerianPhone, otpTransportFailure, type OtpSendResult, type OtpVerifyResult } from "@wocart/storefront";
import { otpMessage } from "@/lib/otp-message";
import { tr, type CheckoutForm } from "./form";

export interface Otp {
  /** The proof the order carries, "" until the phone is checked. */
  token(): string;
  /** Sends a code to the form's phone and opens the box. */
  start(): Promise<void>;
  /** The phone changed: a check for the old number no longer counts. */
  phoneChanged(phone: string): void;
}

export function bindOtp({ field }: CheckoutForm, onPassed: () => void): Otp {
  const phoneInput = field<HTMLInputElement>("[name=phone]");
  const tokenInput = field<HTMLInputElement>("[data-otp-token]");
  const step = field<HTMLElement>("[data-otp-step]");
  const status = field<HTMLElement>("[data-otp-status]");
  const codeWrap = field<HTMLElement>("[data-otp-code-wrap]");
  const code = field<HTMLInputElement>("[data-otp-code]");
  const resend = field<HTMLButtonElement>("[data-otp-resend]");
  const change = field<HTMLButtonElement>("[data-otp-change]");
  let machine: ReturnType<typeof createOtpMachine> | null = null;
  let token = "";

  async function post<T>(path: string, body: unknown, operation: string) {
    try {
      const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await mapOtpResponse<T>(response, { operation, fallbackError: tr("checkout.errorBody") });
    } catch (error) {
      return otpTransportFailure<T>(error, operation, tr("checkout.errorBody"));
    }
  }

  function ensure() {
    if (machine) return machine;
    machine = createOtpMachine({
      transport: createOtpTransport({
        send: (phone) => post<OtpSendResult>(STOREFRONT_API_PATHS.otpSend, { phone }, STOREFRONT_OPERATIONS.ordersOtpSend),
        verify: (phone, requestId, otp) => post<OtpVerifyResult>(STOREFRONT_API_PATHS.otpVerify, { phone, requestId, code: otp }, STOREFRONT_OPERATIONS.ordersOtpVerify),
      }),
      initialPhone: phoneInput?.value ?? "",
    });
    machine.subscribe((state) => {
      if (status) {
        status.textContent = otpMessage(state, tr);
        status.dataset.state = state.status === "verified" ? "verified" : state.status === "bypassed" ? "unavailable" : state.status === "error" ? "error" : "";
      }
      if (resend) {
        resend.disabled = state.status === "sending" || state.status === "verifying" || state.cooldownRemaining > 0 || state.status === "verified";
        resend.textContent = state.cooldownRemaining > 0 ? `${tr("checkout.otpResend")} (${state.cooldownRemaining})` : tr("checkout.otpResend");
      }
      if (codeWrap) codeWrap.hidden = !state.requestId;
      const proof = state.otpToken ?? state.bypassToken ?? "";
      if (proof) token = proof;
      if (state.status === "verified" || state.status === "bypassed") {
        if (step) step.hidden = true;
        onPassed();
      }
    });
    return machine;
  }

  function reset() {
    token = "";
    if (tokenInput) tokenInput.value = "";
    if (step) step.hidden = true;
    if (code) code.value = "";
  }

  code?.addEventListener("input", async () => {
    code.value = code.value.replace(/\D/g, "").slice(0, 6);
    if (code.value.length === 6) await machine?.verify(code.value);
  });
  resend?.addEventListener("click", async () => {
    await machine?.send();
  });
  change?.addEventListener("click", () => {
    reset();
    phoneInput?.focus();
  });

  return {
    token: () => token,
    async start() {
      const phone = normalizeAlgerianPhone(phoneInput?.value ?? "");
      if (!phone) return;
      const otp = ensure();
      if (step) step.hidden = false;
      if (codeWrap) codeWrap.hidden = true;
      otp.setPhone(phone);
      await otp.send();
      step?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
    phoneChanged(phone) {
      if (!token && (!step || step.hidden)) return;
      reset();
      machine?.setPhone(phone);
    },
  };
}
