import { supabase } from "@/lib/supabase";
import type { RootStackParamList } from "@/navigation/AppNavigator";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

type Props = NativeStackScreenProps<RootStackParamList, "Chat">;

type ChatMessage = {
  id: string;
  ride_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
};

export default function ChatScreen({ navigation, route }: Props) {
  const rideId = route.params?.rideId;
  const otherUserId = route.params?.otherUserId;
  const otherUserName = route.params?.otherUserName || "User";

  const [userId, setUserId] = useState("");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadMessages() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        setLoading(true);
        setError("");

        if (!rideId || !otherUserId) {
          throw new Error("Please open a conversation from Messages.");
        }

        if (authError) throw authError;

        if (!user) {
          throw new Error("Please log in to view your messages.");
        }

        setUserId(user.id);

        const { data, error: messagesError } = await supabase
          .from("messages")
          .select("id, ride_id, sender_id, receiver_id, content, created_at")
          .eq("ride_id", rideId)
          .order("created_at", { ascending: true });

        if (messagesError) throw messagesError;

        const conversationMessages = (data ?? []).filter(
          (item) =>
            (item.sender_id === user.id && item.receiver_id === otherUserId) ||
            (item.sender_id === otherUserId && item.receiver_id === user.id),
        );

        if (active) {
          setMessages(conversationMessages);
        }
      } catch (err) {
        if (active) {
          setMessages([]);
          setUserId("");
          setError(
            err instanceof Error ? err.message : "Unable to load messages.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMessages();

    return () => {
      active = false;
    };
  }, [rideId, otherUserId, refreshCount]);

  function refreshMessages() {
    setLoading(true);
    setRefreshCount((count) => count + 1);
  }

  async function sendMessage() {
    const text = message.trim();

    if (!text || sending || loading || !rideId || !otherUserId || !userId) {
      return;
    }

    setSending(true);
    setError("");

    try {
      const { error: sendError } = await supabase.from("messages").insert({
        ride_id: rideId,
        sender_id: userId,
        receiver_id: otherUserId,
        content: text,
      });

      if (sendError) throw sendError;

      setMessage("");
      refreshMessages();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send message.");
    } finally {
      setSending(false);
    }
  }

  const initials = otherUserName
    .trim()
    .split(" ")
    .map((word) => word.charAt(0))
    .join("")
    .substring(0, 2)
    .toUpperCase();

  return (
    <View className="flex-1 bg-slate-100">
      <View className="bg-slate-950 px-5 pb-4 pt-14">
        <View className="flex-row items-center">
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            className="mr-4 active:opacity-70"
          >
            <Ionicons name="arrow-back" size={26} color="white" />
          </Pressable>

          <View className="h-11 w-11 items-center justify-center rounded-full bg-emerald-100">
            <Text className="font-bold text-emerald-700">{initials}</Text>
          </View>

          <View className="ml-3 flex-1">
            <Text className="text-lg font-bold text-white">
              {otherUserName}
            </Text>

            <Text className="text-sm text-slate-400">Ride conversation</Text>
          </View>

          <Pressable
            onPress={refreshMessages}
            disabled={loading || sending}
            accessibilityRole="button"
            accessibilityLabel="Refresh messages"
            className="ml-3 p-2"
          >
            <Ionicons name="refresh" size={24} color="white" />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00A878" />
          <Text className="mt-3 text-slate-500">Loading messages...</Text>
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerClassName="flex-grow justify-end px-4 py-4"
          ListEmptyComponent={
            <View className="items-center py-10">
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={44}
                color="#94a3b8"
              />
              <Text className="mt-3 text-center text-slate-500">
                No messages yet. Start the conversation!
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMine = item.sender_id === userId;

            return (
              <View
                className={`mb-3 max-w-[80%] rounded-2xl px-4 py-3 ${
                  isMine ? "self-end bg-emerald-600" : "self-start bg-white"
                }`}
              >
                <Text className={isMine ? "text-white" : "text-slate-900"}>
                  {item.content}
                </Text>

                <Text
                  className={`mt-1 text-right text-xs ${
                    isMine ? "text-emerald-100" : "text-slate-400"
                  }`}
                >
                  {new Date(item.created_at).toLocaleTimeString("en-US", {
                    timeZone: "Africa/Cairo",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            );
          }}
        />
      )}

      {error ? (
        <Text className="px-4 py-2 text-center text-sm text-red-600">
          {error}
        </Text>
      ) : null}

      <View className="flex-row items-center border-t border-slate-200 bg-white px-4 pb-5 pt-3">
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Type a message..."
          placeholderTextColor="#94a3b8"
          maxLength={500}
          editable={
            !sending && !loading && !!userId && !!rideId && !!otherUserId
          }
          className="mr-3 flex-1 rounded-full bg-slate-100 px-4 py-3 text-slate-900"
        />

        <Pressable
          onPress={() => void sendMessage()}
          disabled={
            sending ||
            loading ||
            !message.trim() ||
            !userId ||
            !rideId ||
            !otherUserId
          }
          accessibilityRole="button"
          className="h-12 w-12 items-center justify-center rounded-full bg-emerald-600 active:opacity-70"
        >
          {sending ? (
            <ActivityIndicator color="white" />
          ) : (
            <Ionicons name="send" size={20} color="white" />
          )}
        </Pressable>
      </View>
    </View>
  );
}
