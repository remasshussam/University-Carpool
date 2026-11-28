
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Settings = {
  rideNotifications: boolean;
  messageNotifications: boolean;
  showPhone: boolean;
};

export const defaultSettings: Settings = {
  rideNotifications: true,
  messageNotifications: true,
  showPhone: true,
};

async function settingsKey(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Please sign in to access settings.");
  }

  return `unicarpool_settings_${data.user.id}`;
}

export async function getSettings(): Promise<Settings> {
  const key = await settingsKey();
  const saved = await AsyncStorage.getItem(key);

  if (!saved) return { ...defaultSettings };

  let parsed: Partial<Settings>;

  try {
    parsed = JSON.parse(saved) as Partial<Settings>;
  } catch {
    // Corrupted value in storage: fall back to defaults instead of crashing.
    return { ...defaultSettings };
  }

  return {
    rideNotifications:
      typeof parsed.rideNotifications === "boolean"
        ? parsed.rideNotifications
        : true,
    messageNotifications:
      typeof parsed.messageNotifications === "boolean"
        ? parsed.messageNotifications
        : true,
    showPhone:
      typeof parsed.showPhone === "boolean"
        ? parsed.showPhone
        : true,
  };
}

export async function updateSettings(
  settings: Settings
): Promise<void> {
  const key = await settingsKey();
  await AsyncStorage.setItem(key, JSON.stringify(settings));
}
