import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { getAvailableRides, type AvailableRide } from "./riderApi";

type Props = {
  onRidePress: (rideId: number | string) => void;
};

type DisplayRide = {
  id: string;
  driver: string;
  rating: number | null;
  from: string;
  to: string;
  time: string;
  seats: number;
  price: number;
  departureTime: string;
};

export default function SearchRidesScreen({ onRidePress }: Props) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("all");
  const [realRides, setRealRides] = useState<AvailableRide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRides = useCallback(async (isActive: () => boolean) => {
    if (!isActive()) return;

    setLoading(true);
    setError("");

    try {
      const data = await getAvailableRides();

      if (isActive()) {
        setRealRides(data);
      }
    } catch (err) {
      if (isActive()) {
        setError(err instanceof Error ? err.message : "Unable to load rides.");
        setRealRides([]);
      }
    } finally {
      if (isActive()) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      void loadRides(() => active);

      return () => {
        active = false;
      };
    }, [loadRides]),
  );

  const query = search.trim().toLowerCase();

  const results: DisplayRide[] = realRides
    .filter(
      (ride) =>
        ride.pickup_point.toLowerCase().includes(query) ||
        ride.dropoff_point.toLowerCase().includes(query) ||
        ride.driver_name.toLowerCase().includes(query),
    )
    .map((ride) => ({
      id: ride.id,
      driver: ride.driver_name,
      rating: ride.driver_rating,
      from: ride.pickup_point,
      to: ride.dropoff_point,
      time: new Date(ride.departure_time).toLocaleString("en-EG", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      seats: ride.available_seats,
      price: ride.fare,
      departureTime: ride.departure_time,
    }))
    .sort((a, b) => {
      if (sortBy === "cheapest") {
        return a.price - b.price;
      }

      if (sortBy === "top") {
        return (b.rating ?? -1) - (a.rating ?? -1);
      }

      return (
        new Date(a.departureTime).getTime() -
        new Date(b.departureTime).getTime()
      );
    });

  return (
    <SafeAreaView className="flex-1 bg-[#F5F8FC]" edges={["top"]}>
      <View className="bg-[#071E3B] px-5 py-5">
        <Text className="text-xl font-bold text-white">Search Rides</Text>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled">
        <View className="mx-4 mt-5 flex-row items-center rounded-xl border border-gray-200 bg-white px-4">
          <Ionicons name="search-outline" size={22} color="#64748B" />

          <TextInput
            className="h-14 flex-1 px-3 text-base text-[#071E3B]"
            placeholder="Search by location or driver..."
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
          />

          {search.length > 0 ? (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={21} color="#94A3B8" />
            </Pressable>
          ) : null}
        </View>

        <View className="mt-5 flex-row items-center gap-2 px-4">
          {[
            { id: "all", label: "All Rides" },
            { id: "top", label: "Top Rated" },
            { id: "cheapest", label: "Cheapest" },
          ].map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setSortBy(item.id)}
              className={`flex-row items-center rounded-full px-3 py-3 ${
                sortBy === item.id ? "bg-[#00A878]" : "bg-white"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  sortBy === item.id ? "text-white" : "text-[#64748B]"
                }`}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View className="px-4 pb-8 pt-6">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-lg font-bold text-[#071E3B]">
              Available Rides ({loading && realRides.length === 0 ? "..." : results.length})
            </Text>

            <Pressable
              onPress={() => void loadRides(() => true)}
              disabled={loading}
            >
              <Ionicons name="refresh-outline" size={23} color="#07558C" />
            </Pressable>
          </View>

          {loading && realRides.length === 0 ? (
            <View className="items-center py-10">
              <ActivityIndicator size="large" color="#00A878" />
              <Text className="mt-3 text-sm text-gray-500">
                Loading available rides...
              </Text>
            </View>
          ) : error !== "" ? (
            <View className="rounded-xl bg-white p-5">
              <Text className="text-center text-sm text-red-500">
                Unable to load rides: {error}
              </Text>

              <Pressable
                onPress={() => void loadRides(() => true)}
                className="mt-4 items-center rounded-xl bg-[#00A878] py-3"
              >
                <Text className="font-semibold text-white">Try Again</Text>
              </Pressable>
            </View>
          ) : results.length === 0 ? (
            <View className="items-center rounded-2xl bg-white p-8">
              <Ionicons name="search-outline" size={42} color="#94A3B8" />

              <Text className="mt-3 font-semibold text-[#071E3B]">
                No rides found
              </Text>

              <Text className="mt-1 text-center text-sm text-gray-500">
                Try searching for another location.
              </Text>
            </View>
          ) : (
            results.map((ride) => (
              <Pressable
                key={ride.id}
                onPress={() => onRidePress(ride.id)}
                style={({ pressed }) => ({
                  transform: [{ scale: pressed ? 1.02 : 1 }],
                  opacity: pressed ? 0.95 : 1,
                })}
                className="mb-3 rounded-2xl bg-white p-4"
              >
                <View className="flex-row items-center">
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-[#E8F5FF]">
                    <Ionicons name="person" size={23} color="#07558C" />
                  </View>

                  <View className="ml-3 flex-1">
                    <Text className="font-bold text-[#071E3B]">
                      {ride.driver}
                    </Text>

                    <Text className="mt-1 text-xs text-gray-500">
                      <Ionicons name="star" size={13} color="#F59E0B" />{" "}
                      {ride.rating === null
                        ? "Not rated"
                        : ride.rating.toFixed(1)}
                    </Text>
                  </View>

                  <View className="h-9 w-9 items-center justify-center rounded-full bg-[#E6F7F0]">
                    <Ionicons name="arrow-forward" size={19} color="#00A878" />
                  </View>
                </View>

                <View className="mt-4 flex-row items-center">
                  <Ionicons name="location-outline" size={17} color="#00A878" />

                  <Text className="ml-2 flex-1 text-sm text-[#071E3B]">
                    {ride.from} → {ride.to}
                  </Text>
                </View>

                <View className="mt-3 flex-row items-center justify-between">
                  <Text className="flex-1 text-xs text-gray-500">
                    <Ionicons name="time-outline" size={15} /> {ride.time}
                  </Text>

                  <Text className="mx-2 text-xs text-gray-500">
                    <Ionicons name="people-outline" size={15} /> {ride.seats}{" "}
                    seats
                  </Text>

                  <Text className="text-xs font-bold text-[#00A878]">
                    {ride.price} EGP
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
