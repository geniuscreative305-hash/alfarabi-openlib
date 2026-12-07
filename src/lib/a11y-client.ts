export const A11Y_SCALES = ["sm", "md", "lg", "xl"] as const;
export type FontScale = (typeof A11Y_SCALES)[number];

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

export function readDomA11yState(): { fontScale: FontScale; highContrast: boolean } {
  if (typeof document === "undefined") {
    return { fontScale: "md", highContrast: false };
  }
  const html = document.documentElement;
  const rawScale = html.getAttribute("data-font-scale") as FontScale | null;
  const fontScale = rawScale && A11Y_SCALES.includes(rawScale) ? rawScale : "md";
  const highContrast = html.getAttribute("data-contrast") === "high";
  return { fontScale, highContrast };
}

export function applyDomFontScale(next: FontScale) {
  document.documentElement.setAttribute("data-font-scale", next);
  writeCookie("af_font_scale", next);
}

export function applyDomContrast(highContrast: boolean) {
  const val = highContrast ? "high" : "normal";
  document.documentElement.setAttribute("data-contrast", val);
  writeCookie("af_contrast", val);
}

