/**
 * A voice note's player. One note plays at a time. The player says what it is
 * doing — waiting, loading, playing, paused, or failed with a retry on the
 * same button — fills its wave as it plays, and gives its track the position
 * in words for a screen reader. The track counts seconds and never mirrors.
 */
import { bindEach } from "@wocart/theme/lifecycle";
import { formatMessage } from "@wocart/theme/messages";

type VoiceState = "idle" | "loading" | "playing" | "paused" | "error";

/** `HTMLMediaElement.HAVE_FUTURE_DATA`: enough of the note to start playing now. */
const CAN_PLAY = 3;

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

let playing: HTMLAudioElement | null = null;

export function bindVoice(root: HTMLElement): (() => void) | void {
  const audio = root.querySelector<HTMLAudioElement>("[data-voice-audio]");
  const button = root.querySelector<HTMLButtonElement>("[data-voice-play]");
  const seek = root.querySelector<HTMLInputElement>("[data-voice-seek]");
  const time = root.querySelector<HTMLElement>("[data-voice-time]");
  const error = root.querySelector<HTMLElement>("[data-voice-error]");
  const bars = Array.from(root.querySelectorAll<HTMLElement>(".voice-note__bars i"));
  if (!audio || !button || !seek || !time) return;

  const length = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Number(root.dataset.durationMs || 0) / 1000);

  const paint = () => {
    const total = length();
    const at = total > 0 ? Math.min(audio.currentTime, total) : 0;
    const share = total > 0 ? at / total : 0;
    bars.forEach((bar, index) => bar.classList.toggle("is-played", index < Math.round(share * bars.length)));
    seek.max = String(Math.max(1, Math.round(total)));
    seek.value = String(Math.floor(at));
    seek.disabled = total === 0;
    const position = root.dataset.labelPosition ?? "";
    seek.setAttribute("aria-valuetext", formatMessage({ position }, "position", { elapsed: clock(at), total: clock(total) }, { locale: document.documentElement.lang }));
    time.textContent = at > 0 ? clock(at) : time.dataset.length || (total > 0 ? clock(total) : "");
  };

  const setState = (state: VoiceState) => {
    root.dataset.state = state;
    root.setAttribute("aria-busy", state === "loading" ? "true" : "false");
    const label = state === "playing" || state === "loading" ? root.dataset.labelPause : state === "error" ? root.dataset.labelRetry : root.dataset.labelPlay;
    button.setAttribute("aria-label", label ?? "");
    if (error) error.textContent = state === "error" ? (root.dataset.labelError ?? "") : "";
  };

  const play = () => {
    if (playing && playing !== audio) playing.pause();
    playing = audio;
    if (root.dataset.state === "error") audio.load();
    if (audio.readyState < CAN_PLAY) setState("loading");
    audio.play().catch((reason: unknown) => {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) setState("error");
    });
  };

  const listeners: Array<[EventTarget, string, () => void]> = [
    [button, "click", () => (audio.paused ? play() : audio.pause())],
    [seek, "input", () => {
      if (length() > 0) audio.currentTime = Number(seek.value);
      paint();
    }],
    [seek, "focus", paint],
    [audio, "playing", () => setState("playing")],
    [audio, "waiting", () => {
      if (!audio.paused) setState("loading");
    }],
    [audio, "pause", () => {
      if (root.dataset.state !== "error") setState("paused");
      paint();
    }],
    [audio, "ended", () => {
      audio.currentTime = 0;
      setState("idle");
      paint();
    }],
    [audio, "timeupdate", paint],
    [audio, "loadedmetadata", paint],
    [audio, "error", () => {
      if (audio.getAttribute("src")) setState("error");
    }],
  ];
  for (const [target, type, listener] of listeners) target.addEventListener(type, listener);
  return () => {
    for (const [target, type, listener] of listeners) target.removeEventListener(type, listener);
    if (!audio.paused) audio.pause();
  };
}

bindEach<HTMLElement>("[data-voice-note]", bindVoice);
