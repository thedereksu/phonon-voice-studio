import type { ConnectorType, DateRange, ImportExclusions, SampleItem } from "./types";

const RANGE_DAYS: Record<DateRange, number | null> = { "3m": 92, "6m": 183, "1y": 366, all: null };

export const dateRangeOptions: { value: DateRange; label: string }[] = [
  { value: "3m", label: "Last 3 months" },
  { value: "6m", label: "Last 6 months" },
  { value: "1y", label: "Last 1 year" },
  { value: "all", label: "All time" },
];

export const groupNoun: Record<ConnectorType, string> = {
  gmail: "labels",
  classroom: "courses",
  drive: "folders",
  manual: "groups",
};

/** Items that pass the date, type and group filters; a manual uncheck (`excluded`) is applied separately. */
export function visibleItems(ex: ImportExclusions, now: Date): SampleItem[] {
  const days = RANGE_DAYS[ex.dateRange];
  const cutoff = days === null ? null : now.getTime() - days * 86_400_000;
  return ex.previewItems.filter((it) => {
    if (cutoff !== null && new Date(`${it.date}T00:00:00Z`).getTime() < cutoff) return false;
    if (ex.skipForwarded && it.category === "Forwarded") return false;
    if (ex.skipAutomated && it.category === "Automated") return false;
    if (ex.excludedGroups.includes(it.folderOrLabel)) return false;
    return true;
  });
}

export function includedCount(ex: ImportExclusions, now: Date): { included: number; total: number } {
  return { included: visibleItems(ex, now).filter((it) => !it.excluded).length, total: ex.previewItems.length };
}

export function groupsOf(ex: ImportExclusions): string[] {
  return [...new Set(ex.previewItems.map((it) => it.folderOrLabel))];
}
