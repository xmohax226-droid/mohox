/**
 * A voice note's player as the page renders it: a named group, a button that
 * starts from "play", a real one-second range under the wave that never
 * mirrors and says its position in words, a place to announce a failure,
 * and the note not fetched until it is played.
 */
import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import VoiceNote from "../../src/components/reviews/VoiceNote.astro";
import { content } from "../../src/theme/content";
import { storeContext } from "./fixtures";

async function render(props: { src?: string; durationMs?: number | null }, locale = "en") {
  const container = await AstroContainer.create();
  return container.renderToString(VoiceNote, { props, locals: { store: storeContext(locale) } as unknown as App.Locals });
}

describe("a voice note's player", () => {
  it("is a named group a keyboard and a screen reader can use", async () => {
    const html = await render({ src: "https://media.example.test/v.webm", durationMs: 65_400 });
    expect(html).toMatch(new RegExp(`role="group" aria-label="${content.en["reviews.voice"]}"`));
    expect(html).toMatch(new RegExp(`data-voice-play aria-label="${content.en["reviews.play"]}"`));
    expect(html).toMatch(/<div class="voice-note__track" dir="ltr">/);
    expect(html).toMatch(/<input class="voice-note__seek" type="range" min="0" max="65" step="1" value="0"/);
    expect(html).toContain('aria-valuetext="0:00 of 1:05"');
    expect(html).toMatch(/data-voice-error role="status" aria-live="polite"/);
    expect(html).toContain('data-label-position="{elapsed} of {total}"');
  });

  it("speaks the shopper's language, Arabic included", async () => {
    const html = await render({ src: "/v.webm", durationMs: 12_000 }, "ar");
    expect(html).toContain(`aria-label="${content.ar["reviews.play"]}"`);
    expect(html).toContain(`aria-valuetext="0:00 من 0:12"`);
  });

  it("fetches nothing until played, and waits for a length before the track moves", async () => {
    expect(await render({ src: "/v.webm", durationMs: 12_000 })).toMatch(/<audio preload="none" src="\/v.webm"/);
    const empty = await render({ src: "", durationMs: null });
    expect(empty).not.toMatch(/<audio[^>]*\ssrc=/);
    expect(empty).toMatch(/<input class="voice-note__seek"[^>]*disabled/);
  });
});
