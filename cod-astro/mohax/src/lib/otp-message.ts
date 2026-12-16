/** The phone check's words: what the OTP box says for each state of the SDK's machine. Shared by the order form and its tests. */
import type { ContentKey } from "@/theme/content";

type Translate = (key: ContentKey, values?: Record<string, string | number>) => string;

/** What the OTP box says for a state of the SDK's machine. */
export function otpMessage(state: { status: string; attemptsRemaining: number | null; isTerminal: boolean }, t: Translate): string {
  if (state.status === "error") {
    if (state.isTerminal) return t("checkout.otpExpired");
    if (state.attemptsRemaining !== null && state.attemptsRemaining > 0) return t("checkout.otpAttempts", { count: state.attemptsRemaining });
    return t("checkout.otpError");
  }
  const messages: Record<string, string> = {
    sending: t("common.loading"),
    code_sent: t("checkout.otpHint"),
    verifying: t("common.loading"),
    verified: t("checkout.otpVerified"),
    bypassed: t("checkout.otpUnavailable"),
  };
  return messages[state.status] ?? "";
}
