import sitemap from "../sitemap.js";

export const revalidate = 60;

const BASE_URL = "https://www.dholeratimes.com";

const STATIC_TITLES = {
  "/": "Dholera Times",
  "/about": "About Dholera Times",
  "/contact/inquiry": "Contact Dholera Times",
  "/gallery/dholera-sir-progress": "Dholera SIR Progress Gallery",
  "/dholera-updates/blogs": "Dholera Blogs",
  "/legal-document": "Dholera Land Legal Documents",
  "/dholera-updates/latest-updates": "Dholera Latest News and Updates",
  "/dholera-sir": "Dholera Special Investment Region",
  "/nri-investment-guide-dholera": "Dholera NRI Investment Guide",
  "/copyright": "Copyright Policy",
  "/policies/privacy": "Privacy Policy",
  "/policies/termsandconditions": "Terms and Conditions",
};

const SECTIONS = [
  { title: "Dholera Times", matches: (path) => path === "/" },
  {
    title: "Blogs",
    matches: (path) => path.startsWith("/dholera-updates/blogs"),
  },
  {
    title: "News and Updates",
    matches: (path) => path.startsWith("/dholera-updates/latest-updates"),
  },
  {
    title: "Dholera SIR and Infrastructure",
    matches: (path) => path.startsWith("/dholera-sir"),
  },
  {
    title: "Events",
    matches: (path) => path.startsWith("/register/"),
  },
  {
    title: "Legal Documents",
    matches: (path) => path.startsWith("/legal-document")
      || path.startsWith("/policies/")
      || path === "/copyright",
  },
  {
    title: "Guides and Resources",
    matches: (path) => path === "/nri-investment-guide-dholera",
  },
  { title: "Other Pages", matches: () => true },
];

function titleFromPath(pathname) {
  if (STATIC_TITLES[pathname]) return STATIC_TITLES[pathname];

  const slug = pathname.split("/").filter(Boolean).pop() || "";
  return decodeURIComponent(slug)
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatLlmsText(pages) {
  const groups = new Map(SECTIONS.map(({ title }) => [title, []]));

  for (const page of pages) {
    const url = new URL(page.url, BASE_URL);
    const section = SECTIONS.find(({ matches }) => matches(url.pathname));
    groups.get(section.title).push(`- [${titleFromPath(url.pathname)}](${url.href})`);
  }

  const lines = [
    "# Dholera Times",
    "",
    "> Dholera Times covers Dholera Smart City news, infrastructure progress,",
    "> investment guides, legal documents, and updates from Dholera SIR.",
    "",
    "This file lists the site's canonical, indexable pages. It is generated from",
    "the XML sitemap and refreshed every 60 seconds.",
    "",
  ];

  for (const { title } of SECTIONS) {
    const entries = groups.get(title);
    if (entries.length === 0) continue;

    lines.push(`## ${title}`, "", ...entries, "");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

export async function GET() {
  const pages = await sitemap();

  return new Response(formatLlmsText(pages), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
