import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
} from "react-native";
import { showDialog } from "@/components/AppDialog";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "@/navigation/AppNavigator";
import { AppButton } from "@/components/AppButton";
import { supabase } from "@/lib/supabase";

type Props = NativeStackScreenProps<RootStackParamList, "ChangePassword">;
type Field = "current" | "next" | "confirm";

export default function ChangePasswordScreen({ navigation }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const rules = [
    { label: "At least 8 characters", met: next.length >= 8 },
    { label: "Contains a number", met: /\d/.test(next) },
    {
      label: "Different from your current password",
      met: next.length > 0 && next !== current,
    },
  ];

  async function handleSave() {
    if (saving) return;

    const newErrors: Partial<Record<Field, string>> = {};

    if (!current) {
      newErrors.current = "Enter your current password";
    }

    if (!rules.every((rule) => rule.met)) {
      newErrors.next = "New password does not meet the rules below";
    }

    if (confirm !== next) {
      newErrors.confirm = "Passwords do not match";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) return;

    setSaving(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user?.email) {
        throw new Error("Unable to verify your account.");
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: current,
      });

      if (verifyError) {
        setErrors({
          current: "Current password is incorrect",
        });
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: next,
      });

      if (updateError) throw updateError;

      setCurrent("");
      setNext("");
      setConfirm("");
      setErrors({});

      showDialog({
        tone: "success",
        title: "Password changed",
        message: "Your password has been updated successfully.",
        primaryLabel: "Done",
        dismissible: false,
        onPrimary: () => navigation.goBack(),
      });
    } catch (err) {
      showDialog({
        tone: "error",
        title: "Error",
        message:
          err instanceof Error ? err.message : "Unable to change password.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView
      contentContainerClassName="p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-2 text-sm font-semibold text-gray-900">
          Current Password
        </Text>
        <TextInput
          value={current}
          onChangeText={setCurrent}
          secureTextEntry={!show}
          placeholder="Enter current password"
          autoCapitalize="none"
          autoCorrect={false}
          className={`mb-1 rounded-xl border bg-white px-4 py-3 text-gray-900 ${
            errors.current ? "border-red-500" : "border-gray-300"
          }`}
        />
        {errors.current ? (
          <Text className="mb-3 text-xs text-red-600">{errors.current}</Text>
        ) : (
          <View className="mb-3" />
        )}

        <Text className="mb-2 text-sm font-semibold text-gray-900">
          New Password
        </Text>
        <TextInput
          value={next}
          onChangeText={setNext}
          secureTextEntry={!show}
          placeholder="Enter new password"
          autoCapitalize="none"
          autoCorrect={false}
          className={`mb-1 rounded-xl border bg-white px-4 py-3 text-gray-900 ${
            errors.next ? "border-red-500" : "border-gray-300"
          }`}
        />
        {errors.next ? (
          <Text className="mb-3 text-xs text-red-600">{errors.next}</Text>
        ) : (
          <View className="mb-3" />
        )}

        <Text className="mb-2 text-sm font-semibold text-gray-900">
          Confirm New Password
        </Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!show}
          placeholder="Repeat new password"
          autoCapitalize="none"
          autoCorrect={false}
          className={`mb-1 rounded-xl border bg-white px-4 py-3 text-gray-900 ${
            errors.confirm ? "border-red-500" : "border-gray-300"
          }`}
        />
        {errors.confirm ? (
          <Text className="mb-3 text-xs text-red-600">{errors.confirm}</Text>
        ) : (
          <View className="mb-3" />
        )}

        <Pressable
          className="flex-row items-center active:opacity-70"
          onPress={() => setShow(!show)}
        >
          <Ionicons
            name={show ? "eye-off-outline" : "eye-outline"}
            size={18}
            color="#0B3C4D"
          />
          <Text className="ml-2 text-sm font-semibold text-navy">
            {show ? "Hide passwords" : "Show passwords"}
          </Text>
        </Pressable>
      </View>

      <View className="mt-3 rounded-2xl bg-white p-4">
        <Text className="mb-2 text-sm font-semibold text-gray-900">
          Your new password must have:
        </Text>

        {rules.map((rule) => (
          <View key={rule.label} className="mt-1 flex-row items-center">
            <Ionicons
              name={rule.met ? "checkmark-circle" : "ellipse-outline"}
              size={18}
              color={rule.met ? "#1A9A4A" : "#9CA3AF"}
            />
            <Text
              className={`ml-2 text-sm ${
                rule.met ? "text-green-700" : "text-gray-500"
              }`}
            >
              {rule.label}
            </Text>
          </View>
        ))}
      </View>

      <View className="mt-4">
        <AppButton
          title={saving ? "Updating Password..." : "Update Password"}
          onPress={() => void handleSave()}
        />
      </View>
    </ScrollView>
  );
}
