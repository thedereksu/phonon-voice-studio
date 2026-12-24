import type { SFSymbol } from "expo-symbols";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const tone = {
  warn: { box: "bg-[#FEF3C7] dark:bg-[#3A2A0C]", text: "text-[#B45309] dark:text-[#F5C26B]" },
  error: { box: "bg-[#FEE2E2] dark:bg-[#3A1414]", text: "text-[#B91C1C] dark:text-[#FCA5A5]" },
  ok: { box: "bg-[#EAF4EE] dark:bg-[#16291F]", text: "text-[#2F6F4E] dark:text-[#8FD3AC]" },
} as const;

/** Padding for a tab screen's scroll content: the status bar on top, the tab bar below. */
export function useScreenPadding() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    paddingTop: Platform.OS === "ios" ? space.stack : insets.top + space.inset,
    paddingBottom: clearance + space.group,
    paddingHorizontal: space.margin,
  };
}

export function SectionTitle({ children, className }: { children: string; className?: string }) {
  return (
    <Text accessibilityRole="header" className={cn("mb-item text-[13px] font-semibold text-muted-foreground", className)}>
      {children}
    </Text>
  );
}

export function Label({ children }: { children: string }) {
  return <Text className="mb-stack text-[15px] font-medium text-foreground">{children}</Text>;
}

export function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        tick();
        onPress();
      }}
      className="min-h-[44px] justify-center active:opacity-70"
    >
      <View
        className={cn(
          "rounded-full border-hairline px-4 py-2",
          selected ? "border-primary bg-primary" : "border-border bg-card",
        )}
      >
        <Text className={cn("text-[15px]", selected ? "font-semibold text-primary-foreground" : "text-foreground")}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  destructive,
}: {
  icon: SFSymbol;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
    >
      <SymbolView {...symbolProps(icon)} size={20} tintColor={destructive ? c.destructive : c.mutedForeground} />
    </Pressable>
  );
}

export function Checkbox({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => {
        tick();
        onChange(!checked);
      }}
      className="min-h-[44px] flex-row items-center gap-item py-stack active:opacity-70"
    >
      <View
        className={cn(
          "h-[22px] w-[22px] items-center justify-center rounded-[7px] border",
          checked ? "border-primary bg-primary" : "border-muted-foreground/50 bg-card",
        )}
      >
        {checked ? <SymbolView {...symbolProps("checkmark")} size={15} tintColor={c.primaryForeground} /> : null}
      </View>
      <View className="flex-1">
        <Text className="text-[17px] text-foreground">{label}</Text>
        {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

/** A list the person adds to and removes from: rows for sentences, chips for single words. */
export function EditableList({
  items,
  onChange,
  placeholder,
  addLabel,
  variant = "rows",
  emptyText,
}: {
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  addLabel: string;
  variant?: "rows" | "chips";
  emptyText?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const value = draft.trim().replace(/\s+/g, " ");
    if (!value) return;
    if (!items.some((i) => i.toLowerCase() === value.toLowerCase())) onChange([...items, value]);
    setDraft("");
  };
  return (
    <View>
      {items.length === 0 && emptyText ? <Text className="mb-stack text-[15px] text-muted-foreground">{emptyText}</Text> : null}
      {variant === "chips" ? (
        <View className="mb-stack flex-row flex-wrap gap-x-stack">
          {items.map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item}`}
              onPress={() => onChange(items.filter((i) => i !== item))}
              className="min-h-[44px] justify-center active:opacity-60"
            >
              <View className="flex-row items-center gap-inline rounded-full bg-secondary px-3 py-1.5">
                <Text className="text-[15px] text-foreground">{item}</Text>
                <Text className="text-[15px] text-muted-foreground">×</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <View className="mb-stack">
          {items.map((item, i) => (
            <View key={item} className={cn("flex-row items-center gap-stack", i > 0 && "border-t-hairline border-border")}>
              <Text className="flex-1 py-item text-[15px] leading-[21px] text-foreground">{item}</Text>
              <IconButton icon="xmark" label={`Remove ${item}`} onPress={() => onChange(items.filter((x) => x !== item))} />
            </View>
          ))}
        </View>
      )}
      <View className="flex-row items-center gap-stack">
        <Input
          className="flex-1 text-[15px]"
          value={draft}
          onChangeText={setDraft}
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          onSubmitEditing={add}
          returnKeyType="done"
          autoCapitalize={variant === "chips" ? "none" : "sentences"}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={add}
          className="min-h-[44px] justify-center rounded-control bg-primary/15 px-4 active:bg-primary/20"
        >
          <Text className="text-[15px] font-semibold text-primary">Add</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn("rounded-card border-hairline border-border bg-card p-inset", className)}>{children}</View>;
}

export function Banner({ kind, children }: { kind: keyof typeof tone; children: string }) {
  return (
    <View accessibilityRole="alert" className={cn("rounded-control px-inset py-item", tone[kind].box)}>
      <Text className={cn("text-[15px] font-medium", tone[kind].text)}>{children}</Text>
    </View>
  );
}
