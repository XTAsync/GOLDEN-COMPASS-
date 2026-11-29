import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// WCAG 2.x AA contrast check for text pairs defined by the CSS design tokens.
const css = readFileSync(resolve(__dirname, "../styles.css"), "utf8");
const AA = 4.5;

/** Collect `--name: value` declarations from every top-level theme block (:root, .dark, .light). */
function themeBlocks(): Record<string, Record<string, string>> {
  const themes: Record<string, Record<string, string>> = {};
  const re = /(^|\n)\s*(:root|\.dark|\.light|\[data-theme=["']?\w+["']?\])\s*\{([^}]*)\}/g;
  for (const m of css.matchAll(re)) {
    const vars = (themes[m[2]] ??= {});
    for (const d of m[3].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      vars[d[1]] = d[2].replace(/\/\*.*?\*\//g, "").trim();
    }
  }
  return themes;
}

function resolveVar(value: string, vars: Record<string, string>, depth = 0): string {
  const m = value.match(/^var\((--[\w-]+)\)$/);
  if (!m) return value;
  if (depth > 10 || !(m[1] in vars)) throw new Error(`Unresolvable token ${m[1]}`);
  return resolveVar(vars[m[1]], vars, depth + 1);
}

type RGBA = [number, number, number, number];

function parseColor(c: string): RGBA {
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((x) => x + x).join("") : hex[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return [r, g, b, 1];
  }
  const rgba = c.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const p = rgba[1].split(",").map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  throw new Error(`Unsupported color: ${c}`);
}

function luminance(r: number, g: number, b: number): number {
  const [R, G, B] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function contrast(fg: RGBA, bg: RGBA): number {
  const a = fg[3];
  const mix = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
  const l1 = luminance(mix[0], mix[1], mix[2]);
  const l2 = luminance(bg[0], bg[1], bg[2]);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// [foreground token, background token]: text pairs only.
const PAIRS: Array<[string, string]> = [
  ["--foreground", "--background"],
  ["--card-foreground", "--card"],
  ["--popover-foreground", "--popover"],
  ["--primary-foreground", "--primary"],
  ["--secondary-foreground", "--secondary"],
  ["--muted-foreground", "--muted"],
  ["--muted-foreground", "--background"],
  ["--muted-foreground", "--card"],
  ["--accent-foreground", "--accent"],
  ["--destructive-foreground", "--destructive"],
  ["--sidebar-foreground", "--sidebar"],
  ["--sidebar-primary-foreground", "--sidebar-primary"],
  ["--sidebar-accent-foreground", "--sidebar-accent"],
  ["--text-3", "--background"],
  ["--text-3", "--card"],
  ["--gold", "--background"],
  ["--gold", "--card"],
  ["--gain", "--background"],
  ["--gain", "--card"],
  ["--loss", "--background"],
  ["--loss", "--card"],
  ["--warn", "--background"],
  ["--info", "--background"],
];

// Known offenders, tracked until the token is fixed (this task is test-only).
// Remove an entry once the pair passes; stale entries fail the test.
const KNOWN_BELOW_AA = new Set<string>(["--destructive-foreground on --destructive"]);

describe("design token contrast (WCAG AA text)", () => {
  const themes = themeBlocks();

  it("finds at least one theme with tokens", () => {
    expect(Object.keys(themes).length).toBeGreaterThan(0);
  });

  for (const [theme, own] of Object.entries(themes)) {
    it(`${theme}: all text pairs meet ${AA}:1`, () => {
      const vars = { ...(themes[":root"] ?? {}), ...own };
      const failures: string[] = [];
      for (const [fgT, bgT] of PAIRS) {
        if (!(fgT in vars) || !(bgT in vars)) continue;
        const bg = parseColor(resolveVar(vars[bgT], vars));
        const fg = parseColor(resolveVar(vars[fgT], vars));
        const ratio = contrast(fg, bg);
        const key = `${fgT} on ${bgT}`;
        if (ratio < AA && !KNOWN_BELOW_AA.has(key)) failures.push(`${key}: ${ratio.toFixed(2)}:1`);
        if (ratio >= AA && KNOWN_BELOW_AA.has(key))
          failures.push(`${key}: now passes, remove from KNOWN_BELOW_AA`);
      }
      expect(failures, `Below AA in ${theme}:\n${failures.join("\n")}`).toEqual([]);
    });
  }
});
