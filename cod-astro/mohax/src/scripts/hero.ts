import { bindEach } from "@wocart/theme/lifecycle";
import { motionMs } from "@/lib/motion";

bindEach<HTMLElement>("[data-hero]", (hero) => {
  const slides = Array.from(hero.querySelectorAll<HTMLElement>("[data-hero-slide]"));
  const dots = Array.from(hero.querySelectorAll<HTMLButtonElement>("[data-hero-dot]"));
  if (slides.length < 2) return;
  let index = 0;
  let timer = 0;
  const show = (next: number) => {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.dataset.active = active ? "true" : "false";
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      slide.querySelectorAll<HTMLElement>("a").forEach((link) => (active ? link.removeAttribute("tabindex") : link.setAttribute("tabindex", "-1")));
    });
    dots.forEach((dot, i) => dot.setAttribute("aria-current", i === index ? "true" : "false"));
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
  };
  const start = () => {
    stop();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer = window.setInterval(() => show(index + 1), motionMs("--motion-hero-interval"));
  };
  hero.querySelector("[data-hero-prev]")?.addEventListener("click", () => {
    show(index - 1);
    start();
  });
  hero.querySelector("[data-hero-next]")?.addEventListener("click", () => {
    show(index + 1);
    start();
  });
  dots.forEach((dot) =>
    dot.addEventListener("click", () => {
      show(Number(dot.dataset.heroDot) || 0);
      start();
    }),
  );
  hero.addEventListener("mouseenter", stop);
  hero.addEventListener("mouseleave", start);
  hero.addEventListener("focusin", stop);
  hero.addEventListener("focusout", start);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  start();
});
