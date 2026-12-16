/**
 * What the capture and the comparison measure on a page, the same way on the
 * source site and on the theme. Every function passed to page.evaluate is
 * self-contained: it runs in the browser.
 */

export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

/** Opens a page and waits until it is quiet, without failing on sites that never stop polling. */
export async function open(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
}

/** Scrolls through the page so lazy photos load and scroll-triggered reveals play, then waits for photos and fonts. */
export async function scrollThrough(page) {
  await page.evaluate(async () => {
    const pause = (ms) => new Promise((done) => setTimeout(done, ms));
    document.documentElement.style.setProperty("scroll-behavior", "auto", "important");
    document.body.style.setProperty("scroll-behavior", "auto", "important");
    document.querySelectorAll("img[loading=lazy]").forEach((img) => (img.loading = "eager"));
    let y = 0;
    for (let guard = 0; guard < 200 && y < document.documentElement.scrollHeight; guard += 1) {
      window.scrollTo(0, y);
      await pause(120);
      y += Math.max(300, Math.floor(window.innerHeight * 0.6));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await pause(400);
    window.scrollTo({ top: 0, behavior: "instant" });
    const shown = () => [...document.images].filter((img) => img.getAttribute("src") && img.getBoundingClientRect().width > 0 && getComputedStyle(img).visibility !== "hidden");
    const until = Date.now() + 8000;
    while (Date.now() < until && shown().some((img) => !(img.complete && img.naturalWidth > 0))) {
      await pause(200);
    }
    await Promise.race([Promise.all(shown().map((img) => (img.decode ? img.decode().catch(() => {}) : null))), pause(3000)]);
    await document.fonts.ready;
  });
  await page.waitForTimeout(600);
}

/** Stops every animation and transition at its end, so a screenshot shows the settled page. */
export async function freezeMotion(page) {
  await page.addStyleTag({
    content: "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}",
  });
  await page.waitForTimeout(200);
}

/**
 * The page's sections, top to bottom: the large blocks a visitor reads as
 * bands. It descends from <body> through single wrappers, then keeps every
 * child at least 48 px tall and 60% of the page's width.
 */
export function sectionsInBrowser() {
  const viewportWidth = document.documentElement.clientWidth;
  const visible = (node) => {
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
    const box = node.getBoundingClientRect();
    return box.height >= 48 && box.width >= viewportWidth * 0.6;
  };
  const SKIP = ["SCRIPT", "STYLE", "LINK", "NOSCRIPT", "TEMPLATE"];
  const big = (node) =>
    [...node.children].flatMap((child) => {
      if (SKIP.includes(child.tagName)) return [];
      if (getComputedStyle(child).display === "contents") return big(child);
      return visible(child) ? [child] : [];
    });
  const SEMANTIC = ["SECTION", "HEADER", "FOOTER", "ARTICLE", "ASIDE", "FORM", "NAV"];
  const whole = (node) => SEMANTIC.includes(node.tagName) || /^shopify-section/.test(node.id || "");
  const tall = (node) => !whole(node) && node.getBoundingClientRect().height > Math.max(window.innerHeight * 2, 1800);
  const split = (node, depth) => {
    if (depth > 0 && whole(node)) return [node];
    const children = big(node);
    if (depth > 14 || children.length === 0) return [node];
    if (children.length === 1) return tall(children[0]) || depth === 0 ? split(children[0], depth + 1) : [children[0]];
    const isMain = node.tagName === "MAIN" || node.getAttribute("role") === "main";
    if (depth === 0 || isMain || tall(node)) return children.flatMap((child) => (tall(child) || child.tagName === "MAIN" ? split(child, depth + 1) : [child]));
    return [node];
  };
  const blocks = split(document.body, 0);
  const colorOf = (node) => {
    for (let at = node; at; at = at.parentElement) {
      const bg = getComputedStyle(at).backgroundColor;
      if (bg && bg !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(bg)) return bg;
    }
    return "rgb(255, 255, 255)";
  };
  const GRID = 24;
  const maskOf = (node, box) => {
    const cells = new Array(GRID * GRID).fill(0);
    const paint = (rect, value) => {
      const x0 = Math.max(0, Math.floor(((rect.left - box.left) / box.width) * GRID));
      const x1 = Math.min(GRID - 1, Math.floor(((rect.right - box.left - 1) / box.width) * GRID));
      const y0 = Math.max(0, Math.floor(((rect.top - box.top) / box.height) * GRID));
      const y1 = Math.min(GRID - 1, Math.floor(((rect.bottom - box.top - 1) / box.height) * GRID));
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) if (value > cells[y * GRID + x]) cells[y * GRID + x] = value;
    };
    for (const el of node.querySelectorAll("*")) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8 || rect.bottom <= box.top || rect.top >= box.bottom) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const media = ["IMG", "PICTURE", "VIDEO", "CANVAS"].includes(el.tagName) || (style.backgroundImage !== "none" && rect.width > 40 && rect.height > 40) || (el.tagName === "svg" && rect.width > 120);
      if (media) paint(rect, 2);
      else if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(el.tagName) && style.opacity !== "0") paint(rect, 1);
      else if ([...el.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())) {
        const range = document.createRange();
        range.selectNodeContents(el);
        for (const line of range.getClientRects()) if (line.width > 2 && line.height > 2) paint(line, 1);
      }
    }
    return cells.join("");
  };
  return blocks.map((node, index) => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    const seen = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && getComputedStyle(el).visibility !== "hidden";
    };
    const heading = [...node.querySelectorAll("h1, h2, h3, h4")].find(seen)?.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? "";
    const media = [...node.querySelectorAll("img, picture, video")].filter(seen).length;
    const role = node.tagName === "HEADER" || (index === 0 && node.querySelector("nav") && box.height < 260) ? "header" : node.tagName === "FOOTER" ? "footer" : null;
    const label = role || heading || node.getAttribute("aria-label") || `block ${index + 1}${media ? `, ${media} photo${media > 1 ? "s" : ""}` : ", text"}`;
    return {
      index,
      tag: node.tagName.toLowerCase(),
      id: node.id || null,
      label,
      top: Math.round(box.top + window.scrollY),
      height: Math.round(box.height),
      background: colorOf(node),
      backgroundImage: style.backgroundImage !== "none",
      padding: `${style.paddingTop} ${style.paddingBottom}`,
      images: media,
      headings: [...node.querySelectorAll("h1, h2, h3")].slice(0, 4).map((h) => h.textContent.replace(/\s+/g, " ").trim().slice(0, 80)),
      links: node.querySelectorAll("a[href]").length,
      buttons: node.querySelectorAll("button, a[class*=button], a[class*=btn], [role=button]").length,
      mask: maskOf(node, box),
      photos: [...node.querySelectorAll("img")]
        .filter((img) => seen(img) && img.currentSrc && !/\.svg(\?|$)/i.test(img.currentSrc))
        .map((img) => ({ src: img.currentSrc, shown: [Math.round(img.getBoundingClientRect().width), Math.round(img.getBoundingClientRect().height)] }))
        .filter((p) => p.shown[0] >= 80 && p.shown[1] >= 80)
        .sort((a, b) => b.shown[0] * b.shown[1] - a.shown[0] * a.shown[1])
        .slice(0, 6),
    };
  });
}

/** Type, colours, fonts, custom properties and photos: values to measure, never code to copy. */
export function styleInBrowser() {
  const toHex = (value) => {
    const m = value && value.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return null;
    return `#${[m[1], m[2], m[3]].map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("")}`;
  };
  const visible = (node) => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };
  const typeOf = (node) => {
    const s = getComputedStyle(node);
    return {
      family: s.fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      size: s.fontSize,
      weight: s.fontWeight,
      lineHeight: s.lineHeight,
      letterSpacing: s.letterSpacing,
      transform: s.textTransform,
      color: toHex(s.color),
    };
  };
  const type = {};
  for (const [name, selector] of Object.entries({
    h1: "h1",
    h2: "h2",
    h3: "h3",
    body: "p",
    link: "nav a, header a",
    button: "button, a[class*=button], a[class*=btn], [role=button]",
    small: "small, [class*=caption], [class*=eyebrow], [class*=subheading]",
    price: "[class*=price]",
  })) {
    const seen = new Map();
    for (const node of document.querySelectorAll(selector)) {
      if (!visible(node) || !node.textContent.trim()) continue;
      const t = typeOf(node);
      const key = JSON.stringify(t);
      seen.set(key, { ...t, count: (seen.get(key)?.count ?? 0) + 1, sample: seen.get(key)?.sample ?? node.textContent.replace(/\s+/g, " ").trim().slice(0, 40) });
      if (seen.size >= 6) break;
    }
    type[name] = [...seen.values()].sort((a, b) => b.count - a.count).slice(0, 3);
  }
  const buttons = [...document.querySelectorAll("button, a[class*=button], a[class*=btn], [role=button]")].filter(visible).slice(0, 40);
  const buttonShapes = new Map();
  for (const node of buttons) {
    const s = getComputedStyle(node);
    const shape = {
      background: toHex(s.backgroundColor),
      color: toHex(s.color),
      radius: s.borderRadius,
      border: s.borderWidth !== "0px" ? `${s.borderWidth} ${s.borderStyle} ${toHex(s.borderColor)}` : "none",
      height: `${Math.round(node.getBoundingClientRect().height)}px`,
      padding: `${s.paddingTop} ${s.paddingRight}`,
      font: `${s.fontWeight} ${s.fontSize}`,
      transform: s.textTransform,
      letterSpacing: s.letterSpacing,
    };
    const key = JSON.stringify(shape);
    buttonShapes.set(key, { ...shape, count: (buttonShapes.get(key)?.count ?? 0) + 1 });
  }
  const colors = new Map();
  const count = (hex, role) => {
    if (!hex) return;
    const entry = colors.get(hex) ?? { hex, text: 0, background: 0, border: 0 };
    entry[role] += 1;
    colors.set(hex, entry);
  };
  for (const node of [...document.querySelectorAll("body *")].slice(0, 4000)) {
    if (!visible(node)) continue;
    const s = getComputedStyle(node);
    if (node.childNodes.length && [...node.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) count(toHex(s.color), "text");
    count(toHex(s.backgroundColor), "background");
    if (s.borderTopWidth !== "0px" && s.borderTopStyle !== "none") count(toHex(s.borderTopColor), "border");
  }
  const fonts = [...document.fonts]
    .filter((face) => face.status === "loaded")
    .map((face) => `${face.family.replace(/["']/g, "")} ${face.weight} ${face.style}`);
  const vars = {};
  for (const sheet of [...document.styleSheets]) {
    let rules = [];
    try {
      rules = [...sheet.cssRules];
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (rule.selectorText === ":root" || rule.selectorText === "html" || rule.selectorText === "body") {
        for (const name of rule.style) if (name.startsWith("--") && Object.keys(vars).length < 120) vars[name] = rule.style.getPropertyValue(name).trim();
      }
    }
  }
  const radii = new Map();
  for (const node of [...document.querySelectorAll("img, [class*=card], button, input, a[class*=button]")].filter(visible).slice(0, 300)) {
    const r = getComputedStyle(node).borderRadius;
    if (r && r !== "0px") radii.set(r, (radii.get(r) ?? 0) + 1);
  }
  const content = [...document.querySelectorAll("main *, body > div *")]
    .filter((node) => visible(node) && getComputedStyle(node).maxWidth !== "none")
    .map((node) => getComputedStyle(node).maxWidth);
  const widths = new Map();
  for (const w of content) widths.set(w, (widths.get(w) ?? 0) + 1);
  const images = [...document.images]
    .filter((img) => img.currentSrc && img.naturalWidth >= 200)
    .map((img) => ({ src: img.currentSrc, alt: img.alt || "", width: img.naturalWidth, height: img.naturalHeight, shown: `${Math.round(img.getBoundingClientRect().width)}x${Math.round(img.getBoundingClientRect().height)}` }));
  return {
    title: document.title,
    lang: document.documentElement.lang || null,
    dir: document.documentElement.dir || getComputedStyle(document.documentElement).direction,
    type,
    buttons: [...buttonShapes.values()].sort((a, b) => b.count - a.count).slice(0, 4),
    colors: [...colors.values()].sort((a, b) => b.text + b.background + b.border - (a.text + a.background + a.border)).slice(0, 18),
    fonts: [...new Set(fonts)].slice(0, 16),
    cssVariables: vars,
    radii: [...radii.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([value, uses]) => ({ value, uses })),
    maxWidths: [...widths.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([value, uses]) => ({ value, uses })),
    images: images.slice(0, 60),
  };
}

/** The motion a page declares: keyframes, running animations and the transitions its links, buttons and cards use. */
export function motionInBrowser() {
  const keyframes = [];
  for (const sheet of [...document.styleSheets]) {
    let rules = [];
    try {
      rules = [...sheet.cssRules];
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (rule.type === CSSRule.KEYFRAMES_RULE && keyframes.length < 40) {
        keyframes.push({
          name: rule.name,
          steps: [...rule.cssRules].map((step) => `${step.keyText} { ${[...step.style].map((p) => `${p}: ${step.style.getPropertyValue(p)}`).join("; ")} }`).slice(0, 6),
        });
      }
    }
  }
  const describe = (node) => `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${node.classList.length ? `.${[...node.classList].slice(0, 2).join(".")}` : ""}`;
  const animations = [];
  const transitions = new Map();
  for (const node of [...document.querySelectorAll("body *")].slice(0, 5000)) {
    const s = getComputedStyle(node);
    if (s.animationName && s.animationName !== "none" && animations.length < 40) {
      animations.push({ element: describe(node), name: s.animationName, duration: s.animationDuration, easing: s.animationTimingFunction, delay: s.animationDelay, iterations: s.animationIterationCount });
    }
    if (s.transitionDuration && s.transitionDuration.split(",").some((d) => parseFloat(d) > 0)) {
      const key = `${s.transitionProperty} | ${s.transitionDuration} | ${s.transitionTimingFunction}`;
      transitions.set(key, { property: s.transitionProperty, duration: s.transitionDuration, easing: s.transitionTimingFunction, uses: (transitions.get(key)?.uses ?? 0) + 1, example: transitions.get(key)?.example ?? describe(node) });
    }
  }
  return {
    keyframes,
    animations,
    transitions: [...transitions.values()].sort((a, b) => b.uses - a.uses).slice(0, 15),
  };
}

/** The state of everything below the first screen, to tell which blocks reveal as the visitor scrolls. */
export function revealStateInBrowser() {
  const out = [];
  const fold = window.innerHeight;
  const describe = (node) => `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${node.classList.length ? `.${[...node.classList].slice(0, 2).join(".")}` : ""}`;
  const nodes = [...document.querySelectorAll("body *")].slice(0, 6000);
  nodes.forEach((node, i) => {
    const box = node.getBoundingClientRect();
    if (box.top + window.scrollY < fold || box.height < 40 || box.width < 80) return;
    const s = getComputedStyle(node);
    out.push({ i, element: describe(node), opacity: s.opacity, transform: s.transform, filter: s.filter, clipPath: s.clipPath });
  });
  return out;
}

/** Diffs two reveal states: the blocks whose opacity, transform, filter or clip changed after scrolling. */
export function revealsBetween(before, after) {
  const later = new Map(after.map((entry) => [entry.i, entry]));
  const reveals = [];
  for (const entry of before) {
    const next = later.get(entry.i);
    if (!next) continue;
    const changes = ["opacity", "transform", "filter", "clipPath"].filter((key) => entry[key] !== next[key]);
    if (changes.length) reveals.push({ element: entry.element, from: Object.fromEntries(changes.map((k) => [k, entry[k]])), to: Object.fromEntries(changes.map((k) => [k, next[k]])) });
  }
  const seen = new Set();
  return reveals.filter((r) => {
    const key = JSON.stringify([r.from, r.to]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 20);
}
