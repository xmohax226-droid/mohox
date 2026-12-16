/**
 * A listing's sort control: a choice reloads the listing in that order, from
 * its first page, with no empty field in its address.
 */
import { bindEach } from "@wocart/theme/lifecycle";

bindEach<HTMLFormElement>("[data-listing-sort]", (form) => {
  form.addEventListener("change", () => {
    const url = new URL(form.action);
    for (const [name, value] of new FormData(form)) if (typeof value === "string" && value !== "") url.searchParams.set(name, value);
    window.location.assign(url);
  });
});
