import assert from "node:assert/strict";
import { createInstance } from "i18next";

const { JSDOM } = await import(process.env.JSDOM_MODULE || "jsdom");
const dom = new JSDOM('<!doctype html><html data-theme="dark"><head><meta name="theme-color" content="#0f131b"></head><body><div id="root"></div></body></html>', {
  url: "https://primelink.test/portfolio",
  pretendToBeVisual: true,
});
const { window } = dom;
Object.assign(globalThis, {
  window,
  document: window.document,
  HTMLElement: window.HTMLElement,
  HTMLButtonElement: window.HTMLButtonElement,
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
Object.defineProperty(window, "matchMedia", {
  configurable: true,
  value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { MemoryRouter } = await import("react-router-dom");
const { I18nextProvider } = await import("react-i18next");
const { default: Header } = await import("../src/components/Header");
const { default: hr } = await import("../src/i18n/locales/hr.json");
const { default: en } = await import("../src/i18n/locales/en.json");

const i18n = createInstance();
await i18n.init({ lng: "hr", resources: { hr: { translation: hr }, en: { translation: en } } });
const root = createRoot(document.getElementById("root")!);
const compact = (value: string | null | undefined) => value?.replace(/\s+/g, " ").trim() ?? "";

try {
  await act(async () => root.render(
    <MemoryRouter initialEntries={["/portfolio"]}>
      <I18nextProvider i18n={i18n}><Header /></I18nextProvider>
    </MemoryRouter>,
  ));

  const desktop = document.querySelector<HTMLElement>('nav[aria-label="Glavna navigacija"]')!;
  assert(desktop);
  const desktopItems = Array.from(desktop.children).map((item) => compact(item.textContent));
  assert.deepEqual(desktopItems, ["Usluge i rješenja", "Reference", "Primjeri", "Kontakt", "PrimeLink AI"]);
  const desktopLinks = Array.from(desktop.querySelectorAll<HTMLAnchorElement>(":scope > a"));
  assert.equal(desktopLinks[2].getAttribute("href"), "/#contact");
  assert.equal(desktopLinks[3].getAttribute("href"), "https://ai.primelink.hr/");
  assert.equal(desktopLinks[3].hasAttribute("target"), false, "PrimeLink AI must be a native same-tab link");
  assert.equal(document.querySelectorAll('a[href="/#contact"]').length >= 2, true);

  const servicesTrigger = desktop.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
  await act(async () => servicesTrigger.click());
  const serviceMenu = document.getElementById("desktop-services-menu")!;
  assert.equal(serviceMenu.getAttribute("role"), "menu");
  const destinations = Array.from(serviceMenu.querySelectorAll<HTMLAnchorElement>('a[role="menuitem"]')).map((link) => link.getAttribute("href"));
  assert.deepEqual(destinations, [
    "/izrada-web-trgovina", "/hosting-odrzavanje", "/izrada-web-stranica", "/redizajn-web-stranice",
    "/izrada-web-aplikacija", "/izrada-crm-sustava", "/integracije-karticnog-placanja", "/saas-razvoj",
    "/izrada-crm-sustava", "/integracije-karticnog-placanja", "/redizajn-web-stranice",
  ]);

  const languageTrigger = document.querySelector<HTMLButtonElement>('button[aria-label="Jezik: HR"]')!;
  await act(async () => languageTrigger.click());
  assert.deepEqual(Array.from(document.querySelectorAll('[role="menuitemradio"]')).map((item) => compact(item.textContent)), ["HR", "EN"]);
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  assert.equal(languageTrigger.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, languageTrigger);
  await act(async () => languageTrigger.click());
  const englishChoice = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')).find((item) => compact(item.textContent) === "EN")!;
  await act(async () => englishChoice.click());

  const englishDesktop = document.querySelector<HTMLElement>('nav[aria-label="Main navigation"]')!;
  assert.deepEqual(Array.from(englishDesktop.children).map((item) => compact(item.textContent)), ["Services & solutions", "References", "Examples", "Contact", "PrimeLink AI"]);
  const themeTrigger = document.querySelector<HTMLButtonElement>('button[aria-label="Site theme: Dark"]')!;
  await act(async () => themeTrigger.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })));
  assert.equal(themeTrigger.getAttribute("aria-expanded"), "true");
  assert.deepEqual(Array.from(document.querySelectorAll('[role="menuitemradio"]')).map((item) => compact(item.textContent)), ["Dark", "Light"]);
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  assert.equal(themeTrigger.getAttribute("aria-expanded"), "false");

  const mobileToggle = document.querySelector<HTMLButtonElement>('button[aria-controls="mobile-navigation"]')!;
  await act(async () => mobileToggle.click());
  const mobile = document.querySelector<HTMLElement>('nav[aria-label="Mobile navigation"]')!;
  assert(mobile);
  const mobileMarkers = ["Services & solutions", "References", "Examples", "Contact", "PrimeLink AI", "EN", "Dark", "Request a quote"];
  let previous = -1;
  for (const marker of mobileMarkers) {
    const position = compact(mobile.textContent).indexOf(marker, previous + 1);
    assert(position > previous, `Mobile navigation order: ${marker}`);
    previous = position;
  }
  assert.equal(mobile.querySelector<HTMLAnchorElement>('a[href="https://ai.primelink.hr/"]')?.hasAttribute("target"), false);
  assert.equal(mobile.querySelectorAll<HTMLAnchorElement>('a[href="/#contact"]').length, 2);
  const mobileServicesTrigger = mobile.querySelector<HTMLButtonElement>('button[aria-controls="mobile-services-menu"]')!;
  await act(async () => mobileServicesTrigger.click());
  assert.equal(document.querySelectorAll("#mobile-services-menu a").length, 11);

  console.log("PASS: HR/EN desktop and mobile nav order, combined destinations, exact contact/quote/AI links, dropdown semantics, keyboard and Escape");
} finally {
  await act(async () => root.unmount());
  window.close();
}
