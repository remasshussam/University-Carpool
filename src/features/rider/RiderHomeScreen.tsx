import { supabase } from "@/lib/supabase";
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

type Props = {
  onSearchPress: () => void;
  onRidePress: (rideId: number | string) => void;
  onNotificationPress: () => void;
};

type HomeRide = {
  id: string;
  driver: string;
  rating: number | null;
  from: string;
  to: string;
  departureTime: string;
  price: number;
  seats: number;
};

type RideRow = {
  id: string;
  driver_id: string;
  pickup_point: string;
  dropoff_point: string;
  departure_time: string;
  fare: number;
  available_seats: number;
};

export default function RiderHomeScreen({
  onSearchPress,
  onRidePress,
  onNotificationPress,
}: Props) {
  const [rides, setRides] = useState<HomeRide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRides = useCallback(async (isActive: () => boolean) => {
    if (!isActive()) return;

    setLoading(true);
    setError(null);

    try {
      const { data, error: ridesError } = await supabase
        .from("rides")
        .select(
          "id, driver_id, pickup_point, dropoff_point, departure_time, fare, available_seats",
        )
        .eq("status", "active")
        .gt("departure_time", new Date().toISOString())
        .gt("available_seats", 0)
        .order("departure_time", { ascending: true });

      if (ridesError) {
        throw new Error(ridesError.message);
      }

      const availableRides = (data ?? []) as RideRow[];
      const driverIds = availableRides.map((ride) => ride.driver_id);

      let profiles: {
        id: string;
        full_name: string | null;
      }[] = [];

      let reviews: {
        reviewed_user_id: string;
        stars: number;
      }[] = [];

      if (driverIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", driverIds);

        if (profileError) {
          throw new Error(profileError.message);
        }

        profiles = profileData ?? [];

        const { data: reviewData, error: reviewError } = await supabase
          .from("reviews")
          .select("reviewed_user_id, stars")
          .in("reviewed_user_id", driverIds);

        if (reviewError) {
          throw new Error(reviewError.message);
        }

        reviews = reviewData ?? [];
      }

      const formattedRides: HomeRide[] = availableRides.map((ride) => {
        const profile = profiles.find((item) => item.id === ride.driver_id);

        let totalRating = 0;
        let ratingCount = 0;

        for (const review of reviews) {
          if (review.reviewed_user_id === ride.driver_id) {
            totalRating = totalRating + review.stars;
            ratingCount = ratingCount + 1;
          }
        }

        let rating: number | null = null;

        if (ratingCount > 0) {
          rating = totalRating / ratingCount;
        }

        return {
          id: ride.id,
          driver: profile?.full_name?.trim() || "Uni Carpool Driver",
          rating,
          from: ride.pickup_point,
          to: ride.dropoff_point,
          departureTime: ride.departure_time,
          price: Number(ride.fare),
          seats: ride.available_seats,
        };
      });

      if (isActive()) {
        setRides(formattedRides);
      }
    } catch (err) {
      if (isActive()) {
        setError(
          err instanceof Error ? err.message : "Unable to load available rides",
        );
        setRides([]);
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

  let startingPrice: number | null = null;

  for (const ride of rides) {
    if (startingPrice === null || ride.price < startingPrice) {
      startingPrice = ride.price;
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F5F8FC]" edges={["top"]}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="rounded-b-[28px] bg-[#071E3B] px-6 pb-8 pt-7">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-sm text-gray-300">Welcome back 👋</Text>
              <Text className="mt-1 text-2xl font-bold text-white">
                Uni Carpool
              </Text>
            </View>

            <Pressable
              onPress={onNotificationPress}
              className="h-12 w-12 items-center justify-center rounded-full bg-[#00A878]"
            >
              <Ionicons name="notifications-outline" size={28} color="white" />
            </Pressable>
          </View>

          <Text className="mt-6 text-lg font-semibold text-white">
            Where are you going today?
          </Text>
        </View>

        <View className="-mt-3 flex-row gap-3 px-6">
          <View className="flex-1 rounded-2xl bg-white p-4">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-[#E8F5FF]">
              <Ionicons name="car-outline" size={20} color="#07558C" />
            </View>

            <Text className="mt-4 text-3xl font-bold text-[#071E3B]">
              {loading ? "..." : rides.length}
            </Text>

            <Text className="mt-1 text-sm text-gray-400">Available Rides</Text>
          </View>

          <View className="flex-1 rounded-2xl bg-white p-4">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-[#E6F7F0]">
              <Ionicons name="cash-outline" size={20} color="#00A878" />
            </View>

            <Text className="mt-4 text-3xl font-bold text-[#071E3B]">
              {loading
                ? "..."
                : startingPrice === null
                  ? "—"
                  : `${startingPrice} EGP`}
            </Text>

            <Text className="mt-1 text-sm text-gray-400">Starting From</Text>
          </View>
        </View>

        <View className="px-6 pb-6 pt-6">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-xl font-bold text-[#071E3B]">
              Available Rides
            </Text>

            <Pressable
              onPress={onSearchPress}
              className="flex-row items-center gap-1"
            >
              <Text className="font-semibold text-[#00A878]">See All</Text>
              <Ionicons name="arrow-forward" size={16} color="#00A878" />
            </Pressable>
          </View>

          {loading ? (
            <View className="items-center py-10">
              <ActivityIndicator size="large" color="#00A878" />
              <Text className="mt-3 text-sm text-gray-500">
                Loading available rides...
              </Text>
            </View>
          ) : error ? (
            <View className="items-center rounded-2xl bg-white p-6">
              <Ionicons name="alert-circle-outline" size={32} color="#DC2626" />

              <Text className="mt-3 text-center text-sm text-red-600">
                {error}
              </Text>

              <Pressable
                onPress={() => void loadRides(() => true)}
                className="mt-4 rounded-xl bg-[#00A878] px-6 py-3"
              >
                <Text className="font-semibold text-white">Try Again</Text>
              </Pressable>
            </View>
          ) : rides.length === 0 ? (
            <View className="items-center rounded-2xl bg-white p-6">
              <Ionicons name="car-outline" size={36} color="#94A3B8" />

              <Text className="mt-3 text-center font-semibold text-[#071E3B]">
                No Available Rides
              </Text>

              <Text className="mt-2 text-center text-sm text-gray-500">
                No upcoming rides with available seats right now.
              </Text>

              <Pressable
                onPress={onSearchPress}
                className="mt-4 rounded-xl bg-[#00A878] px-6 py-3"
              >
                <Text className="font-semibold text-white">Search Rides</Text>
              </Pressable>
            </View>
          ) : (
            rides.map((ride, index) =>
              index < 2 ? (
                <Pressable
                  key={ride.id}
                  onPress={() => onRidePress(ride.id)}
                  className="mb-4 rounded-2xl bg-white p-5 active:opacity-90"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-row items-center">
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-[#E8F5FF]">
                        <Ionicons
                          name="person-outline"
                          size={20}
                          color="#07558C"
                        />
                      </View>

                      <View className="ml-3">
                        <Text className="font-bold text-[#071E3B]">
                          {ride.driver}
                        </Text>

                        <View className="mt-1 flex-row items-center">
                          <Ionicons name="star" size={14} color="#F59E0B" />

                          <Text className="ml-1 text-xs text-gray-500">
                            {ride.rating === null
                              ? "New driver"
                              : ride.rating.toFixed(1)}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View className="rounded-full bg-[#E6F7F0] px-3 py-1">
                      <Text className="text-xs font-bold text-[#00A878]">
                        {ride.price} EGP
                      </Text>
                    </View>
                  </View>

                  <View className="mt-4 flex-row">
                    <View className="mr-3 items-center">
                      <View className="h-3 w-3 rounded-full bg-[#00A878]" />
                      <View className="h-8 w-[1px] bg-gray-300" />
                      <View className="h-3 w-3 rounded-full bg-[#07558C]" />
                    </View>

                    <View className="flex-1">
                      <Text className="text-xs text-gray-400">From</Text>

                      <Text className="font-semibold text-[#071E3B]">
                        {ride.from}
                      </Text>

                      <Text className="mt-2 text-xs text-gray-400">To</Text>

                      <Text className="font-semibold text-[#071E3B]">
                        {ride.to}
                      </Text>
                    </View>
                  </View>

                  <View className="mt-4 flex-row items-center justify-between border-t border-gray-100 pt-4">
                    <View className="flex-row items-center">
                      <Ionicons name="time-outline" size={16} color="#64748B" />

                      <Text className="ml-1 text-sm text-gray-500">
                        {new Date(ride.departureTime).toLocaleString("en-EG", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>

                    <View className="flex-row items-center">
                      <Ionicons
                        name="people-outline"
                        size={16}
                        color="#64748B"
                      />

                      <Text className="ml-1 text-sm text-gray-500">
                        {ride.seats} seats
                      </Text>
                    </View>

                    <View className="h-9 w-9 items-center justify-center rounded-full bg-[#E6F7F0]">
                      <Ionicons
                        name="arrow-forward"
                        size={19}
                        color="#00A878"
                      />
                    </View>
                  </View>
                </Pressable>
              ) : null,
            )
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
