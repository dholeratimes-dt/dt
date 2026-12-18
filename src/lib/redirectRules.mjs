import { articleRouteRedirects } from "./articleRoutes.mjs";
import { retiredRouteRedirects } from "./retiredRouteRules.mjs";

// Historical paths point directly at the current destination. Never add a
// case-only redirect here: Next.js matches these sources case insensitively.
export const siteRedirectRules = [
  ...articleRouteRedirects,
  {
    source: "/register/:path*",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/event/:path*",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/dholera-updates/legal-documentation/:path*",
    destination: "/legal-document/:path*",
    permanent: true,
  },
  {
    source: "/dholera-updates/legal-document/:path*",
    destination: "/legal-document/:path*",
    permanent: true,
  },
  {
    source: "/projects",
    destination: "/dholera-updates/blogs/dholera-real-estate-market-outlook",
    permanent: true,
  },
  {
    source: "/projects/abcd-building",
    destination: "/dholera-sir/the-abcd-building-in-dholera",
    permanent: true,
  },
  {
    source: "/projects/dholera-connectivity",
    destination: "/dholera-sir/connectivity-makes-dholera-the-next-big-investment-hub",
    permanent: true,
  },
  {
    source: "/projects/:slug*",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/DholeraSIR/mega-industries",
    destination: "/dholera-updates/blogs/the-top-10-companies-invested-in-dholera-smart-city",
    permanent: true,
  },
  {
    source: "/DholeraSIR/Mega-Industries-Presence",
    destination: "/dholera-updates/blogs/the-top-10-companies-invested-in-dholera-smart-city",
    permanent: true,
  },
  {
    source: "/posts/paradise-2",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/DholeraSIR/About",
    destination: "/dholera-updates/blogs/what-is-dholera-sir-real-estate-investment-benefits",
    permanent: true,
  },
  {
    source: "/pages/Blogs",
    destination: "/dholera-updates/blogs",
    permanent: true,
  },
  {
    source: "/posts/maple",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/posts/marina-bay",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/posts/orchid-township",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/pages/projects",
    destination: "/dholera-updates/blogs/dholera-real-estate-market-outlook",
    permanent: true,
  },
  {
    source: "/posts/paradise-1",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/contact",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/Blogs",
    destination: "/dholera-updates/blogs",
    permanent: true,
  },
  {
    source: "/posts/westwyn-county",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/dholera-updates/blogs/why-invest-in-dholera",
    destination: "/dholera-updates/blogs/why-invest-in-dholera-smart-city",
    permanent: true,
  },
  {
    source: "/Dholera-SIR/mega-industries",
    destination: "/dholera-updates/blogs/the-top-10-companies-invested-in-dholera-smart-city",
    permanent: true,
  },
  {
    source: "/Dholera-SIR/abcd-building",
    destination: "/dholera-sir/the-abcd-building-in-dholera",
    permanent: true,
  },
  {
    source: "/Dholera-Updates",
    destination: "/dholera-updates/blogs",
    permanent: true,
  },
  {
    source: "/career",
    destination: "/contact/career",
    permanent: true,
  },
  {
    source: "/DholeraSIR",
    destination: "/dholera-updates/blogs/what-is-dholera-sir-real-estate-investment-benefits",
    permanent: true,
  },
  {
    source: "/DholeraSIR/Dholera-International-Airport",
    destination: "/dholera-sir/international-airport-dholera",
    permanent: true,
  },
  {
    source: "/dholera-sir/dholera-sir",
    destination: "/dholera-updates/blogs/what-is-dholera-sir-real-estate-investment-benefits",
    permanent: true,
  },
  {
    source: "/dholera-sir/dholera-expressway",
    destination: "/dholera-sir/ahmedabad-dholera-expressway",
    permanent: true,
  },
  {
    source: "/dholera-sir/dholera-SIR-current-Status",
    destination: "/dholera-updates/blogs/the-top-10-companies-invested-in-dholera-smart-city",
    permanent: true,
  },
  {
    source: "/posts/paradise-dt",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/Dholera",
    destination: "/dholera-sir",
    permanent: true,
  },
  {
    source: "/gallery/siteprogress",
    destination: "/gallery/dholera-sir-progress",
    permanent: true,
  },
  {
    source: "/pages/sitemap",
    destination: "/sitemap.xml",
    permanent: true,
  },
  {
    source: "/pages/dholeraSIR",
    destination: "/dholera-updates/blogs/what-is-dholera-sir-real-estate-investment-benefits",
    permanent: true,
  },
  {
    source: "/pages/about",
    destination: "/about",
    permanent: true,
  },
  {
    source: "/pages/contact",
    destination: "/contact/inquiry",
    permanent: true,
  },
  {
    source: "/DholeraSIR/Dholera-Expressway-Six-Lane",
    destination: "/dholera-sir/ahmedabad-dholera-expressway",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-news/gujarat-government-seeks-rs-40-783-crore-grant-from-centre-for-semiconductor-industry",
    destination: "/dholera-updates/latest-updates/gujarat-government-seeks-rs-40-783-crore-grant-from-centre-for-semiconductor-industry",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-news/semiconductor-leader-tokyo-electron-in-dholera",
    destination: "/dholera-updates/latest-updates/semiconductor-leader-tokyo-electron-in-dholera",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-news/nextgen-8800cr-investment-in-dholera-semiconductor-fab",
    destination: "/dholera-updates/latest-updates/nextgen-8800cr-investment-in-dholera-semiconductor-fab",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-news",
    destination: "/dholera-updates/latest-updates",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-news/dholera-international-airport-latest-news-2025",
    destination: "/dholera-updates/latest-updates/dholera-international-airport-nears-completion",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-updates/india-s-first-semiconductor-fab-construction-begins-in-dholera-gujarat",
    destination: "/dholera-updates/blogs/india-s-first-semiconductor-fab-construction-begins-in-dholera-gujarat",
    permanent: true,
  },
  {
    source: "/dholera-sir/rohm-tata-semiconductor-partnership-in-dholera",
    destination: "/dholera-updates/latest-updates/rohm-tata-semiconductor-partnership-in-dholera",
    permanent: true,
  },
  {
    source: "/dholera-sir/dholera-railway-connectivity-update-jan-2026",
    destination: "/dholera-updates/latest-updates/dholera-railway-connectivity-update-jan-2026",
    permanent: true,
  },
  {
    source: "/dholera-sir/indigenous-100-seater-aircraft-project-dholera-sir",
    destination: "/dholera-updates/latest-updates/indigenous-100-seater-aircraft-project-dholera-sir",
    permanent: true,
  },
  {
    source: "/Dholera-SIR/delhi-mumbai-industrial-corridor-set-to-transform-india-with-usd-100-billion-investment",
    destination: "/dholera-updates/latest-updates/delhi-mumbai-industrial-corridor-set-to-transform-india-with-usd-100-billion-investment",
    permanent: true,
  },
  {
    source: "/dholera-updates/blogs/why-dholera-s-connectivity-makes-it-a-top-real-estate-destination",
    destination: "/dholera-sir/connectivity-makes-dholera-the-next-big-investment-hub",
    permanent: true,
  },
  {
    source: "/dholera-updates/latest-updates/dholera-connectivity-industrial-growth",
    destination: "/dholera-updates/blogs/dholera-connectivity-industrial-growth",
    permanent: true,
  },
  ...retiredRouteRedirects,
];
