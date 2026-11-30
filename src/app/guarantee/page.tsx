import Link from "next/link";

export const metadata = {
  title: "Get paid through Done",
  description: "Why every Doer job should be booked and paid through Done.",
};

// Policy wording, not insurance. The Doer agreement controls if anything
// here ever differs.
const POINTS = [
  {
    title: "You're never chasing money",
    body: "Done collects payment from the customer and sends your payout to your bank through Stripe. Tips go to you in full.",
  },
  {
    title: "Your work builds your record",
    body: "Ratings, badges and priority access only grow from jobs paid through Done. Trusted and Top Doers see new jobs before anyone else.",
  },
  {
    title: "Regulars come back to you",
    body: "Customers can rebook you in one tap. Their job is offered to you first, and they pay a lower service fee, so staying on Done costs them less.",
  },
  {
    title: "We back you up",
    body: "Support, help with disputes and the Done Guarantee for customers all apply only to jobs booked and paid through Done.",
  },
];

export default function DoerGuaranteePage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="mb-3 text-3xl font-semibold">Get paid through Done, every time</h1>
      <p className="mb-8 text-neutral-600">
        Every job you take from Done is booked and paid in the app. Here&apos;s what that gets you.
      </p>
      <ul className="mb-8 space-y-3">
        {POINTS.map((p) => (
          <li key={p.title} className="rounded-lg border border-neutral-200 bg-white p-4">
            <p className="font-medium">{p.title}</p>
            <p className="mt-1 text-sm text-neutral-600">{p.body}</p>
          </li>
        ))}
      </ul>
      <h2 className="mb-2 text-lg font-medium">Keeping it on Done</h2>
      <p className="mb-8 text-sm text-neutral-600">
        Asking a customer to pay in cash or by Venmo, Cash App, Zelle or any other app, or to book
        you outside Done, breaks the Doer agreement. Chat hides phone numbers, emails and payment
        handles for the same reason. Jobs paid outside Done get no payout protection or support and
        don&apos;t count toward your rating.
      </p>
      <Link
        href="/pool"
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
      >
        Browse the job pool
      </Link>
      <p className="mt-8 text-xs text-neutral-500">
        This page sums up our policy in plain words. The Doer agreement controls if anything here
        differs.
      </p>
    </div>
  );
}
