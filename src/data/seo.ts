import { services } from "./services";

export type SeoMetadata = {
  title: string;
  description?: string;
  canonical?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogUrl?: string;
  ogType?: string;
  robots?: string;
};

// Existing page Helmet values, shared by the browser and static entrypoint build.
export const pageSeo: Record<string, SeoMetadata> = {
  "/": {
    "title": "Izrada web stranica i aplikacija | PrimeLink Zagreb",
    "description": "PrimeLink izrađuje web stranice, web trgovine, web aplikacije, CRM sustave i integracije kartičnog plaćanja (Stripe, Corvus i Monri) za tvrtke u Hrvatskoj. Cijena na upit.",
    "canonical": "https://primelink.hr/",
    "ogTitle": "Izrada web stranica i aplikacija | PrimeLink Zagreb",
    "ogDescription": "Moderne web stranice, web trgovine, web aplikacije, CRM sustavi, SaaS proizvodi i integracije kartičnog plaćanja (Stripe, Corvus i Monri) za tvrtke u Hrvatskoj.",
    "ogUrl": "https://primelink.hr/",
    "ogType": "website"
  },
  "/ponuda": {
    "title": "Ponuda — Web stranice, web shop i automatizacija | PrimeLink",
    "description": "Izrada web stranica i web trgovina. Cijena na upit, besplatan personalizirani prijedlog početne stranice bez obveze.",
    "canonical": "https://primelink.hr/ponuda",
    "ogTitle": "Ponuda — Web stranice i automatizacija | PrimeLink",
    "ogDescription": "Cijene i rokovi prema dogovorenom opsegu. Hosting i održavanje 12 mjeseci od objave.",
    "ogUrl": "https://primelink.hr/ponuda",
    "ogType": "website"
  },
  "/portfolio": {
    "title": "Portfolio — Naši projekti i klijenti | PrimeLink",
    "description": "Pregledajte odabrane projekte koje smo razvili — web stranice, web shopovi, SaaS i automatizacije za hrvatske i strane klijente.",
    "canonical": "https://primelink.hr/portfolio",
    "ogTitle": "Portfolio — Naši projekti | PrimeLink",
    "ogDescription": "Odabrani projekti — web stranice, web shopovi, SaaS i automatizacije.",
    "ogUrl": "https://primelink.hr/portfolio",
    "ogType": "website"
  },
};

for (const service of services) {
  const url = `https://primelink.hr/${service.slug}`;
  pageSeo[`/${service.slug}`] = {
    title: service.seoTitle,
    description: service.seoDescription,
    canonical: url,
    ogTitle: service.seoTitle,
    ogDescription: service.seoDescription,
    ogUrl: url,
    ogType: "website",
  };
}

export const notFoundSeo: SeoMetadata = {
  title: "404 — Page not found | PrimeLink",
  robots: "noindex, nofollow",
};

// Retired marketing URLs stay reachable, but are not indexable public services.
// Keep these destinations aligned with App.tsx, nginx.conf and public/_redirects.
export const retiredRoutes = [
  { path: "/besplatna-seo-analiza", target: "/#contact", status: 301 },
  { path: "/usluge/besplatna-seo-analiza", target: "/#contact", status: 301 },
  { path: "/ponuda/forma", target: "/#contact", status: 301 },
  { path: "/kontakt", target: "/#contact", status: 301 },
] as const;

// Other single-slug aliases keep their existing compatibility behavior.
export const legacyRoutePattern = "/usluge/:slug";
export const legacyRoutes = Object.keys(pageSeo)
  .filter((route) => /^\/[^/]+$/.test(route))
  .sort()
  .map((target) => ({ path: `/usluge${target}`, target }));

export const englishPageSeo: Record<string, { title: string; description: string }> = {
 "/": { title: "Websites, webshops and applications | PrimeLink", description: "Custom websites, webshops, CRM systems and card payment integrations: Stripe, Corvus and Monri. Pricing on enquiry." },
 "/ponuda": { title: "Your project proposal | PrimeLink", description: "Pricing on enquiry. Free personalised homepage concept for websites and webshops, with no obligation." },
 "/portfolio": { title: "Project portfolio | PrimeLink", description: "Explore our websites, webshops and applications." },
};
