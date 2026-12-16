/**
 * Words are readable on what they sit on. Every colour scheme a store can
 * start with keeps its text, headings and accents at WCAG AA on its own
 * background, and a button's words on the button. A light word on a light
 * band is the trap this guards: a sand band with white words failed at 2.3:1.
 */
import { describe, expect, it } from "vitest";
import { THEME_SETTINGS } from "../../src/theme/settings";
import { files } from "./source";

function luminance(hex: string): number {
  const n = parseInt(hex.replace("#", ""), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((value) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

type Scheme = { id: string; colors: Record<string, string> };

const appearance = THEME_SETTINGS.find((section) => section.key === "appearance")!;
const colorSchemes = appearance.fields.find((field) => field.key === "colorSchemes")!;
const schemes = (colorSchemes as unknown as { default: Scheme[] }).default;

describe("colour schemes", () => {
  it("keeps text, headings, accents and button words at WCAG AA on every default scheme", () => {
    expect(schemes.length).toBeGreaterThan(1);
    const failures: string[] = [];
    for (const scheme of schemes) {
      const { text, heading, accent, background, button, buttonText } = scheme.colors as Record<string, string>;
      const pairs: Array<[string, string, string]> = [
        ["text", text!, background!],
        ["heading", heading!, background!],
        ["accent", accent!, background!],
        ["buttonText", buttonText!, button!],
      ];
      for (const [role, fg, bg] of pairs) {
        const ratio = contrast(fg, bg);
        if (ratio < 4.5) failures.push(`${scheme.id} ${role}: ${fg} on ${bg} is ${ratio.toFixed(2)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps the offer ribbon's words readable on its warm fill", () => {
    const tokens = files.find((file) => file.path === "styles/tokens.css")!.text;
    const value = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(tokens)?.[1];
    const warm = value("warm");
    const ink = value("warm-ink");
    expect(warm && ink).toBeTruthy();
    expect(contrast(ink!, warm!)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the WhatsApp launcher", () => {
  it("keeps its white words readable on the WhatsApp green at WCAG AA", () => {
    const tokens = files.find((file) => file.path === "styles/tokens.css")!.text;
    const green = /--whatsapp:\s*(#[0-9a-fA-F]{6})/.exec(tokens)?.[1];
    expect(green).toBeTruthy();
    expect(contrast("#FFFFFF", green!)).toBeGreaterThanOrEqual(4.5);
  });
});
