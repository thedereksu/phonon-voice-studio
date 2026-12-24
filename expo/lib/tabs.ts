import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

// One list for every platform's tab bar.
export const appTabs: AppTab[] = [
  { name: "index", title: "Write", sf: { default: "square.and.pencil", selected: "square.and.pencil" }, md: "edit_note", web: "edit_note" },
  { name: "review", title: "Review", sf: { default: "checklist", selected: "checklist" }, md: "checklist", web: "checklist" },
  { name: "voices", title: "Voices", sf: { default: "waveform", selected: "waveform" }, md: "graphic_eq", web: "graphic_eq" },
];
