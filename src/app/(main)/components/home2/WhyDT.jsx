import {
  CheckCircle2,
  FileCheck2,
  MapPinned,
  Newspaper,
  RefreshCw,
  SearchCheck,
} from "lucide-react";
import Link from "next/link";
/* ============================================================
   DATA
============================================================ */

const reasons = [
  {
    title: "On Ground Coverage",
    description:
      "Our local team tracks site progress, infrastructure activity and important developments across Dholera.",
    icon: MapPinned,
  },
  {
    title: "Verified Sources",
    description:
      "We use government releases, official authorities, company announcements and other credible sources.",
    icon: SearchCheck,
  },
  {
    title: "Clear Project Status",
    description:
      "We distinguish between operational, under construction, approved, announced and proposed projects.",
    icon: CheckCircle2,
  },
  {
    title: "Dholera Focused Reporting",
    description:
      "Our coverage focuses on Dholera SIR, infrastructure, industries, companies and major development activity.",
    icon: Newspaper,
  },
  {
    title: "Practical Investment Insights",
    description:
      "We explain opportunities with context on location, pricing, documentation, infrastructure and potential risks.",
    icon: FileCheck2,
  },
  {
    title: "Regular Updates & Corrections",
    description:
      "We update our reports as projects progress and correct information when reliable new details become available.",
    icon: RefreshCw,
  },
];

/* ============================================================
   MOBILE ROAD PATH
============================================================ */

const mobileRoadPath = `
  M 8 0
  V 55
  C 8 95 20 110 36 110
  H 64
  C 80 110 92 125 92 165
  V 210
  C 92 250 80 270 64 270
  H 36
  C 20 270 8 290 8 330
  V 370
  C 8 410 20 430 36 430
  H 64
  C 80 430 92 450 92 490
  V 530
  C 92 570 80 590 64 590
  H 36
  C 20 590 8 610 8 650
  V 690
  C 8 730 20 750 36 750
  H 64
  C 80 750 92 770 92 810
  V 850
  C 92 890 80 910 64 910
  H 36
  C 20 910 8 930 8 970
  V 1000
`;

/* ============================================================
   DESKTOP ROAD PATH
============================================================ */

const desktopRoadPath = `
  M 0 90
  H 1080
  C 1145 90 1175 120 1175 180
  V 265
  C 1175 325 1145 350 1080 350
  H 120
  C 55 350 25 380 25 440
  V 560
`;

/* ============================================================
   DESKTOP POSITIONS
============================================================ */

const desktopPositions = [
  "lg:left-[4%] lg:top-[54px]",
  "lg:left-[36%] lg:top-[54px]",
  "lg:left-[68%] lg:top-[54px]",
  "lg:left-[68%] lg:top-[318px]",
  "lg:left-[36%] lg:top-[318px]",
  "lg:left-[4%] lg:top-[318px]",
];

/* ============================================================
   COMPONENT
============================================================ */

export default function WhyDT() {
  return (
    <section
      aria-labelledby="why-follow-dholera-times-heading"
      className="
        relative
        isolate
        overflow-hidden
        bg-white

        px-4
        py-8

        text-black

        selection:bg-brand
        selection:text-white

        min-[414px]:px-5
        sm:px-6
        md:px-8
        lg:px-10
      "
    >
      {/* =====================================================
          LIGHTWEIGHT BACKGROUND

          Replaces large blur-3xl elements.
      ====================================================== */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          inset-0
          -z-10
        "
        style={{
          background: `
            radial-gradient(
              circle at 100% 0%,
              rgb(var(--brand-accent, 255 160 0) / 0.045),
              transparent 28%
            ),
            radial-gradient(
              circle at 0% 100%,
              rgba(0, 0, 0, 0.022),
              transparent 30%
            )
          `,
        }}
      />

      <div className="mx-auto w-full max-w-7xl">
        {/* ===================================================
            SECTION HEADER
        ==================================================== */}

        <header className="max-w-5xl text-left">
          <h2
            id="why-follow-dholera-times-heading"
            className="
              text-[28px]
              font-bold
              leading-[1.15]
              tracking-[-0.03em]
              text-black

              sm:text-[30px]
              md:text-[32px]
              lg:text-[34px]
            "
          >
            Why Follow{" "}
            <span className="text-brand">
              Dholera Times?
            </span>
          </h2>

          <p
            className="
              mt-3
              max-w-4xl

              text-[15px]
              leading-7
              text-black/65

              sm:mt-4
              sm:text-[16px]
            "
          >
            <Link prefetch={false}
              href="/about"
              className="text-blue-600 hover:underline"
            >
              Dholera Times
            </Link>
            {" "}covers Dholera(धोलेरा) Smart City news,
            development updates and investment insights with a
            focus on verified जानकारी, local reporting and
            clear project status.
          </p>
        </header>

        {/* ===================================================
            RESPONSIVE ROAD

            One card structure for mobile + desktop.
        ==================================================== */}

        <div
          className="
            relative

            mx-auto
            mt-7

            flex
            flex-col
            gap-3
            rounded-3xl
            bg-slate-50
            p-3.5
            ring-1
            ring-slate-200/60

            max-w-[720px]

            sm:mt-10
            sm:block
            sm:rounded-none
            sm:bg-transparent
            sm:p-0
            sm:ring-0

            lg:mt-0
            lg:min-h-[575px]
            lg:max-w-none
          "
        >
          {/* =================================================
              MOBILE / TABLET ROAD
          ================================================== */}

          <svg
            aria-hidden="true"
            viewBox="0 0 100 1000"
            preserveAspectRatio="none"
            className="
              pointer-events-none

              absolute
              inset-0

              hidden
              sm:block

              h-full
              w-full

              overflow-visible

              lg:hidden
            "
          >
            <path
              d={mobileRoadPath}
              fill="none"
              stroke="rgba(0,0,0,0.08)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />

            <path
              d={mobileRoadPath}
              fill="none"
              stroke="rgb(var(--brand-accent, 255 160 0) / 0.28)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* =================================================
              DESKTOP ROAD
          ================================================== */}

          <svg
            aria-hidden="true"
            viewBox="0 0 1200 560"
            preserveAspectRatio="none"
            className="
              pointer-events-none

              absolute
              inset-0

              hidden

              h-full
              w-full

              lg:block
            "
          >
            <path
              d={desktopRoadPath}
              fill="none"
              stroke="rgba(0,0,0,0.075)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />

            <path
              d={desktopRoadPath}
              fill="none"
              stroke="rgb(var(--brand-accent, 255 160 0) / 0.25)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* =================================================
              ITEMS

              Only 6 articles exist now.
              Previously mobile + desktop produced duplicates.
          ================================================== */}

          {reasons.map(
            ({ title, description, icon: Icon }, index) => {
              const isRight = index % 2 !== 0;

              return (
                <article
                  key={title}
                  className={`
                    group
                    relative
                    z-10

                    min-h-0

                    before:pointer-events-none
                    before:absolute
                    before:left-[22px]
                    before:top-[22px]
                    before:-bottom-8
                    before:w-px
                    before:bg-brand/25
                    last:before:hidden
                    sm:before:hidden

                    sm:min-h-[168px]

                    lg:absolute
                    lg:min-h-0
                    lg:w-[28%]

                    ${desktopPositions[index]}
                  `}
                >
                  <div
                    className={`
                      grid

                      grid-cols-[44px_minmax(0,1fr)]

                      items-start

                      gap-3

                      sm:min-h-[168px]
                      sm:items-center
                      sm:gap-6

                      lg:block
                      lg:min-h-0

                      ${
                        isRight
                          ? `
                            sm:grid-cols-[minmax(0,1fr)_64px]
                          `
                          : `
                            sm:grid-cols-[64px_minmax(0,1fr)]
                          `
                      }
                    `}
                  >
                    {/* =========================================
                        ICON
                    ========================================== */}

                    <div
                      className={`
                        flex

                        order-1
                        justify-start

                        ${
                          isRight
                            ? "sm:order-2 sm:justify-end"
                            : "sm:order-1 sm:justify-start"
                        }

                        lg:order-none
                        lg:block
                      `}
                    >
                      <span
                        className="
                          relative
                          z-10

                          flex

                          h-11
                          w-11

                          shrink-0

                          items-center
                          justify-center

                          rounded-full

                          border
                          border-brand/25

                          bg-brand/[0.07]

                          text-brand

                          shadow-none

                          transition-transform
                          duration-300
                          ease-out

                          sm:hover:-translate-y-1
                          sm:hover:scale-[1.03]

                          sm:h-16
                          sm:w-16
                          sm:border-[5px]
                          sm:border-white
                          sm:bg-brand
                          sm:text-white
                          sm:shadow-[0_8px_22px_rgb(var(--brand-accent,255_160_0)/0.22)]

                          lg:h-[72px]
                          lg:w-[72px]
                          lg:border-[7px]

                          lg:group-hover:-translate-y-1
                          lg:group-hover:scale-[1.04]

                          xl:h-[78px]
                          xl:w-[78px]

                          motion-reduce:transform-none
                          motion-reduce:transition-none
                        "
                      >
                        <Icon
                          size={27}
                          strokeWidth={1.8}
                          aria-hidden="true"
                          className="h-5 w-5 sm:h-[27px] sm:w-[27px]"
                        />
                      </span>
                    </div>

                    {/* =========================================
                        CONTENT
                    ========================================== */}

                    <div
                      className={`
                        min-w-0
                        order-2

                        rounded-2xl

                        border
                        border-slate-200/70

                        bg-white

                        p-3.5

                        shadow-[0_3px_14px_-8px_rgba(15,23,42,0.16)]

                        transition-[transform,border-color]
                        duration-300
                        ease-out

                        sm:p-5
                        sm:border-black/[0.07]
                        sm:shadow-[0_10px_30px_-24px_rgba(0,0,0,0.22)]

                        ${
                          isRight
                            ? "sm:order-1"
                            : "sm:order-2"
                        }

                        lg:order-none

                        lg:mt-4
                        lg:max-w-[330px]
                        lg:p-4

                        lg:group-hover:-translate-y-0.5
                        lg:group-hover:border-brand/20

                        xl:p-5

                        motion-reduce:transform-none
                        motion-reduce:transition-none
                      `}
                    >
                      <h3
                        className="
                          text-[15px]
                          font-semibold
                          leading-5

                          tracking-[-0.015em]

                          text-slate-900

                          sm:text-[18px]
                          sm:font-bold
                          sm:leading-6
                          sm:text-black

                          lg:text-[17px]

                          xl:text-[18px]
                        "
                      >
                        {title}
                      </h3>

                      <p
                        className="
                          mt-1.5

                          text-[13px]
                          leading-5

                          text-slate-600

                          sm:mt-2
                          sm:text-[15px]
                          sm:leading-7
                          sm:text-black/60

                          lg:text-[13.5px]
                          lg:leading-6

                          xl:text-[14px]
                        "
                      >
                        {description}
                      </p>
                    </div>
                  </div>
                </article>
              );
            },
          )}
        </div>
      </div>
    </section>
  );
}
