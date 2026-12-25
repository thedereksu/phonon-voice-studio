import { useState } from "react";
import { Modal, Pressable, View } from "react-native";

import { lovable } from "@/integrations/lovable";
import { Text } from "@/components/ui/Text";

interface LoginSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function LoginSheet({ visible, onClose }: LoginSheetProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const result = await lovable.auth.signInWithOAuth("google");
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
    } else if (!result.redirected) {
      onClose();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/50 px-inset">
        <View className="w-full max-w-[420px] rounded-card border-hairline border-border bg-card p-inset">
          <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">Continue with Google</Text>
          <Text className="mt-stack text-[15px] leading-6 text-muted-foreground">
            Your free prompt is complete. Sign in to keep generating drafts and save your work.
          </Text>
          {error ? <Text accessibilityRole="alert" className="mt-item text-[13px] font-medium text-destructive">{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in with Google"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={signIn}
            className="mt-inset min-h-[52px] flex-row items-center justify-center rounded-control border-hairline border-border bg-background active:opacity-70"
          >
            <View className="mr-item h-[24px] w-[24px] items-center justify-center rounded-full bg-[#4285F4]">
              <Text className="text-[14px] font-bold text-white">G</Text>
            </View>
            <Text className="text-[17px] font-semibold text-foreground">{busy ? "Connecting…" : "Continue with Google"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onClose} className="mt-stack min-h-[44px] items-center justify-center active:opacity-60">
            <Text className="text-[15px] font-medium text-muted-foreground">Not now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
