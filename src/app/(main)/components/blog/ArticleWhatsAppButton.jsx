import { FaWhatsapp } from "react-icons/fa6";
import styles from "./ArticleContactButton.module.css";

export default function ArticleWhatsAppButton({
  fullWidth = false,
  label = "Talk to an Expert",
}) {
  return (
    <div className={`flex justify-center text-center ${fullWidth ? "min-w-0" : "my-6"}`}>
      <a
        href="https://wa.me/919958993549"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Dholera Times on WhatsApp at +91 99589 93549"
        className={`${styles.button} ${styles.whatsapp} inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-2.5 text-lg font-semibold leading-7 text-white no-underline hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] sm:gap-3 sm:px-6 sm:py-3 sm:text-xl ${fullWidth ? "min-h-14 w-full sm:min-h-16" : "min-h-12"}`}
      >
        <FaWhatsapp aria-hidden="true" className="h-6 w-6 shrink-0" />
        {label}
      </a>
    </div>
  );
}
