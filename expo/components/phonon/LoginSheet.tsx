import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";

import { lovable } from "@/integrations/lovable";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { signIn, signUp } from "@/lib/supabase-auth";

interface LoginSheetProps {
  visible: boolean;
  onClose: () => void;
}

type AccountMode = "sign-in" | "sign-up";

export function LoginSheet({ visible, onClose }: LoginSheetProps) {
  const [mode, setMode] = useState<AccountMode>("sign-up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const resetMessages = () => {
    setError("");
    setNotice("");
  };

  const submitEmail = async () => {
    if (busy) return;
    resetMessages();
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "sign-up") {
        const result = await signUp(normalizedEmail, password);
        if (result.confirmationRequired) {
          setNotice("Check your email for a confirmation link to finish creating your account.");
        } else {
          onClose();
        }
      } else {
        await signIn(normalizedEmail, password);
        onClose();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const signInWithGoogle = async () => {
    if (busy) return;
    setBusy(true);
    resetMessages();
    try {
      const result = await lovable.auth.signInWithOAuth("google");
      if (result.error) setError(result.error.message);
      else if (!result.redirected) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect with Google. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const selectMode = (next: AccountMode) => {
    setMode(next);
    resetMessages();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 items-center justify-center bg-black/50 px-inset"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          className="w-full max-w-[420px] max-h-[90%] rounded-card border-hairline border-border bg-card p-inset"
        >
          <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
            {mode === "sign-up" ? "Create your account" : "Welcome back"}
          </Text>
          <Text className="mt-stack text-[15px] leading-6 text-muted-foreground">
            {mode === "sign-up"
              ? "Create an account to use Phonon account features. Your writing remains on this device for now."
              : "Sign in to connect your Phonon account."}
          </Text>

          <Text className="mt-inset text-[14px] font-medium text-foreground">Email</Text>
          <Input
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            className="mt-2"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="you@example.com"
            returnKeyType="next"
            textContentType="emailAddress"
            value={email}
          />
          <Text className="mt-item text-[14px] font-medium text-foreground">Password</Text>
          <Input
            accessibilityLabel="Password"
            autoCapitalize="none"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            className="mt-2"
            onChangeText={setPassword}
            onSubmitEditing={() => void submitEmail()}
            placeholder={mode === "sign-up" ? "At least 8 characters" : "Your password"}
            returnKeyType="done"
            secureTextEntry
            textContentType={mode === "sign-up" ? "newPassword" : "password"}
            value={password}
          />
          {error ? <Text accessibilityRole="alert" className="mt-item text-[13px] font-medium text-destructive">{error}</Text> : null}
          {notice ? <Text accessibilityRole="alert" className="mt-item text-[13px] font-medium text-primary">{notice}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={() => void submitEmail()}
            className="mt-inset min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-70"
          >
            <Text className="text-[16px] font-semibold text-primary-foreground">
              {busy ? "Please wait…" : mode === "sign-up" ? "Create account" : "Sign in"}
            </Text>
          </Pressable>

          <View className="mt-item flex-row items-center justify-center">
            <Text className="text-[14px] text-muted-foreground">
              {mode === "sign-up" ? "Already have an account? " : "New here? "}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => selectMode(mode === "sign-up" ? "sign-in" : "sign-up")}
              className="min-h-[44px] justify-center active:opacity-60"
            >
              <Text className="text-[14px] font-semibold text-primary">
                {mode === "sign-up" ? "Sign in" : "Create one"}
              </Text>
            </Pressable>
          </View>

          <View className="mt-item h-px bg-border" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={() => void signInWithGoogle()}
            className="mt-item min-h-[52px] flex-row items-center justify-center rounded-control border-hairline border-border bg-background active:opacity-70"
          >
            <View className="mr-item h-[24px] w-[24px] items-center justify-center rounded-full bg-[#4285F4]">
              <Text className="text-[14px] font-bold text-white">G</Text>
            </View>
            <Text className="text-[16px] font-semibold text-foreground">Continue with Google</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onClose} className="mt-item min-h-[44px] items-center justify-center active:opacity-60">
            <Text className="text-[15px] font-medium text-muted-foreground">Not now</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
