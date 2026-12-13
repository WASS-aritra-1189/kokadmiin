import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DashboardReadMore({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-[#edf0f6]">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          aria-label={`${open ? "Read less" : "Read more"} about ${label}`}
          className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs font-semibold text-[#5555a6] transition hover:bg-[#f7f7fd] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#5555a6]"
        >
          {open ? "Read less" : "Read more"}
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-[#edf0f6] bg-[#fafbfe] px-5 py-4 text-xs leading-6 text-[#687087]">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
