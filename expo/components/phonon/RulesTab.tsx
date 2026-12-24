import { View } from "react-native";

import { SegmentedControl, Stepper, Toggle } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import type { Formality } from "@/lib/register/types";
import { updateGlobal, updateVoice, useActiveVoice, useStore } from "@/lib/store";

import { Card, EditableList, Label } from "./ui";

export const formalityOptions: { label: string; value: Formality }[] = [
  { label: "Casual", value: "casual" },
  { label: "Balanced", value: "balanced" },
  { label: "Formal", value: "formal" },
];

export function RulesTab() {
  const voice = useActiveVoice();
  const global = useStore((s) => s.global);
  return (
    <View>
      <Text accessibilityRole="header" className="mb-item text-[22px] font-bold text-foreground">
        Active voice: {voice.name}
      </Text>
      <Card className="gap-inset">
        <View>
          <Label>Tone</Label>
          <Input
            multiline
            value={voice.description}
            onChangeText={(description) => updateVoice(voice.id, { description })}
            placeholder="How this voice should sound"
            accessibilityLabel="Tone description"
            className="text-[15px]"
          />
        </View>
        <View>
          <Label>Formality</Label>
          <SegmentedControl options={formalityOptions} value={voice.formality} onChange={(formality) => updateVoice(voice.id, { formality })} />
        </View>
        <View>
          <Label>Default sign-off</Label>
          <Input
            value={voice.signOff ?? ""}
            onChangeText={(signOff) => updateVoice(voice.id, { signOff: signOff || undefined })}
            placeholder="Optional, such as Best regards,"
            accessibilityLabel="Default sign-off"
            className="text-[15px]"
          />
        </View>
        <View>
          <Label>Custom rules</Label>
          <EditableList
            items={voice.customRules}
            onChange={(customRules) => updateVoice(voice.id, { customRules })}
            placeholder="Add a rule for this voice"
            addLabel="Add custom rule"
            emptyText="No custom rules yet."
          />
        </View>
        <View>
          <Label>Extra banned words</Label>
          <EditableList
            variant="chips"
            items={voice.extraBannedWords}
            onChange={(extraBannedWords) => updateVoice(voice.id, { extraBannedWords })}
            placeholder="Add a word for this voice"
            addLabel="Add voice banned word"
            emptyText="None for this voice."
          />
        </View>
      </Card>

      <Text accessibilityRole="header" className="mb-inline mt-group text-[22px] font-bold text-foreground">
        Global rules
      </Text>
      <Text className="mb-item text-[15px] text-muted-foreground">Apply to all voices.</Text>
      <Card className="gap-inset">
        <Toggle
          label="Disallow em-dashes (—)"
          value={global.disallowEmDashes}
          onChange={(disallowEmDashes) => updateGlobal({ disallowEmDashes })}
        />
        <Stepper
          label="Max exclamation marks"
          value={global.maxExclamationMarks}
          min={0}
          max={20}
          onChange={(maxExclamationMarks) => updateGlobal({ maxExclamationMarks })}
        />
        <Stepper label="Max bold spans" value={global.maxBoldSpans} min={0} max={20} onChange={(maxBoldSpans) => updateGlobal({ maxBoldSpans })} />
        <View>
          <Label>Banned words</Label>
          <EditableList
            variant="chips"
            items={global.bannedWords}
            onChange={(bannedWords) => updateGlobal({ bannedWords })}
            placeholder="Add a banned word"
            addLabel="Add global banned word"
            emptyText="No banned words."
          />
        </View>
        <View>
          <Label>General notes</Label>
          <EditableList
            items={global.generalNotes}
            onChange={(generalNotes) => updateGlobal({ generalNotes })}
            placeholder="Add a general note"
            addLabel="Add general note"
            emptyText="No notes yet."
          />
        </View>
      </Card>
    </View>
  );
}
