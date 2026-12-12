import { Minus, Plus } from "lucide-react";

// Native disclosure controls keep the FAQ interactive before hydration and
// avoid shipping an accordion, its state, and its icons as homepage JavaScript.
export default function CommonFAQ({ faqItems = [], id = "common-faq" }) {
  if (!faqItems.length) return null;

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="w-full bg-white px-4 py-8 text-black selection:bg-brand selection:text-white min-[414px]:px-5 sm:px-6 sm:py-10 md:px-8 md:py-10 lg:px-10 lg:py-10"
    >
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 md:grid-cols-[minmax(220px,0.6fr)_minmax(0,1.4fr)] md:items-start md:gap-8 lg:grid-cols-[minmax(280px,0.62fr)_minmax(0,1.38fr)] lg:gap-12 xl:grid-cols-[minmax(310px,0.65fr)_minmax(0,1.35fr)] xl:gap-16">
        <div className="min-w-0 md:sticky md:top-24 md:self-start">
          <h2
            id={`${id}-heading`}
            className="whitespace-nowrap text-[28px] font-bold leading-[1.12] tracking-[-0.03em] text-black sm:text-[30px] md:text-[32px] lg:text-[38px] lg:leading-[1.15] xl:text-[40px]"
          >
            FAQ<span className="text-brand">s</span>
          </h2>
        </div>

        <div className="min-w-0">
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_12px_30px_rgba(0,0,0,0.045)]">
            {faqItems.map(({ question, answer }, index) => (
              <details
                key={`${question}-${index}`}
                name={id}
                className="group/faq relative border-b border-black/10 bg-white transition-colors duration-200 last:border-b-0 open:bg-brand/[0.018] hover:bg-black/[0.018] motion-reduce:transition-none"
              >
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 top-0 w-[3px] scale-y-0 bg-brand transition-transform duration-300 ease-out group-open/faq:scale-y-100 motion-reduce:transition-none"
                />
                <summary
                  id={`${id}-question-${index}`}
                  className="group flex w-full cursor-pointer list-none items-center justify-between gap-4 px-4 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand min-[414px]:px-5 sm:min-h-[78px] sm:px-6 sm:py-5 md:min-h-[82px] md:px-7 lg:min-h-[84px] lg:px-8 lg:py-[22px] [&::-webkit-details-marker]:hidden"
                >
                  <h3 className="min-w-0 pr-2 text-[15.5px] font-semibold leading-[24px] tracking-[-0.01em] text-black/75 transition-colors duration-200 group-hover:text-black group-open/faq:text-black sm:text-[16px] sm:leading-[25px] md:text-[16.5px] lg:text-[17px] lg:leading-[27px]">
                    {question}
                  </h3>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand/20 bg-brand/5 text-brand transition-[background-color,border-color,color,transform] duration-200 group-hover:border-brand/40 group-hover:bg-brand/10 group-open/faq:border-brand group-open/faq:bg-brand group-open/faq:text-white sm:h-10 sm:w-10 motion-reduce:transition-none">
                    <Minus size={18} strokeWidth={1.9} aria-hidden="true" className="hidden group-open/faq:block" />
                    <Plus size={18} strokeWidth={1.9} aria-hidden="true" className="group-open/faq:hidden" />
                  </span>
                </summary>
                <div
                  role="region"
                  aria-labelledby={`${id}-question-${index}`}
                  className="px-4 pb-5 min-[414px]:px-5 sm:px-6 sm:pb-6 md:px-7 lg:px-8 lg:pb-7"
                >
                  <div className="border-t border-black/10 pt-4 sm:pt-5">
                    <p className="max-w-[850px] text-[15px] font-normal leading-[26px] text-black/65 sm:text-[16px] sm:leading-7">
                      {answer}
                    </p>
                  </div>
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
