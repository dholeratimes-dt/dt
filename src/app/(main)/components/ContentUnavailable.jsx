import Link from "next/link";

export default function ContentUnavailable({ page = true }) {
  const Heading = page ? "h1" : "h2";
  return (
    <section role="status" className="mx-auto flex min-h-[45vh] max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
      {page && <meta name="robots" content="noindex, follow" />}
      <Heading className="mb-4 text-2xl font-bold text-gray-900">Content temporarily unavailable</Heading>
      <p className="mb-6 text-gray-600">We’re having trouble loading this content. Please try again later. You can still explore Dholera Times or contact our team.</p>
      <div className="flex flex-wrap justify-center gap-5">
        <Link href="/" className="font-semibold text-[#9e7725] underline">Go to homepage</Link>
        <Link href="/contact/inquiry" className="font-semibold text-[#9e7725] underline">Contact our team</Link>
      </div>
    </section>
  );
}
