import { useState } from "react";
import { Pressable, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { success } from "@/lib/haptics";
import { analyzeDraft, applyProposals } from "@/lib/register/ruleAnalyzer";
import type { ProposedRuleUpdate } from "@/lib/register/types";
import { getState, setState, useActiveVoice, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

import { Banner, Card, Checkbox } from "./ui";

type Source = "draft" | "paste";
const sources: { label: string; value: Source }[] = [
  { label: "Current editor draft", value: "draft" },
  { label: "Paste another sample", value: "paste" },
];

export function UpdateTab() {
  const voice = useActiveVoice();
  const draft = useStore((s) => s.draftText);
  const [source, setSource] = useState<Source>("draft");
  const [pasted, setPasted] = useState("");
  const [proposals, setProposals] = useState<ProposedRuleUpdate[] | null>(null);
  const [applied, setApplied] = useState<string | null>(null);

  const run = () => {
    const s = getState();
    setApplied(null);
    setProposals(analyzeDraft(source === "draft" ? draft : pasted, voice, s.global));
  };

  const selected = proposals?.filter((p) => p.selected) ?? [];
  const apply = () => {
    if (selected.length === 0) return;
    setState((s) => applyProposals(s, voice.id, selected));
    success();
    setApplied(`${selected.length} ${selected.length === 1 ? "update" : "updates"} applied to ${voice.name}.`);
    setProposals(null);
  };

  return (
    <View className="gap-item">
      <Text className="text-[15px] leading-[21px] text-muted-foreground">
        Compare the current draft (or a pasted sample) against this voice's rules to propose updates.
      </Text>
      <SegmentedControl
        options={sources}
        value={source}
        onChange={(v) => {
          setSource(v);
          setProposals(null);
        }}
      />
      {source === "paste" ? (
        <Input
          multiline
          value={pasted}
          onChangeText={setPasted}
          placeholder="Paste a writing sample"
          accessibilityLabel="Pasted sample"
          className="min-h-[140px] text-[15px]"
          style={{ textAlignVertical: "top" }}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={run}
        className="min-h-[52px] items-center justify-center rounded-control bg-primary active:bg-primary/90"
      >
        <Text className="text-[17px] font-semibold text-primary-foreground">Update from draft</Text>
      </Pressable>

      {applied ? <Banner kind="ok">{applied}</Banner> : null}

      {proposals && proposals.length === 0 ? (
        <View className="rounded-control bg-secondary px-inset py-item">
          <Text className="text-[15px] text-foreground">No new patterns detected. Try a longer draft or a different style.</Text>
        </View>
      ) : null}

      {proposals && proposals.length > 0 ? (
        <Card>
          <Text accessibilityRole="header" className="mb-stack text-[13px] font-semibold text-muted-foreground">
            Proposed updates for {voice.name}
          </Text>
          {proposals.map((p, i) => (
            <View key={p.id} className={cn(i > 0 && "border-t-hairline border-border")}>
              <Checkbox
                label={p.label}
                detail={p.detail}
                checked={p.selected}
                onChange={(next) => setProposals(proposals.map((x) => (x.id === p.id ? { ...x, selected: next } : x)))}
              />
            </View>
          ))}
          <View className="mt-item flex-row gap-stack">
            <Pressable
              accessibilityRole="button"
              disabled={selected.length === 0}
              onPress={apply}
              className={cn(
                "min-h-[44px] flex-1 items-center justify-center rounded-control bg-primary active:bg-primary/90",
                selected.length === 0 && "opacity-40",
              )}
            >
              <Text className="text-[15px] font-semibold text-primary-foreground">Apply selected</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setProposals(null)}
              className="min-h-[44px] items-center justify-center rounded-control px-4 active:bg-secondary"
            >
              <Text className="text-[15px] font-medium text-primary">Dismiss</Text>
            </Pressable>
          </View>
        </Card>
      ) : null}
    </View>
  );
}
