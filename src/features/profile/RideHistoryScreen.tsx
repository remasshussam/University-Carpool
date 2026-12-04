import HistoryRideCard from "@/components/RideCard";
import type { RootStackParamList } from "@/navigation/AppNavigator";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { fetchRideHistory, type HistoryRow } from "./profileApi";

type Props = NativeStackScreenProps<RootStackParamList, "RideHistory">;
type Filter = "All" | "Rider" | "Driver";

const FILTERS: Filter[] = ["All", "Rider", "Driver"];

export default function RideHistoryScreen({ navigation }: Props) {
  const [rides, setRides] = useState<HistoryRow[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeRef = useRef(false);
  const requestRef = useRef(0);

  const loadHistory = useCallback(async () => {
    const requestId = ++requestRef.current;

    setLoading(true);
    setError("");

    try {
      const history = await fetchRideHistory();

      if (activeRef.current && requestId === requestRef.current) {
        setRides(history);
      }
    } catch (err) {
      if (activeRef.current && requestId === requestRef.current) {
        setRides([]);
        setError(
          err instanceof Error ? err.message : "Unable to load ride history.",
        );
      }
    } finally {
      if (activeRef.current && requestId === requestRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      activeRef.current = true;
      void loadHistory();

      return () => {
        activeRef.current = false;
        requestRef.current += 1;
      };
    }, [loadHistory]),
  );

  const filteredRides =
    filter === "All" ? rides : rides.filter((ride) => ride.role === filter);

  const completed = rides.filter((ride) => ride.status === "Completed").length;

  const canceled = rides.filter((ride) => ride.status === "Canceled").length;

  const header = (
    <View>
      <View className="mb-3 flex-row rounded-2xl bg-white p-4">
        <View className="flex-1 items-center">
          <Text className="text-2xl font-bold text-navy">{rides.length}</Text>
          <Text className="text-xs text-gray-500">Total</Text>
        </View>

        <View className="flex-1 items-center border-l border-r border-gray-100">
          <Text className="text-2xl font-bold text-green-700">{completed}</Text>
          <Text className="text-xs text-gray-500">Completed</Text>
        </View>

        <View className="flex-1 items-center">
          <Text className="text-2xl font-bold text-red-600">{canceled}</Text>
          <Text className="text-xs text-gray-500">Canceled</Text>
        </View>
      </View>

      <View className="mb-3 flex-row">
        {FILTERS.map((name) => (
          <Pressable
            key={name}
            onPress={() => setFilter(name)}
            className={`mr-2 rounded-full px-4 py-2 ${
              filter === name ? "bg-primary" : "bg-white"
            }`}
          >
            <Text
              className={
                filter === name ? "font-semibold text-white" : "text-gray-600"
              }
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text className="mb-2 text-xs text-gray-400">
        Your completed and canceled rides appear here.
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#00A878" />
        <Text className="mt-3 text-gray-500">Loading ride history...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />

        <Text className="mt-3 text-base font-semibold text-gray-900">
          Could not load ride history
        </Text>

        <Text className="mt-2 text-center text-sm text-gray-500">{error}</Text>

        <Pressable
          className="mt-5 rounded-xl bg-primary px-6 py-3"
          onPress={() => void loadHistory()}
        >
          <Text className="font-semibold text-white">Try Again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      data={filteredRides}
      keyExtractor={(ride) => ride.id}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <View className="mt-10 items-center px-4">
          <Ionicons name="car-outline" size={48} color="#9CA3AF" />

          <Text className="mt-3 text-base font-semibold text-gray-700">
            No ride history yet
          </Text>

          <Text className="mt-2 text-center text-sm text-gray-500">
            Completed and canceled rides will appear here.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <View>
          <HistoryRideCard
            from={item.from}
            to={item.to}
            date={item.date}
            time={item.time}
            status={item.status}
            info={`As ${item.role} · ${item.fare} EGP`}
            onPress={() => {
              if (item.canRate) {
                navigation.navigate("RateUser", {
                  rideId: item.rideId,
                });
              }
            }}
          />

          {item.canRate ? (
            <Pressable
              onPress={() =>
                navigation.navigate("RateUser", {
                  rideId: item.rideId,
                })
              }
              className="mb-3 flex-row items-center justify-center rounded-xl bg-primary py-3"
            >
              <Ionicons name="star" size={17} color="#FFFFFF" />
              <Text className="ml-2 font-semibold text-white">Rate Driver</Text>
            </Pressable>
          ) : null}

          {item.rated ? (
            <View className="mb-3 flex-row items-center justify-center">
              <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
              <Text className="ml-1 text-sm text-green-700">Already Rated</Text>
            </View>
          ) : null}
        </View>
      )}
    />
  );
}
