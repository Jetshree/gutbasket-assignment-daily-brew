import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Icon } from "@/components/ui/Icon";

export default function ProductNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-5 py-20 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent-ink">
          <Icon name="cup" size={32} />
        </span>
        <h1 className="mt-5 text-3xl sm:text-4xl">This brew isn&apos;t on the menu</h1>
        <p className="mt-3 text-roast">We couldn&apos;t find that product. It may have been renamed or retired.</p>
        <Link href="/" className="btn btn-primary mt-7">
          See all cold brews <Icon name="arrowRight" size={20} />
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
