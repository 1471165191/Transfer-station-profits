import { cn } from "../lib/utils";

export function Badge({ text, tone = "default" }: { text: string; tone?: "default" | "danger" | "warning" | "success" }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-xs font-medium",
        tone === "danger" && "bg-rose-100 text-rose-700",
        tone === "warning" && "bg-amber-100 text-amber-700",
        tone === "success" && "bg-emerald-100 text-emerald-700",
        tone === "default" && "bg-slate-100 text-slate-700"
      )}
    >
      {text}
    </span>
  );
}
