import { useRouter } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useState } from "react";

import { SegmentedControl, Toggle } from "@/components/native";
import { LoginSheet } from "@/components/phonon/LoginSheet";
import { Card, IconButton, SectionTitle, useScreenPadding } from "@/components/phonon/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import type { Appearance, ConnectorType, VoiceProfile } from "@/lib/register/types";
import { getState, resetDemoData, setConnected, setState, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { signOut, useSession } from "@/lib/supabase-auth";

const sourceName: Record<ConnectorType, string> = { gmail: "Gmail", classroom: "Classroom", drive: "Drive", manual: "Manual" };

const appearances: { label: string; value: Appearance }[] = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

function badge(v: VoiceProfile): string {
  if (v.mappedConnector) return sourceName[v.mappedConnector];
  return v.sources.length ? v.sources.map((s) => sourceName[s]).join(", ") : "Custom";
}

export default function VoicesScreen() {
  const pad = useScreenPadding();
  const router = useRouter();
  const toast = useToast();
  const voices = useStore((s) => s.voices);
  const activeId = useStore((s) => s.activeVoiceId);
  const connectors = useStore((s) => s.connectors);
  const appearance = useStore((s) => s.appearance);
  const { session, loading: sessionLoading } = useSession();
  const [showLogin, setShowLogin] = useState(false);

  const remove = (voice: VoiceProfile) => {
    const before = getState();
    setState((s) => {
      const left = s.voices.filter((v) => v.id !== voice.id);
      return { ...s, voices: left, activeVoiceId: s.activeVoiceId === voice.id ? left[0].id : s.activeVoiceId };
    });
    toast.show({
      message: `${voice.name} deleted`,
      action: { label: "Undo", onPress: () => setState({ voices: before.voices, activeVoiceId: before.activeVoiceId }) },
    });
  };

  const reset = () => {
    const before = getState();
    resetDemoData();
    toast.show({ message: "Demo data reset", action: { label: "Undo", onPress: () => setState(before) } });
  };

  return (
    <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={pad}>
      <Text accessibilityRole="header" className="mb-item text-[28px] font-bold tracking-tight text-foreground" style={{ lineHeight: 34 }}>
        Voices
      </Text>

      <Card className="p-0">
        {voices.map((v, i) => {
          const active = v.id === activeId;
          return (
            <View key={v.id} className={cn("flex-row items-center pr-stack", i > 0 && "border-t-hairline border-border")}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Use ${v.name} voice`}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  tick();
                  setState({ activeVoiceId: v.id });
                }}
                className="min-h-[60px] flex-1 flex-row items-center gap-item py-item pl-inset active:opacity-70"
              >
                <View className={cn("h-[10px] w-[10px] rounded-full", active ? "bg-primary" : "bg-border")} />
                <View className="flex-1">
                  <Text className={cn("text-[17px] text-foreground", active && "font-semibold")}>{v.name}</Text>
                  <Text className="text-[13px] text-muted-foreground">
                    {badge(v)}
                    {active ? " · Active" : ""}
                  </Text>
                </View>
              </Pressable>
              <IconButton icon="pencil" label={`Edit ${v.name}`} onPress={() => router.push({ pathname: "/voice", params: { id: v.id } })} />
              {v.isDefault ? null : <IconButton icon="trash" label={`Delete ${v.name}`} destructive onPress={() => remove(v)} />}
            </View>
          );
        })}
      </Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New voice"
        onPress={() => router.push("/voice")}
        className="mt-item min-h-[52px] items-center justify-center rounded-control bg-primary active:bg-primary/90"
      >
        <Text className="text-[17px] font-semibold text-primary-foreground">+ New voice</Text>
      </Pressable>

      <SectionTitle className="mt-group">Connectors</SectionTitle>
      <Card className="py-stack">
        {connectors.map((c, i) => (
          <View key={c.id} className={cn("py-stack", i > 0 && "border-t-hairline border-border")}>
            <Toggle
              label={c.name}
              detail={c.connected ? "Demo connected" : "Not connected"}
              value={c.connected}
              onChange={(next) => setConnected(c.id, next)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Configure ${c.name}`}
              onPress={() => router.push({ pathname: "/source/[id]", params: { id: c.id } })}
              className="min-h-[44px] justify-center self-start active:opacity-60"
            >
              <Text className="text-[15px] font-medium text-primary">Configure</Text>
            </Pressable>
          </View>
        ))}
      </Card>
      <Text className="mt-stack text-[13px] text-muted-foreground">Demo mode: local mock data only.</Text>

      <SectionTitle className="mt-group">Appearance</SectionTitle>
      <SegmentedControl options={appearances} value={appearance} onChange={(value) => setState({ appearance: value })} />

      <Pressable
        accessibilityRole="button"
        onPress={reset}
        className="mt-group min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
      >
        <Text className="text-[15px] font-medium text-muted-foreground">Reset demo data</Text>
      </Pressable>

      <SectionTitle className="mt-group">Account</SectionTitle>
      <Card className="p-inset">
        <Text className="text-[17px] font-semibold text-foreground">
          {sessionLoading ? "Checking account…" : session ? session.user.email ?? "Signed in" : "Not signed in"}
        </Text>
        <Text className="mt-stack text-[13px] text-muted-foreground">
          {sessionLoading
            ? "Checking your saved sign-in status."
            : session
              ? `${session.user.app_metadata.provider === "google" ? "Google" : "Email"} account connected. Drafts and voices are stored on this device for now.`
              : "Sign in to connect an account. Drafts and voices are stored on this device for now."}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: sessionLoading }}
          disabled={sessionLoading}
          onPress={() => session ? void signOut() : setShowLogin(true)}
          className={cn("mt-item min-h-[52px] items-center justify-center rounded-control border-hairline border-border bg-secondary active:opacity-70", sessionLoading && "opacity-50")}
        >
          <Text className="text-[16px] font-semibold text-foreground">
            {sessionLoading ? "Checking…" : session ? "Sign out" : "Create account or sign in"}
          </Text>
        </Pressable>
      </Card>
      <LoginSheet visible={showLogin} onClose={() => setShowLogin(false)} />
    </ScrollView>
  );
}
