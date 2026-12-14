// Skeleton shown while a product page streams in (same layout as the hero, so nothing jumps when it arrives).
export default function Loading() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 pt-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14" aria-busy="true" aria-label="Loading product">
      <div className="skeleton aspect-[400/440] w-full rounded-[28px]" />
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="skeleton h-7 w-24 rounded-full" />
          <div className="skeleton h-7 w-28 rounded-full" />
        </div>
        <div className="skeleton h-10 w-4/5" />
        <div className="skeleton h-6 w-1/3" />
        <div className="skeleton h-5 w-1/2" />
        <div className="skeleton h-12 w-2/3" />
        <div className="skeleton h-12 w-full rounded-full" />
        <div className="skeleton h-12 w-full rounded-full" />
      </div>
    </div>
  );
}
