import Link from "next/link";
import { getOpenJobCount } from "@/lib/open-jobs";
import { SHOWCASE_TILES, unsplashUrl } from "@/lib/showcase";

export const revalidate = 60; // the open-jobs count refreshes every minute

const HERO = {
  photo: "photo-1676630656246-3047520adfdf",
  alt: "A worker fixing something on a wall with a screwdriver",
};

const STEPS = [
  ["Apply once", "Tell us about yourself and get approved."],
  ["Pick your jobs", "Browse open jobs nearby and take the ones you want."],
  ["Get paid", "Finish the job and your payout is on its way through Stripe."],
];

export default async function Home() {
  const openJobs = await getOpenJobCount();

  return (
    <div>
      {/* Hero: one job — become a Doer. */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-12 md:grid-cols-[1.1fr_1fr] md:pt-20">
        <div>
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-ink md:text-5xl">
            Earn doing local jobs.
          </h1>
          <p className="mt-4 max-w-md text-base text-neutral-600">
            Moving help, yard work, cleaning, errands and more. Pick the jobs you want, work your own
            hours, and get paid once each job is done.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/doer/apply"
              className="rounded-xl bg-cobalt px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-cobalt-dark"
            >
              Become a Doer
            </Link>
            <Link href="/sign-in" className="rounded-xl px-4 py-3.5 text-base font-semibold text-ink hover:text-cobalt">
              Sign in
            </Link>
          </div>
          {openJobs !== null && openJobs > 0 && (
            <p className="mt-6 flex items-center gap-2 text-sm text-neutral-500">
              <span className="inline-block h-2 w-2 rounded-full bg-cobalt" aria-hidden="true" />
              {openJobs} open {openJobs === 1 ? "job" : "jobs"} right now
            </p>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={unsplashUrl(HERO.photo, 1200)}
          alt={HERO.alt}
          className="hidden aspect-[4/3] w-full rounded-2xl object-cover md:block"
          fetchPriority="high"
        />
      </section>

      {/* How it works */}
      <section className="border-y border-neutral-200 bg-white" aria-labelledby="how-heading">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h2 id="how-heading" className="sr-only">
            How it works
          </h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title}>
                <p className="text-sm font-semibold text-cobalt">Step {i + 1}</p>
                <p className="mt-1 text-base font-semibold text-ink">{title}</p>
                <p className="mt-1 text-sm text-neutral-600">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Jobs */}
      <section className="mx-auto max-w-6xl px-6 py-16" aria-labelledby="jobs-heading">
        <h2 id="jobs-heading" className="text-2xl font-semibold tracking-tight text-ink">
          Jobs you can pick up
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">
          {SHOWCASE_TILES.map((tile) => (
            <li key={tile.taskTypeSlug}>
              <div className="overflow-hidden rounded-xl bg-neutral-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={unsplashUrl(tile.photo, 640)}
                  alt={tile.alt}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <p className="mt-2.5 text-base font-semibold text-ink">{tile.label}</p>
              <p className="text-sm text-neutral-500">{tile.blurb}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
