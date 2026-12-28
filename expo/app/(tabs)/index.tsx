import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";

import { SegmentedControl } from "@/components/native";
import { LoginSheet } from "@/components/phonon/LoginSheet";
import { Chip, tone, useScreenPadding } from "@/components/phonon/ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { success } from "@/lib/haptics";
import { generateDraft as generateAiDraft } from "@/lib/api.gen";
import { ApiError } from "@/lib/lovable-api";
import { countWords, progressLabel, runStyleCheck } from "@/lib/register/styleCheck";
import type { LengthMode } from "@/lib/register/types";
import { getState, setState, useActiveVoice, usePendingSelection, useStore } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const lengthModes: { label: string; value: LengthMode }[] = [
  { label: "No limit", value: "none" },
  { label: "Words", value: "words" },
];

type Selectable = { focus(): void; setSelection?: (s: number, e: number) => void; setSelectionRange?: (s: number, e: number) => void };

export default function WriteScreen() {
  const c = useThemeColors();
  const pad = useScreenPadding();
  const router = useRouter();
  const toast = useToast();
  const voices = useStore((s) => s.voices);
  const voice = useActiveVoice();
  const global = useStore((s) => s.global);
  const title = useStore((s) => s.draftTitle);
  const text = useStore((s) => s.draftText);
  const prompt = useStore((s) => s.prompt);
  const replyContext = useStore((s) => s.replyContext);
  const target = useStore((s) => s.target);
  const { session, loading: authLoading } = useSession();

  const [showLogin, setShowLogin] = useState(false);
  const [showReply, setShowReply] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const editor = useRef<TextInputInstance>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // A flag tapped on the Review tab asks for its text to be selected here.
  const pending = usePendingSelection();
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      const el = editor.current as unknown as Selectable | null;
      if (!el) return;
      el.focus();
      if (el.setSelection) el.setSelection(pending.start, pending.end);
      else el.setSelectionRange?.(pending.start, pending.end);
    }, 350);
    return () => clearTimeout(t);
  }, [pending]);

  const flags = useMemo(() => runStyleCheck(text, global, voice, target), [text, global, voice, target]);
  const words = countWords(text);
  const progress = progressLabel(text, target);

  const generate = async () => {
    if (busy || authLoading) return;

    const s = getState();
    if (!session && s.freePromptUsed) {
      setShowLogin(true);
      return;
    }
    if (!s.prompt.trim()) {
      toast.show({ message: "Add what you want to write first" });
      return;
    }

    setBusy(true);
    try {
      const active = s.voices.find((v) => v.id === s.activeVoiceId) ?? s.voices[0];
      const manualSamples = s.connectors
        .filter((connector) => active.sources.includes(connector.id))
        .flatMap((connector) => connector.exclusions.manualSamples)
        .slice(0, 5)
        .map((sample) => ({ title: sample.title, text: sample.text }));

      const lengthTarget = s.target.mode === "words"
        ? { mode: "words" as const, amount: s.target.words }
        : undefined;

      const result = await generateAiDraft({
        prompt: s.prompt,
        activeVoice: {
          name: active.name,
          description: active.description,
          formality: active.formality,
          ...(active.signOff ? { signOff: active.signOff } : {}),
          customRules: active.customRules,
          extraBannedWords: active.extraBannedWords,
        },
        globalRules: s.global,
        ...(s.replyContext.trim() ? { replyContext: s.replyContext } : {}),
        ...(lengthTarget ? { lengthTarget } : {}),
        ...(manualSamples.length ? { manualSamples } : {}),
        ...(active.guide ? { voiceGuide: active.guide.slice(0, 12000) } : {}),
      });

      const previous = s.draftText;
      setState({ draftText: result.draft, freePromptUsed: session ? s.freePromptUsed : true });
      success();
      if (previous.trim()) {
        toast.show({ message: "Draft replaced", action: { label: "Undo", onPress: () => setState({ draftText: previous }) } });
      }
    } catch (error) {
      const body = error instanceof ApiError && typeof error.body === "object" && error.body !== null
        ? error.body as { message?: unknown }
        : null;
      toast.show({ message: typeof body?.message === "string" ? body.message : "The AI could not finish the draft. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const ok = await copyText(text);
    if (!ok) {
      toast.show({ message: "Copying is not available on this device yet" });
      return;
    }
    setCopied(true);
    timers.current.push(setTimeout(() => setCopied(false), 1600));
  };

  const clear = () => {
    const previous = text;
    setState({ draftText: "" });
    toast.show({ message: "Draft cleared", action: { label: "Undo", onPress: () => setState({ draftText: previous }) } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={pad}
      >
        <View className="flex-row items-center gap-stack">
          <Image
            source={require("../../assets/logo.png")}
            style={{ width: 30, height: 30, borderRadius: 8 }}
            accessibilityLabel="phonon logo"
          />
          <Text className="flex-1 text-[17px] font-semibold tracking-tight text-foreground">phonon</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copied ? "Copied" : "Copy draft"}
            disabled={!text.trim()}
            onPress={copy}
            className={cn(
              "min-h-[44px] flex-row items-center gap-inline rounded-control px-3 active:bg-secondary",
              !text.trim() && "opacity-40",
            )}
          >
            <SymbolView {...symbolProps(copied ? "checkmark" : "doc.on.doc")} size={18} tintColor={c.primary} />
            <Text className="text-[15px] font-semibold text-primary">{copied ? "Copied" : "Copy draft"}</Text>
          </Pressable>
        </View>

        <TextInput
          value={title}
          onChangeText={(v) => setState({ draftTitle: v })}
          onBlur={() => !title.trim() && setState({ draftTitle: "Untitled draft" })}
          placeholder="Untitled draft"
          placeholderTextColor={c.mutedForeground}
          accessibilityLabel="Draft title"
          className="mt-inset min-h-[44px] text-[28px] font-bold tracking-tight text-foreground"
          style={{ lineHeight: 34 }}
        />
        <Text className="text-[15px] text-muted-foreground">Writing as {voice.name}</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          className="-mx-margin mt-item"
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
          accessibilityLabel="Voice"
        >
          {voices.map((v) => (
            <Chip
              key={v.id}
              label={v.name}
              accessibilityLabel={`Voice: ${v.name}`}
              selected={v.id === voice.id}
              onPress={() => setState({ activeVoiceId: v.id })}
            />
          ))}
        </ScrollView>

        <Text className="mb-stack mt-group text-[13px] font-semibold text-muted-foreground">Length</Text>
        <SegmentedControl options={lengthModes} value={target.mode} onChange={(mode) => setState({ target: { ...target, mode } })} />
        {target.mode !== "none" ? (
          <View className="mt-item flex-row items-center gap-stack">
            <NumberField
              key={target.mode}
              label="Target words"
              value={target.words}
              decimal={false}
              onChange={(n) => setState({ target: { ...target, mode: "words", words: Math.round(n) } })}
            />
            <Text className="text-[15px] text-muted-foreground">words</Text>
            <View className="flex-1 items-end">
              {progress ? (
                <View className="rounded-full bg-secondary px-3 py-1.5">
                  <Text accessibilityLabel={`Progress: ${progress}`} className="text-[13px] font-medium text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {progress}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => setShowReply((v) => !v)}
          className="mt-item min-h-[44px] justify-center self-start active:opacity-60"
        >
          <Text className="text-[15px] font-medium text-primary">{showReply ? "Hide reply context" : "+ Add reply context"}</Text>
        </Pressable>
        {showReply ? (
          <View className="mb-item">
            <Input
              multiline
              value={replyContext}
              onChangeText={(v) => setState({ replyContext: v })}
              placeholder="Paste the message you are replying to"
              accessibilityLabel="Reply context"
              className="min-h-[96px] text-[15px]"
              style={{ textAlignVertical: "top" }}
            />
            {replyContext.trim() ? (
              <Text className="mt-stack text-[13px] text-muted-foreground">
                Draft will mirror sender's approximate formality and brevity.
              </Text>
            ) : null}
          </View>
        ) : null}

        <Input
          multiline
          value={prompt}
          onChangeText={(v) => setState({ prompt: v })}
          placeholder="What are you writing?"
          accessibilityLabel="What are you writing?"
          className="text-[17px]"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={busy ? "Writing draft" : "Generate draft"}
          accessibilityState={{ busy }}
          disabled={busy}
          onPress={generate}
          className={cn("mt-item min-h-[52px] items-center justify-center rounded-control bg-primary active:bg-primary/90", busy && "opacity-60")}
        >
          <Text className="text-[17px] font-semibold text-primary-foreground">{busy ? "Writing…" : "Generate draft"}</Text>
        </Pressable>

        <View className="mt-group rounded-card border-hairline border-border bg-card">
          {busy ? (
            <View accessibilityLabel="Writing draft" className="min-h-[320px] gap-item p-inset">
              {[92, 100, 84, 96, 60].map((w, i) => (
                <View key={i} className="h-[14px] rounded-full bg-muted" style={{ width: `${w}%` }} />
              ))}
            </View>
          ) : (
            <TextInput
              ref={editor}
              multiline
              value={text}
              onChangeText={(v) => setState({ draftText: v })}
              placeholder="Start writing, paste a draft to check, or generate one above..."
              placeholderTextColor={c.mutedForeground}
              accessibilityLabel="Draft editor"
              className="min-h-[320px] p-inset text-[17px] text-foreground"
              style={{ lineHeight: 28, textAlignVertical: "top" }}
            />
          )}
        </View>

        <View className="mt-stack flex-row items-center">
          <Text accessibilityLabel="Draft length" className="flex-1 text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {words} {words === 1 ? "word" : "words"}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear draft"
            disabled={!text}
            onPress={clear}
            className={cn("min-h-[44px] justify-center px-2 active:opacity-60", !text && "opacity-40")}
          >
            <Text className="text-[15px] font-medium text-primary">Clear</Text>
          </Pressable>
        </View>

        {text.trim() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open style check"
            onPress={() => router.navigate("/review")}
            className={cn("mt-stack min-h-[44px] flex-row items-center rounded-control px-inset active:opacity-80", tone[flags.length ? "warn" : "ok"].box)}
          >
            <Text className={cn("flex-1 text-[15px] font-medium", tone[flags.length ? "warn" : "ok"].text)}>
              {flags.length === 0 ? "No issues found" : `${flags.length} ${flags.length === 1 ? "item" : "items"} flagged`}
            </Text>
            <Text className={cn("text-[15px] font-medium", tone[flags.length ? "warn" : "ok"].text)}>Review</Text>
          </Pressable>
        ) : null}

        <LoginSheet visible={showLogin} onClose={() => setShowLogin(false)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NumberField({ label, value, decimal, onChange }: { label: string; value: number; decimal: boolean; onChange: (n: number) => void }) {
  const [raw, setRaw] = useState(String(value));
  return (
    <Input
      value={raw}
      onChangeText={(v) => {
        setRaw(v);
        const n = Number(v.trim().replace(",", "."));
        if (v.trim() && Number.isFinite(n) && n >= 0) onChange(n);
      }}
      onBlur={() => setRaw(String(value))}
      keyboardType={decimal ? "decimal-pad" : "number-pad"}
      accessibilityLabel={label}
      className="w-[88px] text-center text-[17px]"
      selectTextOnFocus
    />
  );
}
