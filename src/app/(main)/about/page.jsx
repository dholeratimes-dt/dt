
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileText,
  MapPin,
  Newspaper,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  Factory,
  FileCheck,
} from "lucide-react";

import hero from "@/assets/AboutUsHero.webp";
import heroMobile from "@/assets/DTAboutUsPhoneView.webp";
import ConnectedFocusGraphic from "./connect";
import CommonFAQ from "../components/Common/Faq";
import ResponsiveHeroImage from "../components/ResponsiveHeroImage";

// SEO Metadata
export const metadata = {
  title: {
    absolute: "About Dholera Times | Dholera Smart City News & Insights",
  },
  description:
    "Learn about Dholera Times, a Dholera-focused platform covering Dholera Smart City news, development updates, infrastructure, industries and investment insights.",
  keywords: [
    "Dholera Times",
    "Dholera Smart City news",
    "Dholera news",
    "Dholera latest updates",
    "Dholera SIR updates",
    "Dholera development",
    "Dholera investment insights",
  ],
  alternates: {
    canonical: "https://www.dholeratimes.com/about",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "About Dholera Times | Dholera Smart City News & Insights",
    description:
      "Learn about Dholera Times, a Dholera-focused platform covering Dholera Smart City news, development updates, infrastructure, industries and investment insights.",
    url: "https://www.dholeratimes.com/about",
    siteName: "Dholera Times",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "About Dholera Times | Dholera Smart City News & Insights",
    description:
      "Learn about Dholera Times, a Dholera-focused platform covering Dholera Smart City news, development updates, infrastructure, industries and investment insights.",
  },
};

// Page Data
const focusItems = [
  { title: "Focused on Dholera", icon: MapPin },
  { title: "On Ground Team", icon: Users },
  { title: "Source Backed Information", icon: ShieldCheck },
  { title: "Investment Insights", icon: TrendingUp },
  { title: "Residential Plot", icon: Building2 },
  { title: "End-to-End Buyer Support", icon: CheckCircle2 },
];

const whatWeDoItems = [
  {
    title: "Dholera News & Updates",
    description:
      "Latest news, government announcements and development progress across Dholera Special Investment Region (Dholera SIR).",
    icon: Newspaper,
  },
  {
    title: "Infrastructure Development",
    description:
      "Updates on Dholera International Airport, Ahmedabad-Dholera Expressway, railway connectivity and major infrastructure projects.",
    icon: Building2,
  },
  {
    title: "Industries & Companies",
    description:
      "News about semiconductor projects, manufacturing industries and companies investing in Dholera.",
    icon: Factory,
  },
  {
    title: "Real Estate & Investment Guide",
    description:
      "Information on property trends, land prices, investment opportunities, locations and potential risks.",
    icon: TrendingUp,
  },
  {
    title: "Legal Documents & NRI Guidance",
    description:
      "Easy to understand guides on property documents, land verification and investment considerations for Indian and NRI buyers.",
    icon: FileCheck,
  },
];
const whyFollowItems = [
  {
    title: "Local Knowledge",
    description:
      "In depth understanding of Dholera SIR, its infrastructure, industries and real estate developments.",
  },
  {
    title: "On Ground Team",
    description:
      "First hand insights and development updates from our team present in Dholera.",
  },
  {
    title: "Credible Information Sources",
    description:
      "News and updates based on official government announcements, company releases and other reliable sources.",
  },
  {
    title: "Real Development Updates",
    description:
      "Clear information about proposed, ongoing and completed projects.",
  },
];

const investItems = [
  {
    title: "Local Dholera Knowledge",
    description:
      "Our focus on Dholera gives our team practical knowledge of locations, projects, infrastructure and ongoing development.",
    icon: MapPin,
  },
  {
    title: "On Ground Team",
    description:
      "Our local presence helps buyers understand the actual project location and surrounding development instead of relying only on brochures.",
    icon: Users,
  },
  {
    title: "Multiple Plot Options",
    description:
      "Compare residential plot options based on location, size, price and individual requirements.",
    icon: Building2,
  },
  {
    title: "Documentation Support",
    description:
      "We help buyers understand relevant project and property documentation before proceeding.",
    icon: FileText,
  },
  {
    title: "Site Visit Assistance",
    description:
      "Visit shortlisted projects and understand the location before making your property decision.",
    icon: MapPin,
  },
  {
    title: "End-to-End Buyer Support",
    description:
      "Our team assists through the selection, documentation and purchase process.",
    icon: CheckCircle2,
  },
];

const faqItems = [
  {
    question: "What is Dholera Times?",
    answer:
      "Dholera Times is an online information platform providing Dholera Smart City news, development updates, real estate insights and investment guides.",
  },
  {
    question: "Is Dholera Times a reliable source for Dholera news?",
    answer:
      "Yes, Dholera Times aims to provide accurate and up to date information through official government announcements, credible news sources, local knowledge and on ground insights.",
  },
  {
    question: "What types of updates does Dholera Times cover?",
    answer:
      "Dholera Times covers Dholera SIR development, Dholera International Airport, Ahmedabad-Dholera Expressway, semiconductor projects, industrial investments and real estate developments.",
  },
  {
    question: "Does Dholera Times provide investment guidance?",
    answer:
      "Yes, Dholera Times provides informational guides on property investment, land prices, location selection, legal documents and investment risks to help readers make informed decisions.",
  },
];
// FAQ Schema
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: {
      "@type": "Answer",
      text: answer,
    },
  })),
};

// Section Heading
function SectionHeading({ title, accent, description, center = false }) {
  return (
    <header className={center ? "mx-auto max-w-4xl text-center" : "max-w-4xl"}>
      <h2 className="text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-black sm:text-[32px] md:text-[36px] lg:text-[40px]">
        {title}{" "}
        {accent && <span className="text-[#FFA000]">{accent}</span>}
      </h2>
      {description && (
        <p className="mt-4 text-[15px] leading-7 text-black/65 sm:text-[16px] md:text-[17px]">
          {description}
        </p>
      )}
    </header>
  );
}

// Main Page
export default function AboutPage() {
  return (
    <>
      {/* FAQ Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <main className="overflow-hidden bg-white text-black selection:bg-[#FFA000] selection:text-white">
        {/* Top Banner */}
        <section
          aria-label="About Dholera Times"
          className="relative w-full overflow-hidden bg-white"
        >
          <ResponsiveHeroImage
            mobile={heroMobile}
            desktop={hero}
            alt="About Dholera Times"
            quality={95}
            className="block h-auto w-full max-w-none object-contain"
          />
        </section>

        {/* About Hero */}
        <section className="relative overflow-hidden bg-white px-4 pt-8 pb-2 min-[414px]:px-5 sm:px-6 sm:py-14 md:px-8 md:py-12 lg:px-10 lg:pt-10 lg:pb-2">
          <div className="relative z-10 mx-auto w-full max-w-7xl">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.02fr)_minmax(470px,0.98fr)] lg:items-center lg:gap-14 xl:grid-cols-[minmax(0,1.05fr)_minmax(520px,0.95fr)] xl:gap-20">
              {/* Left Content */}
              <div className="max-w-4xl">
                <h1 className="text-[38px] font-bold leading-[1.05] tracking-[-0.045em] text-black min-[414px]:text-[42px] sm:text-[48px] md:text-[56px] lg:text-[58px] xl:text-[64px]">
                  About <span className="text-[#FFA000]">Dholera Times</span>
                </h1>
                  <p className="mt-6 max-w-3xl text-[16px] leading-8 text-black/65 sm:text-[17px] lg:text-[18px] lg:leading-8">
                    <Link
                      href="/contact/inquiry"
                      className="text-blue-600 hover:underline"
                    >
                      Dholera Times
                    </Link>
                    {" "}brings you the{" "}
                    <Link
                      href="/dholera-updates/latest-updates"
                      className="text-blue-600 hover:underline"
                    >
                      latest Dholera news
                    </Link>
                    , infrastructure updates, industrial developments, real estate
                    insights and investment guides in one place. Our aim is to help
                    readers, investors and property buyers understand Dholera's
                    development and make informed decisions.
                  </p>
              </div>

              {/* Right Infographic */}
              <div className="relative mx-auto w-full max-w-[620px] lg:ml-auto lg:mr-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[82%] w-[88%] -translate-x-1/2 -translate-y-1/2 bg-[#FFA000]/[0.025] blur-[70px]"
                />
                <ConnectedFocusGraphic />
              </div>
            </div>
          </div>
        </section>

        {/* What We Do */}
        <section className="bg-black/[0.025] px-4 py-8 min-[414px]:px-5 sm:px-6 sm:py-14 md:px-8 md:py-10 lg:px-10 lg:py-10">
          <div className="mx-auto w-full max-w-7xl">
            <SectionHeading
              title="What"
              accent="We Cover"
            />

            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
              {whatWeDoItems.map(({ title, description, icon: Icon }, index) => (
                <article
                  key={title}
                  className={`group relative overflow-hidden rounded-[22px] border border-black/10 bg-white p-5 shadow-[0_14px_40px_-34px_rgba(0,0,0,0.3)] transition-[border-color,box-shadow,transform] duration-300 md:hover:-translate-y-1 md:hover:border-[#FFA000]/30 md:hover:shadow-[0_22px_50px_-35px_rgba(0,0,0,0.38)] sm:p-6 ${
                    index < 3 ? "lg:col-span-2" : "lg:col-span-3"
                  } motion-reduce:transform-none`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-[#FFA000] transition-transform duration-300 group-hover:scale-x-100"
                  />
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFA000]/10">
                    <Icon
                      aria-hidden="true"
                      className="h-5 w-5 stroke-[#FFA000]"
                      strokeWidth={2}
                    />
                  </span>
                  <h3 className="mt-5 text-[18px] font-bold leading-6 tracking-[-0.015em] text-black sm:text-[19px]">
                    {title}
                  </h3>
                  <p className="mt-3 text-[14px] leading-6 text-black/60 sm:text-[15px] sm:leading-7">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Mission / Vision */}
        <div className="bg-white px-4 py-8 min-[414px]:px-5 sm:px-6 sm:py-12 md:px-8 md:py-14 lg:px-10 lg:py-12">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
            {/* Mission */}
            <article className="relative overflow-hidden rounded-[24px] border border-black/10 bg-white p-6 shadow-[0_18px_52px_-40px_rgba(0,0,0,0.4)] sm:p-8 lg:p-10">
              <div className="flex items-center gap-4 sm:gap-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FFA000]/10 bg-[#FFA000]/10">
                  <Target
                    aria-hidden="true"
                    className="h-5 w-5 stroke-[#FFA000]"
                    strokeWidth={2}
                  />
                </span>
                <h2 className="min-w-0 text-[26px] font-bold leading-[1.2] tracking-[-0.03em] text-black sm:text-[30px] lg:text-[32px]">
                  Our <span className="text-[#FFA000]">Mission</span>
                </h2>
              </div>
              <div aria-hidden="true" className="my-6 h-px w-full bg-black/10" />
              <p className="text-[15px] font-normal leading-7 text-black/65 sm:text-[16px] sm:leading-8">
                To make Dholera easier to understand, explore and invest in by
                bringing together reliable information, on-ground updates and
                property opportunities on one dedicated platform.
              </p>
            </article>

            {/* Vision */}
            <article className="relative overflow-hidden rounded-[24px] border border-black/10 bg-white p-6 shadow-[0_18px_52px_-40px_rgba(0,0,0,0.4)] sm:p-8 lg:p-10">
              <div className="flex items-center gap-4 sm:gap-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FFA000]/10 bg-[#FFA000]/10">
                  <Eye
                    aria-hidden="true"
                    className="h-5 w-5 stroke-[#FFA000]"
                    strokeWidth={2}
                  />
                </span>
                <h2 className="min-w-0 text-[26px] font-bold leading-[1.2] tracking-[-0.03em] text-black sm:text-[30px] lg:text-[32px]">
                  Our <span className="text-[#FFA000]">Vision</span>
                </h2>
              </div>
              <div aria-hidden="true" className="my-6 h-px w-full bg-black/10" />
              <p className="text-[15px] font-normal leading-7 text-black/65 sm:text-[16px] sm:leading-8">
                To build Dholera Times into a leading destination for anyone
                researching Dholera Smart City, Dholera SIR, investment
                opportunities or residential property in the Dholera region.
              </p>
            </article>
          </div>
        </div>

        {/* Why Follow Dholera Times */}
        <section
          aria-labelledby="why-follow-heading"
          className="w-full bg-black/[0.025] px-4 py-8 min-[414px]:px-5 sm:px-6 sm:py-10 md:px-8 md:py-10 lg:px-10 lg:py-10"
        >
          <div className="mx-auto w-full max-w-7xl">
            <div className="grid grid-cols-1 gap-7 md:grid-cols-[minmax(220px,0.72fr)_minmax(0,1.28fr)] md:items-start md:gap-10 lg:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.25fr)] lg:gap-12 xl:grid-cols-[minmax(310px,0.78fr)_minmax(0,1.22fr)] xl:gap-14">
              {/* Left Content */}
              <div className="w-full md:flex md:h-full md:items-center">
                <div className="text-left">
                  <h2
                    id="why-follow-heading"
                    className="max-w-[440px] text-left text-[28px] font-bold leading-[1.15] tracking-[-0.035em] text-black min-[414px]:text-[29px] sm:text-[32px] md:text-[34px] lg:text-[38px]"
                  >
                    Why Follow <span className="text-[#FFA000]">Dholera Times</span>{" "}
                    for Dholera News?
                  </h2>
                </div>
              </div>

              {/* Why Follow Accordion */}
              <div className="min-w-0 border-t border-black/10">
                {whyFollowItems.map(({ title, description }) => (
                  <details
                    key={title}
                    name="why-follow-dholera-times"
                    className="group border-b border-black/10"
                  >
                    <summary className="cursor-pointer list-none rounded-lg py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFA000] focus-visible:ring-offset-4 sm:py-5 lg:py-[22px] [&::-webkit-details-marker]:hidden">
                      <h3 className="grid grid-cols-[36px_minmax(0,1fr)_20px] items-center gap-4 sm:grid-cols-[40px_minmax(0,1fr)_20px] sm:gap-5 lg:grid-cols-[44px_minmax(0,1fr)_20px]">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFA000]/5 text-[#FFA000] transition-colors duration-200 group-hover:bg-[#FFA000]/10 group-open:bg-[#FFA000]/10 sm:h-10 sm:w-10 motion-reduce:transition-none">
                          <CheckCircle2
                            aria-hidden="true"
                            strokeWidth={1.9}
                            className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px]"
                          />
                        </span>
                        <span className="min-w-0 text-[15px] font-semibold leading-6 tracking-[-0.012em] text-black/75 transition-colors duration-200 group-hover:text-black group-open:text-black sm:text-[16px] sm:leading-7 lg:text-[17px] motion-reduce:transition-none">
                          {title}
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          strokeWidth={1.9}
                          className="h-5 w-5 text-[#FFA000] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                        />
                      </h3>
                    </summary>
                    <p className="pb-5 pl-[52px] pr-2 text-[15px] leading-7 text-black/65 sm:pb-6 sm:pl-[60px] sm:pr-10 sm:text-[16px] lg:pl-16">
                      {description}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <CommonFAQ faqItems={faqItems} />
      </main>
    </>
  );
}
