import { navigationRef } from "@/navigation/navigationRef";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notification,
} from "./riderApi";

type Props = {
  onBackPress: () => void;
};

type Tab = "Read" | "Unread";

export default function NotificationsScreen({ onBackPress }: Props) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [tab, setTab] = useState<Tab>("Unread");
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(
    async (isActive: () => boolean = () => true) => {
      try {
        if (!isActive()) return;

        setLoading(true);
        setError("");

        const result = await getMyNotifications();

        if (isActive()) {
          setUserId(result.userId);
          setNotifications(result.notifications);
        }
      } catch (err) {
        if (isActive()) {
          setNotifications([]);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load notifications.",
          );
        }
      } finally {
        if (isActive()) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      void loadNotifications(() => active);

      return () => {
        active = false;
      };
    }, [loadNotifications]),
  );

  const filtered = notifications.filter((item) =>
    tab === "Read" ? item.is_read : !item.is_read,
  );

  async function markAsRead(id: string) {
    if (!userId) return;

    try {
      await markNotificationRead(id, userId);

      setNotifications((current) =>
        current.map((item) =>
          item.id === id ? { ...item, is_read: true } : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update notification.",
      );
    }
  }

  async function markAllRead() {
    if (!userId) return;

    try {
      await markAllNotificationsRead(userId);

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          is_read: true,
        })),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update notifications.",
      );
    }
  }

  function openChat() {
    if (navigationRef.isReady()) {
      navigationRef.navigate("ChatList");
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <View className="flex-row items-center justify-between px-5 py-5">
        <Pressable onPress={onBackPress}>
          <Ionicons name="arrow-back" size={24} color="#071E3B" />
        </Pressable>

        <Text className="text-lg font-bold text-[#071E3B]">Notifications</Text>

        <Pressable onPress={() => void markAllRead()}>
          <Text className="text-sm font-semibold text-[#00A878]">
            Mark all read
          </Text>
        </Pressable>
      </View>

      <View className="flex-row border-b border-gray-100">
        {(["Read", "Unread", "Chat"] as const).map((item) => (
          <Pressable
            key={item}
            onPress={() => {
              if (item === "Chat") {
                openChat();
              } else {
                setTab(item);
              }
            }}
            className="flex-1 items-center pt-3"
          >
            <Text
              className={
                tab === item
                  ? "pb-3 font-bold text-[#071E3B]"
                  : "pb-3 text-gray-400"
              }
            >
              {item}
            </Text>

            <View
              className={
                tab === item
                  ? "h-[2px] w-full bg-[#00A878]"
                  : "h-[2px] w-full bg-transparent"
              }
            />
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00A878" />
          <Text className="mt-3 text-gray-500">Loading notifications...</Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-5">
          <Text className="text-center text-red-600">{error}</Text>

          <Pressable
            onPress={() => void loadNotifications()}
            className="mt-4 rounded-xl bg-[#00A878] px-6 py-3"
          >
            <Text className="font-semibold text-white">Try Again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView className="flex-1 px-5">
          {filtered.length === 0 ? (
            <View className="items-center pt-32">
              <Ionicons
                name="notifications-outline"
                size={60}
                color="#94A3B8"
              />

              <Text className="mt-4 font-bold text-[#071E3B]">
                No notifications yet!
              </Text>

              <Text className="mt-2 text-sm text-gray-400">
                Your ride updates will appear here.
              </Text>
            </View>
          ) : (
            filtered.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => void markAsRead(item.id)}
                className="flex-row items-center border-b border-gray-100 py-5"
              >
                <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-[#E6F7F0]">
                  <Ionicons
                    name="notifications-outline"
                    size={23}
                    color="#00A878"
                  />
                </View>

                <View className="flex-1">
                  <Text className="font-bold text-[#071E3B]">{item.title}</Text>

                  <Text className="mt-1 text-xs text-gray-500">
                    {item.body}
                  </Text>

                  <Text className="mt-2 text-xs text-gray-400">
                    {new Date(item.created_at).toLocaleString("en-US", {
                      timeZone: "Africa/Cairo",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>

                {!item.is_read && (
                  <View className="ml-3 h-2 w-2 rounded-full bg-[#00A878]" />
                )}
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
