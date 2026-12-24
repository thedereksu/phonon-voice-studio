import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Toggle } from "@/components/native";
import { Card, Checkbox, Chip, IconButton, SectionTitle, tone } from "@/components/phonon/ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { dateRangeOptions, groupNoun, groupsOf, visibleItems } from "@/lib/register/importFilter";
import type { ImportExclusions } from "@/lib/register/types";
import { getState, newId, setState } from "@/lib/store";
import { space } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function SourceScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [connector] = useState(() => getState().connectors.find((c) => c.id === id));
  const [ex, setEx] = useState<ImportExclusions | null>(connector?.exclusions ?? null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const now = useMemo(() => new Date(), []);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/voices"));

  if (!connector || !ex) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-margin">
        <Text className="text-[17px] text-foreground">This source was not found.</Text>
      </View>
    );
  }

  const patch = (p: Partial<ImportExclusions>) => setEx({ ...ex, ...p });
  const isManual = connector.id === "manual";
  const groups = groupsOf(ex);
  const shown = visibleItems(ex, now);
  const included = shown.filter((it) => !it.excluded).length;

  const addSample = () => {
    if (!text.trim()) return;
    const sample = { id: newId("sample"), title: title.trim() || "Untitled sample", text: text.trim(), createdAt: new Date().toISOString() };
    patch({ manualSamples: [...ex.manualSamples, sample] });
    setTitle("");
    setText("");
  };

  const save = () => {
    setState((s) => ({ ...s, connectors: s.connectors.map((c) => (c.id === connector.id ? { ...c, exclusions: ex } : c)) }));
    toast.show({ message: "Import settings saved" });
    close();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group }}
      >
        <View className="flex-row items-center gap-stack">
          <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-foreground">
            {connector.name}
          </Text>
          <View className={cn("rounded-full px-3 py-1.5", connector.connected ? tone.ok.box : "bg-secondary")}>
            <Text className={cn("text-[13px] font-medium", connector.connected ? tone.ok.text : "text-muted-foreground")}>
              {connector.connected ? "Demo connected" : "Not connected"}
            </Text>
          </View>
        </View>

        {isManual ? null : (
          <>
            <SectionTitle className="mt-group">Date range</SectionTitle>
            <View className="flex-row flex-wrap gap-x-stack">
              {dateRangeOptions.map((o) => (
                <Chip key={o.value} label={o.label} selected={ex.dateRange === o.value} onPress={() => patch({ dateRange: o.value })} />
              ))}
            </View>

            {connector.id === "gmail" ? (
              <Card className="mt-inset gap-item">
                <Toggle label="Skip forwarded threads" value={ex.skipForwarded} onChange={(skipForwarded) => patch({ skipForwarded })} />
                <Toggle
                  label="Skip automated / no-reply emails"
                  value={ex.skipAutomated}
                  onChange={(skipAutomated) => patch({ skipAutomated })}
                />
              </Card>
            ) : null}

            <SectionTitle className="mt-group">{`Exclude ${groupNoun[connector.id]}`}</SectionTitle>
            <Card className="py-stack">
              {groups.map((g) => (
                <Checkbox
                  key={g}
                  label={g}
                  checked={ex.excludedGroups.includes(g)}
                  onChange={(on) => patch({ excludedGroups: on ? [...ex.excludedGroups, g] : ex.excludedGroups.filter((x) => x !== g) })}
                />
              ))}
            </Card>

            <SectionTitle className="mt-group">Preview</SectionTitle>
            <Text accessibilityLabel="Included count" className="mb-item text-[15px] font-medium text-foreground">
              {included} of {ex.previewItems.length} items included for voice building.
            </Text>
            <Card className="py-stack">
              {shown.length === 0 ? (
                <Text className="py-item text-[15px] text-muted-foreground">Nothing matches these filters.</Text>
              ) : (
                shown.map((it) => (
                  <Checkbox
                    key={it.id}
                    label={it.title}
                    detail={`${it.date} · ${it.category} · ${it.folderOrLabel}`}
                    checked={!it.excluded}
                    onChange={(on) => patch({ previewItems: ex.previewItems.map((x) => (x.id === it.id ? { ...x, excluded: !on } : x)) })}
                  />
                ))
              )}
            </Card>
          </>
        )}

        <SectionTitle className="mt-group">Paste writing sample</SectionTitle>
        <View className="gap-stack">
          <Input value={title} onChangeText={setTitle} placeholder="Sample title" accessibilityLabel="Sample title" className="text-[15px]" />
          <Input
            multiline
            value={text}
            onChangeText={setText}
            placeholder="Paste your writing here"
            accessibilityLabel="Sample text"
            className="min-h-[96px] text-[15px]"
            style={{ textAlignVertical: "top" }}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!text.trim()}
            onPress={addSample}
            className={cn(
              "min-h-[44px] items-center justify-center rounded-control bg-primary/15 active:bg-primary/20",
              !text.trim() && "opacity-40",
            )}
          >
            <Text className="text-[15px] font-semibold text-primary">Add sample</Text>
          </Pressable>
        </View>
        {ex.manualSamples.length === 0 ? (
          <Text className="mt-item text-[15px] text-muted-foreground">No pasted samples yet.</Text>
        ) : (
          <Card className="mt-item py-stack">
            {ex.manualSamples.map((s, i) => (
              <View key={s.id} className={cn("flex-row items-center gap-stack", i > 0 && "border-t-hairline border-border")}>
                <View className="flex-1 py-stack">
                  <Text className="text-[17px] text-foreground">{s.title}</Text>
                  <Text numberOfLines={1} className="text-[13px] text-muted-foreground">
                    {s.text}
                  </Text>
                </View>
                <IconButton
                  icon="trash"
                  label={`Delete ${s.title}`}
                  destructive
                  onPress={() => patch({ manualSamples: ex.manualSamples.filter((x) => x.id !== s.id) })}
                />
              </View>
            ))}
          </Card>
        )}

        <View className="mt-group flex-row gap-stack">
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
            <Text className="text-[17px] font-semibold text-primary-foreground">Save import settings</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
