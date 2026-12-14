"use client";
// Error state for a product page (e.g. an invalid content file in dev, which shows the zod message).
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

export default function ProductError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-5 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-berry-soft text-berry">
        <Icon name="drop" size={30} />
      </span>
      <h1 className="mt-5 text-3xl sm:text-4xl">We spilled something</h1>
      <p className="mt-3 text-roast">This page couldn&apos;t load. Please try again in a moment.</p>
      {process.env.NODE_ENV !== "production" && (
        <pre className="mt-5 max-w-full overflow-x-auto whitespace-pre-wrap rounded-2xl border border-hairline bg-foam p-4 text-left text-sm text-roast">{error.message}</pre>
      )}
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-primary" onClick={reset}>
          <Icon name="refresh" size={20} /> Try again
        </button>
        <Link href="/" className="btn btn-secondary">
          Back to shop
        </Link>
      </div>
    </main>
  );
}
