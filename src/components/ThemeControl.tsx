import { ChevronDown, Moon, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { setPref, useThemePref, type ThemePref } from "@/theme";

const options = [
  { value: "dark", hr: "Tamna", en: "Dark", Icon: Moon },
  { value: "light", hr: "Svijetla", en: "Light", Icon: Sun },
] satisfies { value: ThemePref; hr: string; en: string; Icon: typeof Sun }[];

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function ThemeControl() {
  const pref = useThemePref();
  const { i18n } = useTranslation();
  const language = i18n.language.startsWith("en") ? "en" : "hr";
  const label = language === "en" ? "Site theme" : "Tema stranice";
  const active = options.find((option) => option.value === pref) ?? options[0];
  const ActiveIcon = active.Icon;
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
      itemRefs.current[(index + step + options.length) % options.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      itemRefs.current[event.key === "Home" ? 0 : options.length - 1]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${label}: ${active[language]}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openAndFocus(event.key === "ArrowDown" ? 0 : options.length - 1);
          }
        }}
        className={`flex h-9 items-center gap-1.5 rounded-full border border-border bg-secondary px-3 text-xs font-medium text-foreground transition-colors hover:bg-card ${focusRing}`}
      >
        <ActiveIcon className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} aria-hidden="true" />
        <span>{active[language]}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.8} aria-hidden="true" />
      </button>

      {open && (
        <div id={menuId} role="menu" aria-label={label} className="absolute right-0 top-full z-[70] mt-2 min-w-32 rounded-xl border border-border bg-card p-1.5 shadow-[var(--pl-shadow)]">
          {options.map(({ value, Icon, ...labels }, index) => (
            <button
              ref={(element) => { itemRefs.current[index] = element; }}
              type="button"
              role="menuitemradio"
              aria-checked={pref === value}
              key={value}
              onClick={() => {
                setPref(value);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              onKeyDown={(event) => handleItemKeyDown(event, index)}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${focusRing} ${
                pref === value ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              {labels[language]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
