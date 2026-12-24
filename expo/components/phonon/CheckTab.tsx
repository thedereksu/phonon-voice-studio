import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { sampleWithIssues } from "@/lib/register/seedData";
import { applyFix, type Flag, runStyleCheck } from "@/lib/register/styleCheck";
import { requestSelection, setState, useActiveVoice, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

import { Card, tone } from "./ui";

export function CheckTab() {
  const router = useRouter();
  const toast = useToast();
  const voice = useActiveVoice();
  const global = useStore((s) => s.global);
  const text = useStore((s) => s.draftText);
  const target = useStore((s) => s.target);
  const flags = useMemo(() => runStyleCheck(text, global, voice, target), [text, global, voice, target]);
  const empty = !text.trim();

  const highlight = (flag: Flag) => {
    if (flag.start === undefined || flag.end === undefined) return;
    requestSelection(flag.start, flag.end);
    router.navigate("/");
  };

  const fix = (flag: Flag) => {
    if (!flag.fix) return;
    const previous = text;
    setState({ draftText: applyFix(text, flag.fix.kind, global) });
    toast.show({ message: "Draft updated", action: { label: "Undo", onPress: () => setState({ draftText: previous }) } });
  };

  return (
    <View className="gap-item">
      <View className={cn("rounded-control px-inset py-item", empty ? "bg-secondary" : tone[flags.length ? "warn" : "ok"].box)}>
        <Text
          accessibilityRole="header"
          className={cn("text-[17px] font-semibold", empty ? "text-foreground" : tone[flags.length ? "warn" : "ok"].text)}
        >
          {empty ? "Nothing to check yet" : flags.length === 0 ? "No issues found" : `${flags.length} ${flags.length === 1 ? "item" : "items"} flagged`}
        </Text>
        <Text className={cn("text-[13px]", empty ? "text-muted-foreground" : tone[flags.length ? "warn" : "ok"].text)}>
          Checked against {voice.name} and your global rules as you type.
        </Text>
      </View>

      {empty ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setState({ draftText: sampleWithIssues })}
          className="min-h-[44px] items-center justify-center rounded-control bg-primary/15 px-4 active:bg-primary/20"
        >
          <Text className="text-[15px] font-semibold text-primary">Insert sample with issues</Text>
        </Pressable>
      ) : null}

      {flags.map((flag) => {
        const t = tone[flag.kind === "banned" ? "error" : "warn"];
        const selectable = flag.start !== undefined;
        return (
          <Card key={flag.id} className="p-0">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectable ? `${flag.title}. Show in draft` : flag.title}
              disabled={!selectable}
              onPress={() => highlight(flag)}
              className="rounded-card p-inset active:bg-secondary"
            >
              <View className="flex-row items-center gap-stack">
                <Text className="flex-1 text-[17px] font-semibold text-foreground">{flag.title}</Text>
                {flag.snippet ? (
                  <View className={cn("rounded-full px-2.5 py-1", t.box)}>
                    <Text className={cn("text-[13px] font-medium", t.text)}>{flag.snippet}</Text>
                  </View>
                ) : null}
              </View>
              <Text className="mt-inline text-[15px] text-muted-foreground">{flag.detail}</Text>
            </Pressable>
            {selectable || flag.fix ? (
              <View className="flex-row gap-stack px-inset pb-item">
                {flag.fix ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => fix(flag)}
                    className="min-h-[44px] justify-center rounded-control bg-primary/15 px-4 active:bg-primary/20"
                  >
                    <Text className="text-[15px] font-semibold text-primary">{flag.fix.label}</Text>
                  </Pressable>
                ) : null}
                {selectable ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Highlight ${flag.snippet ?? flag.title}`}
                    onPress={() => highlight(flag)}
                    className="min-h-[44px] justify-center rounded-control px-3 active:bg-secondary"
                  >
                    <Text className="text-[15px] font-medium text-primary">Highlight</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}
