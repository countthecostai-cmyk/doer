import Link from "next/link";
import { getOpenJobCount } from "@/lib/open-jobs";
import { SHOWCASE_TILES, unsplashUrl } from "@/lib/showcase";

export const revalidate = 60; // the open-jobs count refreshes every minute

const HERO = {
  photo: "photo-1676630656246-3047520adfdf",
  alt: "A worker fixing something on a wall with a screwdriver",
};

export default async function Home() {
  const openJobs = await getOpenJobCount();

  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-12 pt-10 md:grid-cols-2 md:pt-16">
        <div className="animate-fade-up">
          {openJobs !== null && openJobs > 0 && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-800 shadow-sm ring-1 ring-neutral-200">
              <span className="live-dot inline-block h-2 w-2 rounded-full bg-emerald-500 text-emerald-500" aria-hidden="true" />
              {openJobs} open {openJobs === 1 ? "job" : "jobs"} right now
            </p>
          )}
          <h1 className="font-[family-name:var(--font-brand)] text-5xl font-extrabold leading-[1.05] tracking-tight text-ink md:text-6xl">
            Be a Doer<span className="text-cobalt">.</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-neutral-600">
            Earn doing local jobs for people near you: moving help, yard work,
            cleaning, errands, pet care and more. Pick the jobs you want, work your
            own hours, and get paid.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/doer/apply"
              className="rounded-xl bg-cobalt px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-cobalt/25 transition hover:-translate-y-0.5 hover:bg-cobalt-dark"
            >
              Become a Doer
            </Link>
            <Link
              href="/sign-in"
              className="rounded-xl border border-neutral-300 bg-white px-6 py-3.5 text-sm font-semibold text-neutral-900 transition hover:-translate-y-0.5 hover:border-neutral-400"
            >
              Sign in
            </Link>
          </div>
        </div>
        <div className="relative animate-fade-up [animation-delay:120ms]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={unsplashUrl(HERO.photo, 1200)}
            alt={HERO.alt}
            className="aspect-[4/3] w-full rounded-3xl object-cover shadow-xl"
            fetchPriority="high"
          />
          <div className="absolute -bottom-5 left-5 rounded-2xl bg-ink px-4 py-3 text-white shadow-lg">
            <p className="text-xs text-white/70">Paid out through Stripe</p>
            <p className="text-sm font-semibold">once each job is done<span className="text-brand-amber">.</span></p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-14 pt-8" aria-labelledby="jobs-heading">
        <h2 id="jobs-heading" className="mb-5 text-2xl font-bold tracking-tight text-ink">
          Jobs you can pick up
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {SHOWCASE_TILES.map((tile, i) => (
            <li
              key={tile.taskTypeSlug}
              className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-neutral-200 shadow-sm ring-1 ring-black/5 animate-fade-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={unsplashUrl(tile.photo, 640)}
                alt={tile.alt}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                <p className="text-base font-bold text-white sm:text-lg">{tile.label}</p>
                <p className="hidden text-xs text-white/85 sm:block">{tile.blurb}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-neutral-200 bg-white">
        <ol className="mx-auto grid max-w-6xl gap-4 px-6 py-12 md:grid-cols-3">
          {[
            ["Apply once", "Tell us about yourself and get approved."],
            ["Pick your jobs", "Browse open jobs nearby and take the ones you want."],
            ["Get paid", "Finish the job and your payout is on its way."],
          ].map(([title, body], i) => (
            <li key={title} className="rounded-2xl bg-neutral-50 p-5 ring-1 ring-neutral-200">
              <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-cobalt text-sm font-bold text-white">
                {i + 1}
              </span>
              <p className="font-semibold text-neutral-900">{title}</p>
              <p className="mt-1 text-sm text-neutral-600">{body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
