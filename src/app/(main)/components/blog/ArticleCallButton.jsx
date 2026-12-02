import { FaPhone } from "react-icons/fa6";
import styles from "./ArticleContactButton.module.css";

export default function ArticleCallButton({ fullWidth = false }) {
  return (
    <div className={`flex justify-center text-center ${fullWidth ? "min-w-0" : "my-6"}`}>
      <a
        href="tel:+919958993549"
        aria-label="Call Dholera Times at +91 99589 93549"
        className={`${styles.button} ${styles.call} inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFA000] px-5 py-2.5 text-lg font-semibold leading-7 text-white no-underline hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000] sm:gap-3 sm:px-6 sm:py-3 sm:text-xl ${fullWidth ? "min-h-14 w-full sm:min-h-16" : "min-h-12 w-56 max-w-full sm:w-64"}`}
      >
        <FaPhone aria-hidden="true" className="h-5 w-5 shrink-0" />
        Call us
      </a>
    </div>
  );
}
