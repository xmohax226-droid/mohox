/** An offer countdown keeps running in the browser, by the SDK's rule, and goes at its end. */
import { countdownEnd, timeLeft } from "@wocart/storefront";
import { bindEach } from "@wocart/theme/lifecycle";

const pad = (value: number) => String(value).padStart(2, "0");

bindEach<HTMLElement>("[data-countdown]", (element) => {
  const end = countdownEnd(element.dataset.countdown);
  const section = element.closest<HTMLElement>(".countdown") ?? element;
  if (end === null) {
    section.remove();
    return;
  }
  const tick = () => {
    if (Date.now() >= end) {
      section.remove();
      window.clearInterval(timer);
      return;
    }
    const left = timeLeft(end);
    for (const part of ["days", "hours", "minutes", "seconds"] as const) {
      const slot = element.querySelector<HTMLElement>(`[data-part="${part}"]`);
      if (slot) slot.textContent = pad(left[part]);
    }
  };
  const timer = window.setInterval(tick, 1000);
  tick();
  return () => window.clearInterval(timer);
});
