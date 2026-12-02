import ArticleCallButton from "./ArticleCallButton";
import ArticleWhatsAppButton from "./ArticleWhatsAppButton";

export default function ArticleContactPanel() {
  return (
    <section
      aria-label="Contact Dholera Times"
      className="my-8 rounded-2xl border border-gray-200 bg-[#fffaf0] p-4 shadow-sm sm:p-6"
    >
      <p className="text-center text-xl font-bold leading-tight text-gray-900 sm:text-2xl">
        Have questions about Dholera?
      </p>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <ArticleWhatsAppButton fullWidth label="Talk to an Expert" />
        <ArticleCallButton fullWidth />
      </div>
    </section>
  );
}
