import { useState } from "react";
import { Pressable, View } from "react-native";

import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { buildVoiceGuide } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import type { ConnectorType } from "@/lib/register/types";
import { getState } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { apiMessage, NO_SAMPLES_MESSAGE } from "@/lib/voice-input";
import { cn } from "@/lib/utils";

import { LoginSheet } from "./LoginSheet";
import { Card, Label } from "./ui";

/** Shows a guide's Markdown as headings and bullets. */
export function GuideText({ guide }: { guide: string }) {
  const lines = guide.split("\n").map((l) => l.trim()).filter(Boolean);
  return (
    <View className="gap-stack">
      {lines.map((line, i) => {
        if (line.startsWith("## ")) {
          return (
            <Text key={i} accessibilityRole="header" className="mt-stack text-[13px] font-semibold text-muted-foreground">
              {line.slice(3)}
            </Text>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <Text key={i} accessibilityRole="header" className="text-[17px] font-semibold text-foreground">
              {line.slice(2)}
            </Text>
          );
        }
        const bullet = /^[-*]\s+/.test(line);
        return (
          <View key={i} className="flex-row gap-stack">
            {bullet ? <Text className="text-[15px] leading-[21px] text-muted-foreground">•</Text> : null}
            <Text className="flex-1 text-[15px] leading-[21px] text-foreground">{line.replace(/^[-*]\s+/, "").replace(/\*\*/g, "")}</Text>
          </View>
        );
      })}
    </View>
  );
}

interface Props {
  name: string;
  sources: ConnectorType[];
  guide: string;
  onChange: (guide: string) => void;
}

/** Builds the voice's guide from pasted writing; nothing is read from Gmail, Drive or Classroom. */
export function VoiceGuideSection({ name, sources, guide, onChange }: Props) {
  const { session } = useSession();
  const [samples, setSamples] = useState("");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const build = async () => {
    if (busy) return;
    setFailed(false);
    if (!name.trim()) {
      setError("Give this voice a name first.");
      return;
    }
    const saved = getState()
      .connectors.filter((c) => sources.includes(c.id))
      .flatMap((c) => c.exclusions.manualSamples)
      .slice(0, 5)
      .map((s) => ({ title: s.title.slice(0, 120), text: s.text.slice(0, 6000) }));
    const pasted = samples.trim() ? [{ title: "Pasted sample", text: samples.trim().slice(0, 6000) }] : [];
    const all = [...pasted, ...saved];
    if (all.length === 0 && !instructions.trim()) {
      setError(NO_SAMPLES_MESSAGE);
      return;
    }
    if (!session) {
      setError("");
      setShowLogin(true);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await buildVoiceGuide({
        name: name.trim().slice(0, 80),
        samples: all,
        ...(instructions.trim() ? { instructions: instructions.trim().slice(0, 2000) } : {}),
      });
      onChange(result.guide);
      success();
    } catch (e) {
      setFailed(true);
      setError(apiMessage(e, "The voice guide could not be built. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Label>Voice guide</Label>
      <Text className="mb-stack text-[13px] leading-[18px] text-muted-foreground">
        Gmail, Drive and Classroom are not connected yet, so the guide is built only from writing you paste here or saved as samples.
      </Text>
      <View className="gap-stack">
        <Input
          multiline
          value={samples}
          onChangeText={setSamples}
          placeholder="Paste a few things you wrote"
          accessibilityLabel="Writing samples for the guide"
          className="min-h-[120px] text-[15px]"
          style={{ textAlignVertical: "top" }}
        />
        <Input
          multiline
          value={instructions}
          onChangeText={setInstructions}
          placeholder="Instructions, optional (for example: never use exclamation marks)"
          accessibilityLabel="Instructions for the guide"
          className="min-h-[60px] text-[15px]"
          style={{ textAlignVertical: "top" }}
        />
        {error ? (
          <Text accessibilityRole="alert" className="text-[13px] font-medium text-destructive">
            {error}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy, busy }}
          disabled={busy}
          onPress={build}
          className={cn("min-h-[44px] items-center justify-center rounded-control bg-primary/15 active:bg-primary/20", busy && "opacity-50")}
        >
          <Text className="text-[15px] font-semibold text-primary">
            {busy ? "Building guide…" : failed ? "Try again" : guide ? "Rebuild voice guide" : "Build voice guide"}
          </Text>
        </Pressable>
        {busy ? (
          <Card className="gap-stack" >
            <View className="h-[16px] w-2/3 rounded-full bg-muted" />
            <View className="h-[12px] w-full rounded-full bg-muted" />
            <View className="h-[12px] w-5/6 rounded-full bg-muted" />
            <View className="h-[12px] w-3/4 rounded-full bg-muted" />
          </Card>
        ) : guide ? (
          <Card>
            <GuideText guide={guide} />
            <Pressable
              accessibilityRole="button"
              onPress={() => onChange("")}
              className="mt-stack min-h-[44px] justify-center self-start active:opacity-60"
            >
              <Text className="text-[15px] font-medium text-destructive">Remove guide</Text>
            </Pressable>
          </Card>
        ) : null}
      </View>
      <LoginSheet visible={showLogin} onClose={() => setShowLogin(false)} />
    </View>
  );
}
