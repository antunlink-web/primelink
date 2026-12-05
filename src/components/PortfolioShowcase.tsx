import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Lock, Maximize2, X } from 'lucide-react';

export interface ShowcaseProjectItem {
  id: string;
  name: string;
  url?: string;
  description: string;
  industry: string;
  tags?: string[];
  image: string;
}

export interface ShowcaseLabels {
  eyebrow: string;
  heading: string;
  prevProject: string;
  nextProject: string;
  openDetails: string;
  visitSite: string;
  close: string;
  fullscreen: string;
  exitFullscreen: string;
  focusCardHint: string;
}

const DEFAULT_LABELS: Record<'hr' | 'en', ShowcaseLabels> = {
  hr: {
    eyebrow: 'Istaknuti projekti',
    heading: 'Interaktivni pregled radova',
    prevProject: 'Prethodni projekt',
    nextProject: 'Sljedeći projekt',
    openDetails: 'Detalji projekta',
    visitSite: 'Posjeti stranicu',
    close: 'Zatvori',
    fullscreen: 'Cijeli zaslon',
    exitFullscreen: 'Izađi',
    focusCardHint: 'Kliknite za fokus ili otvaranje detalja',
  },
  en: {
    eyebrow: 'Featured work',
    heading: 'Interactive project gallery',
    prevProject: 'Previous project',
    nextProject: 'Next project',
    openDetails: 'Project details',
    visitSite: 'Visit website',
    close: 'Close',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    focusCardHint: 'Click to focus or open details',
  },
};

export interface PortfolioShowcaseProps {
  projects: ShowcaseProjectItem[];
  lang?: 'hr' | 'en';
  labels?: Partial<ShowcaseLabels>;
  className?: string;
}

function isValidHttpUrl(raw?: string): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getHostname(raw?: string): string {
  if (!raw) return '';
  try {
    return new URL(raw).hostname.replace(/^www\./, '');
  } catch {
    return raw;
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function smoothstep(x: number): number {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

export const PortfolioShowcase: React.FC<PortfolioShowcaseProps> = ({
  projects,
  lang = 'hr',
  labels: labelOverrides,
  className = '',
}) => {
  const items = useMemo(() => projects.slice(0, 7), [projects]);
  const count = items.length;
  const copy = useMemo(
    () => ({ ...DEFAULT_LABELS[lang], ...labelOverrides }),
    [lang, labelOverrides]
  );

  const headingId = useId();
  const modalTitleId = useId();

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [detailIndex, setDetailIndex] = useState<number | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  // Subtle imperative gallery motion state (desktop only)
  const animRef = useRef({
    current: 0,
    target: 0,
    pointerX: 0,
    pointerY: 0,
    tiltX: 0,
    tiltY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartTarget: 0,
    dragMoved: false,
    stageWidth: 1120,
    cardWidth: 520,
    hovered: null as number | null,
    settled: true,
  });

  useEffect(() => {
    animRef.current.hovered = hoveredIndex;
  }, [hoveredIndex]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Measure desktop stage dimensions cleanly via ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        animRef.current.stageWidth = rect.width;
        animRef.current.cardWidth = clamp(rect.width * 0.48, 340, 560);
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep active index within range if items prop changes (position stays unbounded for infinite loop)
  useEffect(() => {
    if (count === 0) return;
    setActiveIndex((prev) => ((prev % count) + count) % count);
  }, [count]);

  const goToIndex = useCallback(
    (next: number) => {
      if (count === 0) return;
      const targetIdx = ((Math.round(next) % count) + count) % count;
      const curIdx = ((Math.round(animRef.current.target) % count) + count) % count;
      let step = ((targetIdx - curIdx) % count + count) % count;
      if (step > count / 2) step -= count;
      animRef.current.target += step;
      setActiveIndex(targetIdx);

      // Sync mobile scroll track if rendered
      const track = mobileTrackRef.current;
      if (track) {
        const card = track.children[targetIdx] as HTMLElement | undefined;
        if (card) {
          card.scrollIntoView({
            behavior: reducedMotion ? 'auto' : 'smooth',
            inline: 'center',
            block: 'nearest',
          });
        }
      }
    },
    [count, reducedMotion]
  );

  // Desktop 3D gallery animation loop (subtle, studio-grade, zero layout thrashing)
  useEffect(() => {
    if (count === 0) return;
    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = animRef.current;

      if (reducedMotion) {
        st.current = st.target;
        st.tiltX = 0;
        st.tiltY = 0;
      } else {
        const k = st.dragging ? 18 : 8.5;
        st.current += (st.target - st.current) * (1 - Math.exp(-k * dt));
        const tiltEase = 1 - Math.exp(-7 * dt);
        st.tiltX += (st.pointerY * -2.6 - st.tiltX) * tiltEase;
        st.tiltY += (st.pointerX * 3.2 - st.tiltY) * tiltEase;
      }

      const W = st.stageWidth;
      const cardW = st.cardWidth;
      const cardH = cardW * 0.625;
      const stepX = clamp(W * 0.28, 220, 340);

      for (let i = 0; i < count; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        let d = i - st.current;
        d = ((d % count) + count) % count;
        if (d > count / 2) d -= count;
        const absD = Math.abs(d);

        // Show dominant card + up to 2 neighbors per side
        if (absD > 2.65) {
          card.style.opacity = '0';
          card.style.pointerEvents = 'none';
          card.style.visibility = 'hidden';
          continue;
        }

        card.style.visibility = 'visible';
        card.style.pointerEvents = 'auto';

        const isCenter = smoothstep(Math.max(0, 1 - absD));
        const isHovered = st.hovered === i && absD > 0.35;

        const translateX = d * stepX;
        const translateZ = -absD * 135 + (isHovered ? 38 : 0);
        const translateY = absD * 10 - (isHovered ? 8 : 0);
        const scale = (1 - Math.min(0.28, absD * 0.13)) * (isHovered ? 1.025 : 1);
        const rotY = clamp(-d * 13, -24, 24) + st.tiltY * isCenter;
        const rotX = st.tiltX * isCenter;
        const opacity = clamp(1 - Math.max(0, absD - 1.15) * 0.65, 0.15, 1);

        card.style.width = `${cardW}px`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round(50 - absD * 10 + (isHovered ? 6 : 0)));
        card.style.transform = `translate3d(${(translateX - cardW / 2).toFixed(1)}px, ${(translateY - cardH / 2).toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [count, reducedMotion]);

  // Continuous infinite auto-advance (desktop only; pauses on hover/drag/modal and reduced motion)
  useEffect(() => {
    if (count <= 1 || reducedMotion) return;
    const id = window.setInterval(() => {
      const st = animRef.current;
      if (window.innerWidth < 768) return;
      if (st.hovered !== null || st.dragging || detailIndex !== null) return;
      st.target += 1;
      setActiveIndex(((Math.round(st.target) % count) + count) % count);
    }, 3500);
    return () => window.clearInterval(id);
  }, [count, reducedMotion, detailIndex]);

  // Modal focus management, Escape handling, and focus trap
  const openDetailModal = useCallback((idx: number, triggerEl?: HTMLElement | null) => {
    lastTriggerRef.current = triggerEl ?? (document.activeElement as HTMLElement | null);
    setFullscreenImage(false);
    setDetailIndex(idx);
  }, []);

  const closeDetailModal = useCallback(() => {
    setFullscreenImage(false);
    setDetailIndex(null);
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (detailIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      modalCloseBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (fullscreenImage) {
          setFullscreenImage(false);
        } else {
          closeDetailModal();
        }
        return;
      }

      if (e.key === 'ArrowRight' && !fullscreenImage) {
        e.preventDefault();
        setDetailIndex((prev) => (prev === null ? null : (prev + 1) % count));
      } else if (e.key === 'ArrowLeft' && !fullscreenImage) {
        e.preventDefault();
        setDetailIndex((prev) => (prev === null ? null : (prev - 1 + count) % count));
      } else if (e.key === 'Tab' && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [closeDetailModal, count, detailIndex, fullscreenImage]);

  // Desktop stage pointer & drag handlers
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const st = animRef.current;
    st.dragging = true;
    st.dragStartX = e.clientX;
    st.dragStartTarget = st.target;
    st.dragMoved = false;
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const st = animRef.current;
    if (rect && rect.width > 0 && rect.height > 0) {
      st.pointerX = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
      st.pointerY = clamp(((e.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    }

    if (st.dragging) {
      const dx = e.clientX - st.dragStartX;
      if (Math.abs(dx) > 6) st.dragMoved = true;
      if (st.dragMoved) {
        const next = st.dragStartTarget - dx / 260;
        st.target = next;
        const rounded = ((Math.round(next) % count) + count) % count;
        if (rounded !== activeIndex) setActiveIndex(rounded);
      }
    }
  };

  const handleStagePointerEnd = () => {
    const st = animRef.current;
    if (st.dragging) {
      st.dragging = false;
      const snapped = Math.round(st.target);
      st.target = snapped;
      setActiveIndex(((snapped % count) + count) % count);
      setTimeout(() => {
        st.dragMoved = false;
      }, 40);
    }
  };

  const handleStagePointerLeave = () => {
    animRef.current.pointerX = 0;
    animRef.current.pointerY = 0;
    handleStagePointerEnd();
  };

  // Horizontal trackpad wheel support inside stage (never traps vertical page scroll)
  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 10) {
      const st = animRef.current;
      const next = st.target + e.deltaX / 320;
      st.target = next;
      const rounded = ((Math.round(next) % count) + count) % count;
      if (rounded !== activeIndex) setActiveIndex(rounded);
    }
  };

  const handleMobileScroll = () => {
    const track = mobileTrackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let closest = 0;
    let minDist = Infinity;
    for (let i = 0; i < track.children.length; i++) {
      const child = track.children[i] as HTMLElement;
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const dist = Math.abs(center - childCenter);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    }
    if (closest !== activeIndex) {
      setActiveIndex(closest);
      animRef.current.target = closest;
      animRef.current.current = closest;
    }
  };

  if (count === 0) return null;

  const activeItem = items[activeIndex];
  const previewIndex = hoveredIndex !== null ? hoveredIndex : activeIndex;
  const previewItem = items[previewIndex] ?? activeItem;
  const detailItem = detailIndex !== null ? items[detailIndex] : null;

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className={`relative w-full overflow-hidden py-10 md:py-14 border-y border-border bg-background ${className}`}
    >
      {/* Subtle section-scoped ambient mesh (never fixed) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{ backgroundImage: 'var(--gradient-mesh)' }}
      />

      <div className="relative z-10 container mx-auto px-4 max-w-6xl">
        {/* Section Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 md:mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.1em] uppercase text-primary mb-2">
              {copy.eyebrow}
            </p>
            <h2
              id={headingId}
              className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground"
            >
              {copy.heading}
            </h2>
          </div>

          {/* Desktop Prev / Counter / Next Controls */}
          <div className="hidden md:flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground tabular-nums mr-1">
              {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => goToIndex(activeIndex - 1)}
              aria-label={copy.prevProject}
              className="w-10 h-10 rounded-lg border border-border bg-card text-foreground flex items-center justify-center transition-colors hover:bg-secondary disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => goToIndex(activeIndex + 1)}
              aria-label={copy.nextProject}
              className="w-10 h-10 rounded-lg border border-border bg-card text-foreground flex items-center justify-center transition-colors hover:bg-secondary disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* DESKTOP INTERACTIVE GALLERY STAGE (70-85vh budget via min/max clamp) */}
        <div className="hidden md:block">
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerEnd}
            onPointerCancel={handleStagePointerEnd}
            onPointerLeave={handleStagePointerLeave}
            onWheel={handleStageWheel}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goToIndex(activeIndex - 1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                goToIndex(activeIndex + 1);
              }
            }}
            role="region"
            aria-roledescription="carousel"
            aria-label={copy.heading}
            className="relative w-full h-[clamp(340px,46vh,460px)] select-none"
            style={{ perspective: '1400px', perspectiveOrigin: '50% 48%' }}
          >
            {/* Soft radial floor shadow inside wrapper */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-2 -translate-x-1/2 w-[min(86%,740px)] h-12 rounded-full opacity-55 blur-xl"
              style={{
                background:
                  'radial-gradient(closest-side, rgba(15, 23, 42, 0.24), transparent)',
              }}
            />

            <div
              className="absolute left-1/2 top-1/2 w-0 h-0"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {items.map((item, idx) => {
                const isActive = idx === activeIndex;
                const domain = getHostname(item.url);
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() =>
                      setHoveredIndex((prev) => (prev === idx ? null : prev))
                    }
                    onFocus={() => setHoveredIndex(idx)}
                    onBlur={() =>
                      setHoveredIndex((prev) => (prev === idx ? null : prev))
                    }
                    onClick={(e) => {
                      if (animRef.current.dragMoved) return;
                      if (isActive) {
                        openDetailModal(idx, e.currentTarget);
                      } else {
                        goToIndex(idx);
                      }
                    }}
                    aria-label={`${item.name} — ${item.industry}. ${
                      isActive ? copy.openDetails : copy.focusCardHint
                    }`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`group absolute -translate-x-1/2 -translate-y-1/2 aspect-[16/10] rounded-xl overflow-hidden border text-left bg-card transition-shadow duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer ${
                      isActive
                        ? 'border-primary/45 shadow-[var(--shadow-hover)]'
                        : 'border-border shadow-[var(--pl-shadow)] hover:border-primary/35'
                    }`}
                    style={{
                      transformStyle: 'preserve-3d',
                      willChange: 'transform, opacity',
                    }}
                  >
                    {/* Browser Window Chrome */}
                    <div className="h-8 px-3 border-b border-border bg-secondary flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                        <span className="w-2 h-2 rounded-full bg-foreground/20" />
                        <span className="w-2 h-2 rounded-full bg-foreground/15" />
                        <span className="w-2 h-2 rounded-full bg-foreground/15" />
                      </div>
                      <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-background/80 border border-border text-[11px] text-muted-foreground max-w-[65%] truncate">
                        <Lock className="w-2.5 h-2.5 text-primary shrink-0" />
                        <span className="truncate">{domain || item.name}</span>
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    {/* Screenshot Surface */}
                    <div className="relative w-full h-[calc(100%-2rem)] bg-secondary overflow-hidden">
                      <img
                        src={item.image}
                        alt={`${item.name} — ${item.industry}`}
                        loading={idx <= 2 ? 'eager' : 'lazy'}
                        decoding="async"
                        draggable={false}
                        className="w-full h-full object-cover object-top"
                      />

                      {/* Hover/Focus Reveal Overlay on Non-Active Cards */}
                      <div
                        className={`absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-background/95 via-background/85 to-transparent border-t border-border/40 transition-opacity duration-200 ${
                          isActive
                            ? 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                            : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                        }`}
                      >
                        <p className="text-xs font-medium text-primary truncate">
                          {item.industry}
                        </p>
                        <p className="text-sm font-semibold text-foreground truncate">
                          {item.name}
                        </p>
                        {item.tags && item.tags.length > 0 && (
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {item.tags.slice(0, 3).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Always-Readable Active / Hovered Project Preview Bar (Never hover-only) */}
          <div className="mt-5 rounded-xl border border-border bg-card/90 backdrop-blur-sm p-5 md:p-6 shadow-[var(--pl-shadow)]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="min-w-0 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground mb-1.5">
                  <span className="font-semibold text-primary">{previewItem.industry}</span>
                  {previewItem.tags && previewItem.tags.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{previewItem.tags.join(' · ')}</span>
                    </>
                  )}
                </div>
                <h3 className="text-xl font-semibold text-foreground tracking-tight">
                  {previewItem.name}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed mt-1.5 line-clamp-2">
                  {previewItem.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={(e) => openDetailModal(previewIndex, e.currentTarget)}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium transition-colors hover:bg-[var(--pl-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer whitespace-nowrap"
                >
                  <span>{copy.openDetails}</span>
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                {isValidHttpUrl(previewItem.url) && (
                  <a
                    href={previewItem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-border bg-background text-foreground text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring whitespace-nowrap"
                  >
                    <span>{copy.visitSite}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Project Selector Dots */}
            <div className="mt-4 pt-4 border-t border-border flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5" role="tablist" aria-label={copy.heading}>
                {items.map((item, idx) => {
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`${String(idx + 1).padStart(2, '0')} — ${item.name}`}
                      onClick={() => goToIndex(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selected
                          ? 'w-7 bg-primary'
                          : 'w-2 bg-border hover:bg-muted-foreground/50'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-xs text-muted-foreground truncate">
                {getHostname(previewItem.url)}
              </span>
            </div>
          </div>
        </div>

        {/* MOBILE RESPONSIVE SHOWCASE (Swipeable snap cards, zero hover dependency) */}
        <div className="md:hidden">
          <div
            ref={mobileTrackRef}
            onScroll={handleMobileScroll}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 scroll-smooth"
            style={{ scrollbarWidth: 'none' }}
          >
            {items.map((item, idx) => {
              const domain = getHostname(item.url);
              return (
                <article
                  key={item.id}
                  className="snap-center shrink-0 w-[86vw] max-w-[400px] rounded-xl border border-border bg-card overflow-hidden shadow-[var(--pl-shadow)] flex flex-col"
                >
                  <button
                    type="button"
                    onClick={(e) => openDetailModal(idx, e.currentTarget)}
                    aria-label={`${item.name} — ${copy.openDetails}`}
                    className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {/* Browser Chrome */}
                    <div className="h-8 px-3 border-b border-border bg-secondary flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1" aria-hidden="true">
                        <span className="w-2 h-2 rounded-full bg-foreground/20" />
                        <span className="w-2 h-2 rounded-full bg-foreground/15" />
                      </div>
                      <span className="text-[11px] text-muted-foreground truncate">
                        {domain || item.name}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="aspect-[16/10] bg-secondary overflow-hidden">
                      <img
                        src={item.image}
                        alt={`${item.name} — ${item.industry}`}
                        loading={idx <= 1 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-primary mb-1">
                        {item.industry}
                      </p>
                      <h3 className="text-base font-semibold text-foreground">
                        {item.name}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {item.description}
                      </p>
                      {item.tags && item.tags.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-2">
                          {item.tags.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={(e) => openDetailModal(idx, e.currentTarget)}
                        className="flex-1 min-h-[44px] px-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium inline-flex items-center justify-center gap-1.5"
                      >
                        <span>{copy.openDetails}</span>
                      </button>
                      {isValidHttpUrl(item.url) && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${item.name} — ${copy.visitSite}`}
                          className="min-w-[44px] min-h-[44px] px-3 rounded-lg border border-border bg-background text-foreground inline-flex items-center justify-center"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Mobile Pagination & Touch Arrows */}
          <div className="mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToIndex(activeIndex - 1)}
              aria-label={copy.prevProject}
              className="w-11 h-11 rounded-lg border border-border bg-card text-foreground flex items-center justify-center disabled:opacity-35"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              {items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`${item.name}`}
                  onClick={() => goToIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === activeIndex ? 'w-6 bg-primary' : 'w-2 bg-border'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => goToIndex(activeIndex + 1)}
              aria-label={copy.nextProject}
              className="w-11 h-11 rounded-lg border border-border bg-card text-foreground flex items-center justify-center disabled:opacity-35"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* DETAIL MODAL OVERLAY (Intentionally fixed over viewport) */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDetailModal();
          }}
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border border-border bg-card text-foreground shadow-2xl"
          >
            {/* Modal Top Bar */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-border bg-card/95 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-semibold text-primary tabular-nums">
                  {String((detailIndex ?? 0) + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                </span>
                <span className="text-border" aria-hidden="true">·</span>
                <span className="text-xs text-muted-foreground truncate">
                  {getHostname(detailItem.url) || detailItem.industry}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setDetailIndex((prev) => (prev === null ? 0 : (prev - 1 + count) % count))
                  }
                  aria-label={copy.prevProject}
                  className="w-10 h-10 rounded-lg border border-border bg-background text-foreground flex items-center justify-center hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDetailIndex((prev) => (prev === null ? 0 : (prev + 1) % count))
                  }
                  aria-label={copy.nextProject}
                  className="w-10 h-10 rounded-lg border border-border bg-background text-foreground flex items-center justify-center hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  ref={modalCloseBtnRef}
                  type="button"
                  onClick={closeDetailModal}
                  aria-label={copy.close}
                  className="min-w-[44px] h-10 px-3 rounded-lg border border-border bg-background text-foreground inline-flex items-center justify-center gap-1.5 text-xs font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">{copy.close}</span>
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 p-4 sm:p-6 lg:p-8 items-center">
              {/* Browser Frame + Large Screenshot */}
              <div className="lg:col-span-7">
                <div className="rounded-xl overflow-hidden border border-border bg-secondary shadow-[var(--pl-shadow)]">
                  <div className="h-9 px-3.5 border-b border-border bg-secondary flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="w-2.5 h-2.5 rounded-full bg-foreground/20" />
                      <span className="w-2.5 h-2.5 rounded-full bg-foreground/15" />
                      <span className="w-2.5 h-2.5 rounded-full bg-foreground/15" />
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-0.5 rounded bg-background border border-border text-xs text-muted-foreground max-w-[68%] truncate">
                      <Lock className="w-3 h-3 text-primary shrink-0" />
                      <span className="truncate">{detailItem.url || detailItem.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFullscreenImage(true)}
                      aria-label={copy.fullscreen}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{copy.fullscreen}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFullscreenImage(true)}
                    aria-label={copy.fullscreen}
                    className="block w-full aspect-[16/10] bg-background overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <img
                      src={detailItem.image}
                      alt={`${detailItem.name} — ${detailItem.industry}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                </div>
              </div>

              {/* Project Details */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
                    {detailItem.industry}
                  </p>
                  <h3
                    id={modalTitleId}
                    className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
                  >
                    {detailItem.name}
                  </h3>
                </div>

                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {detailItem.description}
                </p>

                {detailItem.tags && detailItem.tags.length > 0 && (
                  <div className="pt-2 border-t border-border">
                    <p className="text-xs font-medium text-muted-foreground">
                      {detailItem.tags.join(' · ')}
                    </p>
                  </div>
                )}

                {isValidHttpUrl(detailItem.url) && (
                  <div className="pt-2">
                    <a
                      href={detailItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium transition-colors hover:bg-[var(--pl-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span>{copy.visitSite}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optional Fullscreen Screenshot Lightbox inside Detail Modal */}
      {detailItem && fullscreenImage && (
        <div
          className="fixed inset-0 z-[60] bg-background/95 backdrop-blur-sm flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={detailItem.name}
        >
          <div className="h-14 px-4 sm:px-6 border-b border-border bg-card flex items-center justify-between gap-4 shrink-0">
            <span className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
              {detailItem.name} — {getHostname(detailItem.url)}
            </span>
            <div className="flex items-center gap-2.5 shrink-0">
              {isValidHttpUrl(detailItem.url) && (
                <a
                  href={detailItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-[var(--pl-primary-hover)]"
                >
                  <span>{copy.visitSite}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setFullscreenImage(false)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border bg-background text-foreground text-xs font-medium hover:bg-secondary cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{copy.exitFullscreen}</span>
              </button>
            </div>
          </div>
          <div
            className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6 cursor-zoom-out"
            onClick={() => setFullscreenImage(false)}
          >
            <img
              src={detailItem.image}
              alt={`${detailItem.name} — ${detailItem.industry}`}
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-xl border border-border shadow-2xl"
            />
          </div>
        </div>
      )}
    </section>
  );
};

export default PortfolioShowcase;
