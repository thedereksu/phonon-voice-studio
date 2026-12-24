import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { CheckTab } from "@/components/phonon/CheckTab";
import { RulesTab } from "@/components/phonon/RulesTab";
import { UpdateTab } from "@/components/phonon/UpdateTab";
import { useScreenPadding } from "@/components/phonon/ui";
import { Text } from "@/components/ui/Text";

type Tab = "check" | "rules" | "update";
const tabs: { label: string; value: Tab }[] = [
  { label: "Check", value: "check" },
  { label: "Rules", value: "rules" },
  { label: "Update", value: "update" },
];

export default function ReviewScreen() {
  const pad = useScreenPadding();
  const [tab, setTab] = useState<Tab>("check");
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={pad}>
        <Text accessibilityRole="header" className="mb-item text-[28px] font-bold tracking-tight text-foreground" style={{ lineHeight: 34 }}>
          Review
        </Text>
        <SegmentedControl options={tabs} value={tab} onChange={setTab} />
        <View className="mt-inset">
          {tab === "check" ? <CheckTab /> : tab === "rules" ? <RulesTab /> : <UpdateTab />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
