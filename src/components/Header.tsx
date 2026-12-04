import { getService } from "@/data/services";
import { Button } from "@/components/ui/button";
import { ChevronDown, Menu, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeControl from "./ThemeControl";
import logo from "@/assets/primelink-logo.webp";
import logoLight from "@/assets/primelink-logo-light.webp";

const services = [
  { to: "/izrada-web-trgovina" },
  { to: "/hosting-odrzavanje" },
  { to: "/izrada-web-stranica" },
  { to: "/redizajn-web-stranice" },
  { to: "/izrada-web-aplikacija" },
  { to: "/izrada-crm-sustava" },
  { to: "/integracije-karticnog-placanja" },
  { to: "/saas-razvoj" },
];

const solutions = [
  { label: "PrimeCRM", to: "/izrada-crm-sustava" },
  { label: "PrimePay", to: "/integracije-karticnog-placanja" },
  { label: "PrimeDemo", to: "/redizajn-web-stranice" },
];

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const desktopLink = `rounded-full px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary ${focusRing}`;
const mobileLink = `rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary ${focusRing}`;
const aiLink = `inline-flex items-center gap-1.5 border border-primary/30 bg-primary/10 text-primary hover:border-primary/50 hover:bg-primary/15 ${focusRing}`;

const Header = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const language = i18n.language.startsWith("en") ? "en" : "hr";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopServicesOpen, setDesktopServicesOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const desktopServicesRef = useRef<HTMLDivElement>(null);
  const desktopServicesTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setDesktopServicesOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen && !desktopServicesOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (desktopServicesOpen) desktopServicesTriggerRef.current?.focus();
      setMobileOpen(false);
      setDesktopServicesOpen(false);
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (desktopServicesOpen && !desktopServicesRef.current?.contains(event.target as Node)) setDesktopServicesOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 1280px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [mobileOpen, desktopServicesOpen]);

  const handlePageNav = (path: string) => {
    setMobileOpen(false);
    setDesktopServicesOpen(false);
    navigate(path);
  };

  const handleContactNav = () => {
    setMobileOpen(false);
    navigate("/#contact");
    setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const goHome = () => {
    setMobileOpen(false);
    if (location.pathname !== "/") navigate("/");
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderServiceLinks = (mobile = false) => (
    <>
      {services.map((service) => (
        <a
          key={service.to}
          role={mobile ? undefined : "menuitem"}
          href={service.to}
          onClick={(event) => {
            event.preventDefault();
            handlePageNav(service.to);
          }}
          className={mobile ? mobileLink : `block rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground ${focusRing}`}
        >
          {getService(service.to.slice(1), i18n.language)?.navTitle}
        </a>
      ))}
      <div className={mobile ? "my-2 h-px bg-border" : "my-1.5 h-px bg-border"} />
      {!mobile && <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[var(--pl-eyebrow-tracking)] text-muted-foreground">{t("approved.solutions")}</p>}
      {solutions.map((solution) => (
        <a
          key={solution.label}
          role={mobile ? undefined : "menuitem"}
          href={solution.to}
          onClick={(event) => {
            event.preventDefault();
            handlePageNav(solution.to);
          }}
          className={mobile ? mobileLink : `block rounded-xl px-3 py-2 transition-colors hover:bg-secondary ${focusRing}`}
        >
          <span className="block text-sm font-medium text-foreground">{solution.label}</span>
          <span className="block text-xs leading-relaxed text-muted-foreground">{t(`solutionsSection.items.${solution.label.toLowerCase()}.tagline`)}</span>
        </a>
      ))}
    </>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 rounded-[var(--pl-radius-lg)] border border-border bg-card px-3 shadow-[var(--pl-shadow)] sm:px-4">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault();
            goHome();
          }}
          aria-label={language === "en" ? "PrimeLink home" : "PrimeLink početna"}
          className={`flex shrink-0 items-center gap-3 rounded-lg ${focusRing}`}
        >
          <img
            src={logo}
            alt=""
            width="36"
            height="36"
            decoding="async"
            className="h-9 w-9 rounded-md object-contain dark:hidden"
          />
          <img
            src={logoLight}
            alt=""
            width="36"
            height="36"
            decoding="async"
            className="hidden h-9 w-9 rounded-md object-contain dark:block"
          />
          <span className="hidden text-lg font-semibold tracking-[-0.02em] text-foreground sm:inline">PrimeLink</span>
        </a>

        <nav aria-label={language === "en" ? "Main navigation" : "Glavna navigacija"} className="hidden items-center gap-0.5 xl:flex">
          <div ref={desktopServicesRef} className="relative">
            <button
              ref={desktopServicesTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={desktopServicesOpen}
              aria-controls="desktop-services-menu"
              onClick={() => setDesktopServicesOpen((open) => !open)}
              className={`${desktopLink} flex items-center gap-1`}
            >
              {t("approved.servicesSolutions")}
              <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${desktopServicesOpen ? "rotate-180" : ""}`} strokeWidth={1.8} aria-hidden="true" />
            </button>
            {desktopServicesOpen && (
              <div id="desktop-services-menu" role="menu" className="absolute left-1/2 top-full z-50 max-h-[calc(100vh-7rem)] w-80 -translate-x-1/2 overflow-y-auto pt-3">
                <div className="rounded-[var(--pl-radius-lg)] border border-border bg-card p-2 shadow-[var(--pl-shadow)]">
                  <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[var(--pl-eyebrow-tracking)] text-muted-foreground">{t("approved.services")}</p>
                  {renderServiceLinks()}
                </div>
              </div>
            )}
          </div>

          <a href="/portfolio" onClick={(event) => { event.preventDefault(); handlePageNav("/portfolio"); }} className={desktopLink}>{t("approved.references")}</a>
          <a href="https://demo.primelink.com.hr/" target="_blank" rel="noopener noreferrer" className={desktopLink}>{t("approved.navExamples")}</a>
          <a href="/#contact" onClick={(event) => { event.preventDefault(); handleContactNav(); }} className={desktopLink}>{t("approved.contact")}</a>
          <a href="https://ai.primelink.hr/" className={`${desktopLink} ${aiLink}`}><Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />PrimeLink AI</a>
        </nav>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-2 xl:flex">
            <LanguageSwitcher />
            <ThemeControl />
            <Button asChild size="sm" className="h-10 rounded-full bg-primary px-4 shadow-[var(--pl-shadow-lift)] hover:bg-[var(--pl-primary-hover)]">
              <a href="/#contact" onClick={(event) => { event.preventDefault(); handleContactNav(); }}>{t("approved.quote")}</a>
            </Button>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 shrink-0 rounded-full text-foreground hover:bg-secondary hover:text-foreground xl:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? (language === "en" ? "Close menu" : "Zatvori izbornik") : (language === "en" ? "Open menu" : "Otvori izbornik")}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" /> : <Menu className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-navigation" className="mx-auto mt-2 max-h-[calc(100dvh-6.5rem)] max-w-[1240px] overflow-y-auto rounded-[var(--pl-radius-lg)] border border-border bg-card p-3 shadow-[var(--pl-shadow)] xl:hidden">
          <nav aria-label={language === "en" ? "Mobile navigation" : "Mobilna navigacija"} className="flex flex-col">
            <button
              type="button"
              aria-expanded={mobileServicesOpen}
              aria-controls="mobile-services-menu"
              onClick={() => setMobileServicesOpen((open) => !open)}
              className={`${mobileLink} flex items-center justify-between text-left`}
            >
              {t("approved.servicesSolutions")}
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${mobileServicesOpen ? "rotate-180" : ""}`} strokeWidth={1.8} aria-hidden="true" />
            </button>
            {mobileServicesOpen && <div id="mobile-services-menu" className="ml-2 border-l border-border pl-2">{renderServiceLinks(true)}</div>}
            <a href="/portfolio" onClick={(event) => { event.preventDefault(); handlePageNav("/portfolio"); }} className={mobileLink}>{t("approved.references")}</a>
            <a href="https://demo.primelink.com.hr/" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className={mobileLink}>{t("approved.navExamples")}</a>
            <a href="/#contact" onClick={(event) => { event.preventDefault(); handleContactNav(); }} className={mobileLink}>{t("approved.contact")}</a>
            <a href="https://ai.primelink.hr/" className={`${mobileLink} ${aiLink} my-1`}><Sparkles className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />PrimeLink AI</a>
            <div className="my-3 h-px bg-border" />
            <div className="flex flex-wrap items-center gap-2 px-1 py-1">
              <LanguageSwitcher />
              <ThemeControl />
            </div>
            <Button asChild className="mt-3 h-11 w-full rounded-full bg-primary shadow-[var(--pl-shadow-lift)] hover:bg-[var(--pl-primary-hover)]">
              <a href="/#contact" onClick={(event) => { event.preventDefault(); handleContactNav(); }}>{t("approved.quote")}</a>
            </Button>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
