import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The radius and spacing tokens from tailwind.config.ts, so a caller's class replaces a part's own.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      borderRadius: ["control", "card", "hero"],
      // The spacing tokens too, so `p-0` or `py-stack` from a caller replaces a part's own `p-inset`.
      spacing: ["inline", "stack", "item", "inset", "margin", "group", "pause", "hero"],
    },
  },
});

// NativeWind applies conflicting utilities in stylesheet order, not className order.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
