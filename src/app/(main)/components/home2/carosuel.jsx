import ResponsiveHeroImage from "../ResponsiveHeroImage";
import hero3 from "@/assets/hero/DT-Home-Banner-Web.webp";
import heroM2 from "@/assets/hero/DT-Home-Banner-Phone2.webp";
import HeroDesktopFormGate from "./HeroDesktopFormGate";
import EventRibbon from "./EventRibbon";


/* RESPONSIVE HERO IMAGE*/

function HeroImage() {
  return (
    <ResponsiveHeroImage
      mobile={heroM2}
      desktop={hero3}
      alt="Dholera Times"
      quality={60}
    />
  );
}

/* HOME HERO*/

export default function HOME2() {
  return (
    <section
      aria-labelledby="home-heading"
      className="relative m-0 flex w-full flex-col overflow-hidden bg-transparent p-0 pt-[72px] min-[480px]:pt-[76px] md:pt-0"
    >
      <h1 id="home-heading" className="sr-only">
        Dholera Smart City News, Updates and Investment Insights
      </h1>
      <EventRibbon />
      {/* HERO BANNER*/}
      <div className="relative m-0 w-full overflow-hidden p-0">
        <HeroImage />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#39252E]/20 via-transparent to-[#39252E]/35 md:hidden"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-[#39252E]/10 via-transparent to-[#742039]/10 md:block"
        />
        {/* Keep the form positioned relative to the banner image. */}
        <HeroDesktopFormGate />
      </div>
    </section>
  );
}
