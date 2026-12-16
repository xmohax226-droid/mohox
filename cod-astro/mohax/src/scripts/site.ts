/**
 * The shell's behaviour: the sticky header, the phone menu, search, the
 * desktop menus, the announcement ticker and back to top. No commerce lives here.
 */
import { bindEach } from "@wocart/theme/lifecycle";
import { motionMs } from "@/lib/motion";

bindEach<HTMLElement>("[data-mobile-menu]", (menu) => {
  const openButtons = document.querySelectorAll<HTMLButtonElement>("[data-menu-open]");
  let lastFocus: HTMLElement | null = null;
  const open = () => {
    lastFocus = document.activeElement as HTMLElement | null;
    menu.dataset.open = "true";
    menu.setAttribute("aria-hidden", "false");
    menu.inert = false;
    document.body.classList.add("has-drawer-open");
    openButtons.forEach((button) => button.setAttribute("aria-expanded", "true"));
    menu.querySelector<HTMLElement>("[data-menu-close]")?.focus();
  };
  const close = () => {
    if (menu.dataset.open !== "true") return;
    menu.dataset.open = "false";
    menu.setAttribute("aria-hidden", "true");
    menu.inert = true;
    document.body.classList.remove("has-drawer-open");
    openButtons.forEach((button) => button.setAttribute("aria-expanded", "false"));
    lastFocus?.focus();
  };
  menu.inert = true;
  openButtons.forEach((button) => button.addEventListener("click", open));
  menu.querySelectorAll<HTMLElement>("[data-menu-close], a[href]").forEach((element) => element.addEventListener("click", close));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
});

bindEach<HTMLDialogElement>("[data-search-dialog]", (dialog) => {
  const close = () => {
    if (dialog.open) dialog.close();
  };
  document.querySelectorAll<HTMLElement>("[data-search-open]").forEach((button) =>
    button.addEventListener("click", () => {
      dialog.showModal();
      document.body.classList.add("has-dialog-open");
      dialog.querySelector<HTMLInputElement>("input[type=search]")?.focus();
    }),
  );
  dialog.querySelectorAll<HTMLElement>("[data-search-close]").forEach((button) => button.addEventListener("click", close));
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("close", () => document.body.classList.remove("has-dialog-open"));
});

bindEach<HTMLElement>("[data-site-nav]", (nav) => {
  const items = Array.from(nav.querySelectorAll<HTMLDetailsElement>("[data-nav-item]"));
  const hover = window.matchMedia("(hover: hover)");
  const closeAll = (except?: HTMLDetailsElement) => items.forEach((item) => item !== except && (item.open = false));
  items.forEach((item) => {
    let timer = 0;
    item.addEventListener("mouseenter", () => {
      if (!hover.matches) return;
      window.clearTimeout(timer);
      closeAll(item);
      item.open = true;
    });
    item.addEventListener("mouseleave", () => {
      if (hover.matches) timer = window.setTimeout(() => (item.open = false), motionMs("--motion-menu-close-delay"));
    });
  });
  document.addEventListener("click", (event) => {
    if (!items.some((item) => item.contains(event.target as Node))) closeAll();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAll();
  });
});

bindEach<HTMLElement>("[data-ticker]", (root) => {
  const items = Array.from(root.querySelectorAll<HTMLElement>("[data-ticker-item]"));
  if (items.length < 2) return;
  let index = 0;
  let timer = 0;
  const show = (next: number) => {
    index = (next + items.length) % items.length;
    items.forEach((item, i) => {
      item.hidden = i !== index;
      item.dataset.active = i === index ? "true" : "false";
    });
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
  };
  const start = () => {
    stop();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) timer = window.setInterval(() => show(index + 1), motionMs("--motion-ticker-interval"));
  };
  root.querySelector("[data-ticker-prev]")?.addEventListener("click", () => {
    show(index - 1);
    start();
  });
  root.querySelector("[data-ticker-next]")?.addEventListener("click", () => {
    show(index + 1);
    start();
  });
  root.addEventListener("mouseenter", stop);
  root.addEventListener("mouseleave", start);
  root.addEventListener("focusin", stop);
  root.addEventListener("focusout", start);
  start();
});

bindEach<HTMLElement>("[data-back-to-top]", (button) => {
  const update = () => (button.dataset.visible = window.scrollY > 600 ? "true" : "false");
  update();
  window.addEventListener("scroll", update, { passive: true });
  button.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
});

bindEach<HTMLDetailsElement>("[data-locale-menu]", (menu) => {
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target as Node)) menu.open = false;
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
});

if (motionMs("--motion-reveal") > 0 && "IntersectionObserver" in window) {
  document.documentElement.classList.add("has-reveal");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px" },
  );
  bindEach<HTMLElement>("[data-reveal]", (section) => observer.observe(section));
}
