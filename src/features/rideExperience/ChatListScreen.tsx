import { supabase } from "@/lib/supabase";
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

type Props = NativeStackScreenProps<RootStackParamList, "ChatList">;

type Chat = {
  id: string;
  rideId: string;
  otherUserId: string;
  name: string;
  initials: string;
  message: string;
  time: string;
  lastMessageTime: string;
};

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
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError) throw authError;
          if (!user) throw new Error("Please log in.");

          const { data: driverRides, error: ridesError } = await supabase
            .from("rides")
            .select("id")
            .eq("driver_id", user.id);

          if (ridesError) throw ridesError;

          const { data: riderRequests, error: riderError } = await supabase
            .from("ride_requests")
            .select("ride_id")
            .eq("rider_id", user.id)
            .eq("status", "accepted");

          if (riderError) throw riderError;

          const conversations: {
            rideId: string;
            otherUserId: string;
          }[] = [];

          const driverRideIds = (driverRides ?? []).map((ride) => ride.id);

          if (driverRideIds.length > 0) {
            const { data: requests, error: requestError } = await supabase
              .from("ride_requests")
              .select("ride_id, rider_id")
              .in("ride_id", driverRideIds)
              .eq("status", "accepted");

            if (requestError) throw requestError;

            for (const request of requests ?? []) {
              conversations.push({
                rideId: request.ride_id,
                otherUserId: request.rider_id,
              });
            }
          }

          const acceptedRideIds = (riderRequests ?? []).map(
            (request) => request.ride_id,
          );

          if (acceptedRideIds.length > 0) {
            const { data: rides, error: rideError } = await supabase
              .from("rides")
              .select("id, driver_id")
              .in("id", acceptedRideIds);

            if (rideError) throw rideError;

            for (const ride of rides ?? []) {
              conversations.push({
                rideId: ride.id,
                otherUserId: ride.driver_id,
              });
            }
          }

          const uniqueConversations: {
            rideId: string;
            otherUserId: string;
          }[] = [];

          for (const conversation of conversations) {
            const exists = uniqueConversations.some(
              (item) =>
                item.rideId === conversation.rideId &&
                item.otherUserId === conversation.otherUserId,
            );

            if (!exists && conversation.otherUserId !== user.id) {
              uniqueConversations.push(conversation);
            }
          }

          if (uniqueConversations.length === 0) {
            if (active) setChats([]);
            return;
          }

          const userIds = uniqueConversations.map((item) => item.otherUserId);

          const { data: profiles, error: profilesError } = await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", userIds);

          if (profilesError) throw profilesError;

          const rideIds = uniqueConversations.map((item) => item.rideId);

          const { data: messages, error: messagesError } = await supabase
            .from("messages")
            .select("ride_id, sender_id, receiver_id, content, created_at")
            .in("ride_id", rideIds)
            .order("created_at", { ascending: false });

          if (messagesError) throw messagesError;

          const result: Chat[] = [];

          for (const conversation of uniqueConversations) {
            const profile = (profiles ?? []).find(
              (item) => item.id === conversation.otherUserId,
            );

            const name = profile?.full_name || "Uni Carpool User";

            const words = name.trim().split(" ");
            const initials = (
              words[0]?.charAt(0) + (words[1]?.charAt(0) || "")
            ).toUpperCase();

            const lastMessage = (messages ?? []).find(
              (item) =>
                item.ride_id === conversation.rideId &&
                ((item.sender_id === user.id &&
                  item.receiver_id === conversation.otherUserId) ||
                  (item.sender_id === conversation.otherUserId &&
                    item.receiver_id === user.id)),
            );

            result.push({
              id: `${conversation.rideId}-${conversation.otherUserId}`,
              rideId: conversation.rideId,
              otherUserId: conversation.otherUserId,
              name,
              initials,
              message: lastMessage?.content || "Start a conversation",
              time: lastMessage
                ? new Date(lastMessage.created_at).toLocaleTimeString("en-US", {
                    timeZone: "Africa/Cairo",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "",
              lastMessageTime: lastMessage?.created_at || "",
            });
          }

          result.sort((a, b) =>
            b.lastMessageTime.localeCompare(a.lastMessageTime),
          );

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
