import { AppButton } from "@/components/AppButton";
import { AppInput } from "@/components/AppInput";
import type { RootStackParamList } from "@/navigation/AppNavigator";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  fetchEditableProfile,
  saveEditableProfile,
  type EditableProfile,
  type Role,
} from "./profileApi";

type Props = NativeStackScreenProps<RootStackParamList, "EditProfile">;
type Field = "name" | "phone" | "faculty" | "bio";
type PopupType = "saved" | "discard";

type Original = EditableProfile;

export default function EditProfileScreen({ navigation }: Props) {
  const [original, setOriginal] = useState<Original | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [faculty, setFaculty] = useState("");
  const [bio, setBio] = useState("");
  const [role, setRole] = useState<Role>("Rider");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [popup, setPopup] = useState<PopupType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const loaded = await fetchEditableProfile();

        if (active) {
          setOriginal(loaded);
          setName(loaded.name);
          setEmail(loaded.email);
          setPhone(loaded.phone);
          setFaculty(loaded.faculty);
          setBio(loaded.bio);
          setRole(loaded.role);
        }
      } catch (err) {
        if (active) {
          setMessage(
            err instanceof Error ? err.message : "Unable to load profile.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const hasChanges =
    original !== null &&
    (name !== original.name ||
      phone !== original.phone ||
      faculty !== original.faculty ||
      bio !== original.bio ||
      role !== original.role);

  async function handleSave() {
    if (!original || savingRef.current) return;

    const newErrors: Partial<Record<Field, string>> = {};

    if (!name.trim()) {
      newErrors.name = "Full name is required";
    }

    if (!/^01[0-9]{9}$/.test(phone.trim())) {
      newErrors.phone = "Phone must be 11 digits and start with 01";
    }

    if (faculty.trim().length > 100) {
      newErrors.faculty = "Faculty is too long";
    }

    if (bio.trim().length > 500) {
      newErrors.bio = "About me must be 500 characters or less";
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    savingRef.current = true;
    setSaving(true);
    setMessage("");

    try {
      const updated: Original = {
        ...original,
        name: name.trim(),
        phone: phone.trim(),
        faculty: faculty.trim(),
        bio: bio.trim(),
        role,
      };

      await saveEditableProfile(updated);
      setOriginal(updated);
      setPopup("saved");
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Unable to save changes.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function handleCancel() {
    if (!hasChanges) {
      navigation.goBack();
      return;
    }

    setPopup("discard");
  }

  function leaveScreen() {
    setPopup(null);
    navigation.goBack();
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#00A878" />
        <Text className="mt-3 text-gray-500">Loading profile...</Text>
      </View>
    );
  }

  if (!original) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <Text className="text-base font-semibold text-gray-900">
          Could not load profile
        </Text>

        <Text className="mt-2 text-center text-sm text-gray-500">
          {message}
        </Text>

        <Pressable
          className="mt-5 rounded-xl bg-green-600 px-6 py-3"
          onPress={() => navigation.goBack()}
        >
          <Text className="font-semibold text-white">Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerClassName="p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <View className="mb-3 flex-row items-center rounded-2xl bg-blue-50 p-4">
        <Ionicons name="information-circle-outline" size={22} color="#2563EB" />
        <Text className="ml-2 flex-1 text-sm text-blue-800">
          Keep your details up to date so drivers and riders can reach you.
        </Text>
      </View>

      <View className="rounded-2xl bg-white p-4">
        <AppInput
          label="Full Name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          placeholder="Enter your full name"
        />

        <AppInput
          label="University Email"
          value={email}
          onChangeText={setEmail}
          editable={false}
          autoCapitalize="none"
        />

        <AppInput
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          error={errors.phone}
          keyboardType="phone-pad"
          placeholder="01XXXXXXXXX"
        />

        <AppInput
          label="Faculty"
          value={faculty}
          onChangeText={setFaculty}
          error={errors.faculty}
          placeholder="Enter your faculty"
        />

        <AppInput
          label="About Me"
          value={bio}
          onChangeText={setBio}
          error={errors.bio}
          placeholder="Tell others a little about yourself"
        />

        <Text className="mb-2 text-sm font-semibold text-gray-800">
          Profile role
        </Text>

        <View className="mb-4 flex-row flex-wrap">
          {(["Rider", "Driver", "Rider & Driver"] as Role[]).map((item) => (
            <Pressable
              key={item}
              onPress={() => setRole(item)}
              className={`mr-2 mb-2 rounded-xl border px-3 py-2 ${
                role === item
                  ? "border-green-600 bg-green-50"
                  : "border-gray-200 bg-white"
              }`}
            >
              <Text
                className={
                  role === item
                    ? "font-semibold text-green-700"
                    : "text-gray-700"
                }
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text className="-mt-2 text-xs text-gray-400">
          Email cannot be changed here.
        </Text>
      </View>

      {message ? (
        <Text className="mt-3 text-center text-sm text-red-600">{message}</Text>
      ) : null}

      <View className="mb-3 mt-4">
        <AppButton
          title={saving ? "Saving..." : "Save Changes"}
          onPress={() => void handleSave()}
          disabled={saving}
        />
      </View>

      <AppButton
        title="Cancel"
        variant="secondary"
        onPress={handleCancel}
        disabled={saving}
      />

      <Modal
        visible={popup !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPopup(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 px-8">
          <View className="w-full items-center rounded-3xl bg-white px-6 py-7">
            <View
              className={`mb-4 h-14 w-14 items-center justify-center rounded-full ${
                popup === "saved" ? "bg-primary" : "bg-red-500"
              }`}
            >
              <Ionicons
                name={popup === "saved" ? "checkmark" : "alert"}
                size={28}
                color="#FFFFFF"
              />
            </View>

            <Text className="text-center text-lg font-bold text-navy">
              {popup === "saved" ? "Profile Updated" : "Discard Changes?"}
            </Text>

            <Text className="mt-2 text-center text-sm text-gray-500">
              {popup === "saved"
                ? "Your changes have been saved."
                : "Your edits will not be saved."}
            </Text>

            {popup === "saved" ? (
              <Pressable
                className="mt-6 w-full items-center rounded-2xl bg-primary py-3 active:opacity-70"
                onPress={leaveScreen}
              >
                <Text className="text-base font-semibold text-white">Done</Text>
              </Pressable>
            ) : (
              <View className="mt-6 w-full flex-row">
                <Pressable
                  className="mr-2 flex-1 items-center rounded-2xl bg-gray-100 py-3 active:opacity-70"
                  onPress={() => setPopup(null)}
                >
                  <Text className="text-base font-semibold text-gray-700">
                    Keep Editing
                  </Text>
                </Pressable>

                <Pressable
                  className="flex-1 items-center rounded-2xl bg-red-500 py-3 active:opacity-70"
                  onPress={leaveScreen}
                >
                  <Text className="text-base font-semibold text-white">
                    Discard
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
