import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const languages = [
  { code: "hr", label: "HR" },
  { code: "en", label: "EN" },
] as const;

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();
  const currentLanguage = i18n.language.startsWith("en") ? "en" : "hr";
  const label = currentLanguage === "en" ? "Language" : "Jezik";
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const openAndFocus = (index: number) => {
    setOpen(true);
    requestAnimationFrame(() => itemRefs.current[index]?.focus());
  };

  const handleItemKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      itemRefs.current[(index + step + languages.length) % languages.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      itemRefs.current[event.key === "Home" ? 0 : languages.length - 1]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${label}: ${currentLanguage.toUpperCase()}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openAndFocus(event.key === "ArrowDown" ? 0 : languages.length - 1);
          }
        }}
        className={`flex h-9 items-center gap-1.5 rounded-full border border-border bg-secondary px-3 text-xs font-semibold tracking-wide text-foreground transition-colors hover:bg-card ${focusRing}`}
      >
        {currentLanguage.toUpperCase()}
        <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.8} aria-hidden="true" />
      </button>

      {open && (
        <div id={menuId} role="menu" aria-label={label} className="absolute right-0 top-full z-[70] mt-2 min-w-24 rounded-xl border border-border bg-card p-1.5 shadow-[var(--pl-shadow)]">
          {languages.map((language, index) => (
            <button
              ref={(element) => { itemRefs.current[index] = element; }}
              type="button"
              role="menuitemradio"
              aria-checked={currentLanguage === language.code}
              key={language.code}
              onClick={() => {
                void i18n.changeLanguage(language.code);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              onKeyDown={(event) => handleItemKeyDown(event, index)}
              className={`block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold tracking-wide transition-colors ${focusRing} ${
                currentLanguage === language.code ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {language.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
