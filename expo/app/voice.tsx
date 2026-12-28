import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { formalityOptions } from "@/components/phonon/RulesTab";
import { Checkbox, Label } from "@/components/phonon/ui";
import { VoiceGuideSection } from "@/components/phonon/VoiceGuide";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import type { ConnectorType, Formality, VoiceProfile } from "@/lib/register/types";
import { getState, newId, setState } from "@/lib/store";
import { space } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function VoiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [existing] = useState(() => getState().voices.find((v) => v.id === id));
  const [connectors] = useState(() => getState().connectors);

  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [formality, setFormality] = useState<Formality>(existing?.formality ?? "balanced");
  const [sources, setSources] = useState<ConnectorType[]>(existing?.sources ?? []);
  const [signOff, setSignOff] = useState(existing?.signOff ?? "");
  const [rules, setRules] = useState((existing?.customRules ?? []).join("\n"));
  const [guide, setGuide] = useState(existing?.guide ?? "");
  const [error, setError] = useState("");

  const close = () => (router.canGoBack() ? router.back() : router.replace("/voices"));

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give this voice a name.");
      return;
    }
    const customRules = rules.split("\n").map((r) => r.trim()).filter(Boolean);
    const fields = { name: trimmed, description: description.trim(), formality, sources, signOff: signOff.trim() || undefined, customRules, guide: guide || undefined };
    if (existing) {
      setState((s) => ({ ...s, voices: s.voices.map((v) => (v.id === existing.id ? { ...v, ...fields } : v)) }));
    } else {
      const voice: VoiceProfile = { id: newId("voice"), isDefault: false, extraBannedWords: [], ...fields };
      setState((s) => ({ ...s, voices: [...s.voices, voice], activeVoiceId: voice.id }));
    }
    close();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.inset }}
      >
        <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
          {existing ? `Edit ${existing.name}` : "New voice"}
        </Text>
        <View>
          <Label>Voice name</Label>
          <Input
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (v.trim()) setError("");
            }}
            placeholder="Newsletter, Lab Report, Scholarship Essay"
            accessibilityLabel="Voice name"
            autoFocus={!existing}
            className={cn(error && "border border-destructive")}
          />
          {error ? (
            <Text accessibilityRole="alert" className="mt-stack text-[13px] font-medium text-destructive">
              {error}
            </Text>
          ) : null}
        </View>
        <View>
          <Label>How it should sound</Label>
          <Input
            multiline
            value={description}
            onChangeText={setDescription}
            placeholder="Tone, pacing, formality"
            accessibilityLabel="How it should sound"
            className="min-h-[72px] text-[15px]"
            style={{ textAlignVertical: "top" }}
          />
        </View>
        <View>
          <Label>Formality</Label>
          <SegmentedControl options={formalityOptions} value={formality} onChange={setFormality} />
        </View>
        <View>
          <Label>Sources</Label>
          {connectors.map((c) => (
            <Checkbox
              key={c.id}
              label={c.name}
              checked={sources.includes(c.id)}
              onChange={(on) => setSources(on ? [...sources, c.id] : sources.filter((s) => s !== c.id))}
            />
          ))}
        </View>
        <View>
          <Label>Default sign-off</Label>
          <Input value={signOff} onChangeText={setSignOff} placeholder="Optional" accessibilityLabel="Default sign-off" className="text-[15px]" />
        </View>
        <View>
          <Label>Custom rules</Label>
          <Input
            multiline
            value={rules}
            onChangeText={setRules}
            placeholder="Optional, one rule per line"
            accessibilityLabel="Custom rules, one per line"
            className="min-h-[96px] text-[15px]"
            style={{ textAlignVertical: "top" }}
          />
        </View>
        <VoiceGuideSection name={name} sources={sources} guide={guide} onChange={setGuide} />
        <View className="mt-stack flex-row gap-stack">
          <Pressable
            accessibilityRole="button"
            onPress={close}
            className="min-h-[52px] items-center justify-center rounded-control px-5 active:bg-secondary"
          >
            <Text className="text-[17px] font-medium text-primary">Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={save}
            className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary active:bg-primary/90"
          >
            <Text className="text-[17px] font-semibold text-primary-foreground">{existing ? "Save voice" : "Create voice"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
