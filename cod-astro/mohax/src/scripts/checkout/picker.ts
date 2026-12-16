/**
 * On a touch screen the wilaya and commune open as a themed list, not the
 * system wheel. The native select stays in the form, hidden from view, and it
 * is still what the delivery script reads and changes: the list only draws it.
 */
function enhance(select: HTMLSelectElement): (() => void) | undefined {
  if (!window.matchMedia("(pointer: coarse)").matches || select.dataset.picker) return undefined;
  const field = select.closest<HTMLElement>(".field");
  if (!field) return undefined;
  const wrap: HTMLElement = field;
  select.dataset.picker = "on";

  const id = `${select.id}-picker`;
  const label = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(select.id)}"]`);
  if (label) label.htmlFor = id;

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.id = id;
  trigger.className = "select select-trigger";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const text = document.createElement("span");
  text.className = "select-trigger__text";
  trigger.append(text);

  const list = document.createElement("ul");
  list.className = "select-list";
  list.id = `${id}-list`;
  list.setAttribute("role", "listbox");
  list.hidden = true;
  trigger.setAttribute("aria-controls", list.id);

  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  select.classList.add("select--native");
  select.after(trigger);
  field.append(list);

  const choices = () => [...select.options].filter((option) => !option.hasAttribute("data-placeholder"));
  const placeholder = () => [...select.options].find((option) => option.hasAttribute("data-placeholder"));

  function sync() {
    const current = select.selectedOptions[0];
    const picked = current && !current.hasAttribute("data-placeholder") ? current : undefined;
    text.textContent = picked ? picked.textContent : (placeholder()?.textContent ?? "");
    trigger.classList.toggle("is-placeholder", !picked);
    trigger.disabled = select.disabled;
    if (select.hasAttribute("aria-invalid")) trigger.setAttribute("aria-invalid", "true");
    else trigger.removeAttribute("aria-invalid");
    for (const item of list.querySelectorAll<HTMLElement>("[role='option']")) {
      item.setAttribute("aria-selected", String(item.dataset.value === select.value));
    }
  }

  function render() {
    list.replaceChildren(
      ...choices().map((option) => {
        const item = document.createElement("li");
        item.setAttribute("role", "option");
        item.tabIndex = -1;
        item.dataset.value = option.value;
        item.textContent = option.textContent;
        return item;
      }),
    );
    sync();
  }

  const outside = (event: Event) => {
    if (!wrap.contains(event.target as Node)) close();
  };

  function open() {
    if (trigger.disabled) return;
    render();
    list.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const drift = wrap.getBoundingClientRect().top - window.innerHeight * 0.3;
    if (Math.abs(drift) > 4) window.scrollBy({ top: drift });
    document.addEventListener("pointerdown", outside, true);
    const at = list.querySelector<HTMLElement>("[aria-selected='true']") ?? (list.firstElementChild as HTMLElement | null);
    if (at) {
      list.scrollTop = Math.max(0, at.offsetTop - list.clientHeight / 2);
      at.focus({ preventScroll: true });
    }
  }

  function close(refocus = false) {
    if (list.hidden) return;
    list.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", outside, true);
    if (refocus) trigger.focus();
  }

  function choose(value: string) {
    select.value = value;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
    sync();
    close(true);
  }

  trigger.addEventListener("click", () => (list.hidden ? open() : close(true)));
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    }
  });

  list.addEventListener("click", (event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>("[role='option']");
    if (item?.dataset.value !== undefined) choose(item.dataset.value);
  });

  list.addEventListener("keydown", (event) => {
    const items = [...list.querySelectorAll<HTMLElement>("[role='option']")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      items[Math.max(0, Math.min(items.length - 1, to))]?.focus({ preventScroll: true });
    };
    switch (event.key) {
      case "ArrowDown":
        return move(at + 1);
      case "ArrowUp":
        return move(at - 1);
      case "Home":
        return move(0);
      case "End":
        return move(items.length - 1);
      case "Enter":
      case " ":
        event.preventDefault();
        if (at >= 0) choose(items[at].dataset.value ?? "");
        return;
      case "Escape":
        event.preventDefault();
        close(true);
        return;
      case "Tab":
        close();
        return;
    }
    if (event.key.length === 1 && items.length) {
      const needle = event.key.toLocaleLowerCase();
      const order = [...items.slice(at + 1), ...items.slice(0, at + 1)];
      order.find((item) => (item.textContent ?? "").trim().toLocaleLowerCase().startsWith(needle))?.focus({ preventScroll: true });
    }
  });

  new MutationObserver(() => (list.hidden ? sync() : render())).observe(select, {
    childList: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-invalid"],
  });
  select.addEventListener("change", sync);
  select.form?.addEventListener("reset", () => queueMicrotask(sync));
  sync();
  return () => close();
}

/** Themes the form's wilaya and commune selects on a touch screen; returns what it must undo. */
export function bindPickers(form: HTMLFormElement): () => void {
  const closers = Array.from(form.querySelectorAll<HTMLSelectElement>("select[data-wilaya], select[data-commune]"), enhance);
  return () => closers.forEach((close) => close?.());
}
