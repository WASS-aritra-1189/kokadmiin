import { Link } from "@tanstack/react-router";
import { ArrowLeft, Layers3 } from "lucide-react";

export function ModulePlaceholder({
  title,
  group,
  description,
}: {
  title: string;
  group: string;
  description?: string;
}) {
  return (
    <div className="p-6">
      <p className="text-xs font-medium uppercase tracking-wider text-[#687087]">{group}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-[#687087]">
        {description || `Manage ${title.toLowerCase()} for your bookstore.`}
      </p>
      <section className="mt-7 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-[#dfe4ef] bg-white px-6 py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ededfa] text-[#353583]">
          <Layers3 className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-xl font-semibold text-[#252747]">
          This section isn’t available yet
        </h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-[#687087]">
          There are no actions available in this section. Use the navigation to continue managing
          your bookstore.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#dfe4ef] px-4 text-sm font-medium text-[#353583] transition hover:bg-[#ededfa]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to overview
        </Link>
      </section>
    </div>
  );
}
