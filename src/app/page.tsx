import Link from "next/link";

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-24 text-center">
      <h1 className="text-5xl font-bold tracking-tight text-neutral-900">
        Be a Doer.
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-lg text-neutral-600">
        Earn doing local jobs for people near you: moving help, yard work,
        cleaning, errands, pet care and more. Pick the jobs you want, work your
        own hours, and get paid.
      </p>
      <div className="mt-8 flex justify-center gap-4">
        <Link
          href="/doer/apply"
          className="rounded-lg bg-neutral-900 px-6 py-3 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Become a Doer
        </Link>
        <Link
          href="/sign-in"
          className="rounded-lg border border-neutral-300 px-6 py-3 text-sm font-medium text-neutral-900 hover:bg-neutral-100"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
