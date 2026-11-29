// Offline DOM checks. Like check-portfolio-dom.tsx, accepts an external JSDOM_MODULE.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createInstance } from "i18next";

const { JSDOM } = await import(process.env.JSDOM_MODULE || "jsdom");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const runtime = await readFile(new URL("../src/theme.ts", import.meta.url), "utf8");
const bootstrap = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
assert(bootstrap);
assert(!/matchMedia|prefers-color-scheme/.test(`${bootstrap}\n${runtime}`), "Theme must not follow the system/device preference");
assert(html.indexOf(bootstrap) < html.indexOf("/brand/fonts.css"));
assert(html.indexOf("/brand/fonts.css") < html.indexOf("/brand/tokens.css"));
assert.equal((html.match(/<meta name="theme-color"/g) || []).length, 1);
const key = "primelink-site-theme";

function page(pref: string | null, blocked = false) {
  const dom = new JSDOM(html, { url: "https://primelink.test", runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  if (pref !== null) window.localStorage.setItem(key, pref);
  if (blocked) Object.defineProperty(window, "localStorage", { get() { throw new Error("Storage blocked"); } });
  window.eval(bootstrap);
  return {
    dom,
    window,
    theme: () => window.document.documentElement.getAttribute("data-theme"),
    themeColor: () => window.document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content,
  };
}

for (const [pref, expected, color] of [
  [null, "dark", "#0f131b"],
  ["invalid", "dark", "#0f131b"],
  ["light", "light", "#fdfefe"],
  ["dark", "dark", "#0f131b"],
] as const) {
  const p = page(pref);
  assert.equal(p.theme(), expected);
  assert.equal(p.themeColor(), color);
  if (pref === "invalid") assert.equal(p.window.localStorage.getItem(key), null);
  p.window.close();
}

const blocked = page(null, true);
assert.equal(blocked.theme(), "dark");
blocked.window.close();

const p = page(null);
const { window } = p;
Object.assign(globalThis, {
  window,
  document: window.document,
  HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement,
  Element: window.Element,
  Node: window.Node,
  DocumentFragment: window.DocumentFragment,
  CustomEvent: window.CustomEvent,
  MutationObserver: window.MutationObserver,
  getComputedStyle: window.getComputedStyle,
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  IS_REACT_ACT_ENVIRONMENT: true,
});
Object.defineProperty(globalThis, "navigator", { configurable: true, value: window.navigator });
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { I18nextProvider } = await import("react-i18next");
const { default: ThemeControl } = await import("../src/components/ThemeControl");
const { getPref, setPref } = await import("../src/theme");
const i18n = createInstance();
await i18n.init({ lng: "hr", resources: {} });
const root = createRoot(document.getElementById("root")!);

try {
  await act(async () => root.render(<I18nextProvider i18n={i18n}><ThemeControl /></I18nextProvider>));
  const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
  const choices = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
  assert.equal(trigger().textContent?.replace(/\s/g, ""), "Tamna");
  assert.equal(trigger().getAttribute("aria-expanded"), "false");

  await act(async () => trigger().click());
  assert.deepEqual(choices().map((choice) => choice.textContent?.trim()), ["Tamna", "Svijetla"]);
  assert.deepEqual(choices().map((choice) => choice.getAttribute("aria-checked")), ["true", "false"]);

  await act(async () => choices()[1].click());
  assert.equal(p.theme(), "light");
  assert.equal(getPref(), "light");
  assert.equal(window.localStorage.getItem(key), "light");
  assert.equal(trigger().textContent?.replace(/\s/g, ""), "Svijetla");
  const lightReload = page(window.localStorage.getItem(key));
  assert.equal(lightReload.theme(), "light");
  lightReload.window.close();

  await act(async () => trigger().click());
  await act(async () => choices()[0].click());
  assert.equal(p.theme(), "dark");
  assert.equal(getPref(), "dark");
  assert.equal(window.localStorage.getItem(key), "dark");
  assert.equal(trigger().textContent?.replace(/\s/g, ""), "Tamna");
  const darkReload = page(window.localStorage.getItem(key));
  assert.equal(darkReload.theme(), "dark");
  darkReload.window.close();

  await act(async () => trigger().click());
  assert.equal(trigger().getAttribute("aria-expanded"), "true");
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  assert.equal(trigger().getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, trigger());

  for (const pref of ["dark", "light", "invalid", null] as const) {
    await act(async () => {
      if (pref === null) window.localStorage.clear();
      else window.localStorage.setItem(key, pref);
      window.dispatchEvent(new window.StorageEvent("storage", { key: pref === null ? null : key }));
    });
    const expected = pref === "light" ? "light" : "dark";
    assert.equal(p.theme(), expected);
    assert.equal(getPref(), expected);
  }

  await act(async () => setPref("dark"));
  assert.equal(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content, "#0f131b");
  await act(async () => i18n.changeLanguage("en"));
  assert.equal(trigger().textContent?.replace(/\s/g, ""), "Dark");
  await act(async () => trigger().click());
  assert.deepEqual(choices().map((choice) => choice.textContent?.trim()), ["Dark", "Light"]);
  console.log("PASS: pre-CSS dark default, saved/invalid/blocked storage, explicit light/dark persistence, cross-tab sync, theme-color and accessible keyboard/Escape HR/EN dropdown");
} finally {
  await act(async () => root.unmount());
  window.close();
}
