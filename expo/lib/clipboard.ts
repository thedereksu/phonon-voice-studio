import { requireOptionalNativeModule } from "expo";

const available = !!requireOptionalNativeModule("ExpoClipboard");

/** Copies text to the clipboard; false when this install of the app cannot copy yet. */
export async function copyText(text: string): Promise<boolean> {
  if (!available) return false;
  try {
    const Clipboard = require("expo-clipboard") as typeof import("expo-clipboard");
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
