import type { RootStackParamList } from "@/navigation/AppNavigator";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { getMyChats, type Chat } from "./rideExperienceApi";

type Props = NativeStackScreenProps<RootStackParamList, "ChatList">;

export default function ChatListScreen({ navigation }: Props) {
  const [search, setSearch] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadChats() {
        setLoading(true);
        setError("");

        try {
          const result = await getMyChats();

          if (active) setChats(result);
        } catch (err) {
          if (active) {
            setChats([]);
            setError(
              err instanceof Error
                ? err.message
                : "Unable to load conversations.",
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      void loadChats();

      return () => {
        active = false;
      };
    }, []),
  );

  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <View className="flex-1 bg-white">
      <View className="bg-slate-950 px-5 pb-5 pt-14">
        <View className="flex-row items-center">
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            className="mr-4 active:opacity-70"
          >
            <Ionicons name="arrow-back" size={26} color="white" />
          </Pressable>

          <Text className="text-3xl font-bold text-white">Messages</Text>
        </View>
      </View>

      <View className="px-4 py-4">
        <View className="flex-row items-center rounded-xl bg-slate-100 px-4">
          <Ionicons name="search" size={20} color="#64748b" />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search conversations"
            placeholderTextColor="#94a3b8"
            className="flex-1 px-3 py-3 text-slate-900"
          />
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00A878" />
          <Text className="mt-3 text-gray-500">Loading conversations...</Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-5">
          <Text className="text-center text-red-600">{error}</Text>
          <Pressable
            onPress={() => navigation.goBack()}
            className="mt-4 rounded-xl bg-emerald-600 px-5 py-3"
          >
            <Text className="font-semibold text-white">Go Back</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredChats}
          keyExtractor={(item) => item.id}
          contentContainerClassName="px-4"
          ListEmptyComponent={
            <View className="mt-10 items-center">
              <Ionicons name="chatbubbles-outline" size={48} color="#94a3b8" />
              <Text className="mt-3 text-center text-gray-500">
                {search ? "No matching conversations" : "No conversations yet"}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                navigation.navigate("Chat", {
                  rideId: item.rideId,
                  otherUserId: item.otherUserId,
                  otherUserName: item.name,
                })
              }
              accessibilityRole="button"
              className="flex-row items-center border-b border-slate-200 py-4 active:opacity-70"
            >
              <View className="h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                <Text className="text-base font-bold text-emerald-700">
                  {item.initials}
                </Text>
              </View>

              <View className="ml-4 flex-1">
                <View className="flex-row items-center justify-between">
                  <Text className="text-base font-bold text-slate-900">
                    {item.name}
                  </Text>

                  <Text className="text-xs text-slate-400">{item.time}</Text>
                </View>

                <Text numberOfLines={1} className="mt-1 text-sm text-slate-500">
                  {item.message}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
