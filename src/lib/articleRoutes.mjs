// These published articles changed section. Keep their old URLs and CMS links
// pointed at the confirmed article, rather than an empty page or a listing.
const movedToNews = [
  "66-hectare-for-tata-semiconductor-sez-in-dholera",
  "gujarat-first-data-centre-policy-2026",
  "indigenous-100-seater-aircraft-project-dholera-sir",
  "adani-microsoft-ai-infrastructure-project-dholera",
  "htl-japan-facility-tata-fab-dholera",
  "nox-air-products-semiconductor-gas-hub-dholera-launch",
];

const movedToBlogs = [
  "ahmedabad-dholera-expressway-investment-corridor",
  "dholera-sir-pm-modi-planned-smart-city-india",
  "dholera-times-trusted-source-for-dholera-news",
  "dicdl-role-in-dholera-smart-city-development",
  "inside-vs-outside-dholera-sir-investment-guide",
  "solar-park-development-in-dholera",
  "the-top-10-companies-invested-in-dholera-smart-city",
  "why-investors-hesitate-buy-plots-dholera-smart-city",
  "buying-plot-in-dholera-smart-city-for-first-time-buyers",
  "choose-trusted-developer-dholera-smart-city",
  "dholera-international-airport-impact-gujarat-global-reach",
  "dholera-plot-prices-rising-invest-now-or-wait",
  "dholera-plot-vs-flat-which-is-better-investment",
  "dholera-site-visit-with-dholera-times",
  "dholera-smart-city-global-manufacturing",
  "dholera-smart-city-mega-infrastructure-projects",
  "dholera-times-trusted-developer-in-dholera",
  "is-it-safe-to-buy-plots-near-dholera-airport",
  "cheap-dholera-plots-vs-developed-plots",
  "dholera-investment-worth-investor-event",
  "dholera-investor-event-is-coming-to-gurgaon",
];

const blogs = "/dholera-updates/blogs";
const news = "/dholera-updates/latest-updates";

export const articleRouteRedirects = [
  ...movedToNews.map((slug) => ({ source: `${blogs}/${slug}`, destination: `${news}/${slug}`, permanent: true })),
  ...movedToBlogs.map((slug) => ({ source: `${news}/${slug}`, destination: `${blogs}/${slug}`, permanent: true })),
];

export function getArticleRouteDestination(pathname) {
  const path = pathname.replace(/\/+$/, "").toLowerCase();
  return articleRouteRedirects.find(({ source }) => source === path)?.destination;
}
