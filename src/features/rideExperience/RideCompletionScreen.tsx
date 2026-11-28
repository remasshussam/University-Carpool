import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { showDialog } from "@/components/AppDialog";
import { supabase } from "@/lib/supabase";
import type { RootStackParamList } from "@/navigation/navigationRef";
import { formatRideDate, formatRideTime, formatFare } from "@/lib/formatters";

type RideDetails = {
  id: string;
  driver_id: string;
  pickup_point: string;
  dropoff_point: string;
  departure_time: string;
  fare: number;
  total_seats: number;
  available_seats: number;
  status: string;
};

type AcceptedRider = {
  id: string;
  name: string;
  rated: boolean;
};

export default function RideCompletionScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const route = useRoute<RouteProp<RootStackParamList, "RideCompletion">>();

  const insets = useSafeAreaInsets();
  const rideId = route.params?.rideId;

  const [ride, setRide] = useState<RideDetails | null>(null);
  const [riders, setRiders] = useState<AcceptedRider[]>([]);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const loadRide = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      if (!rideId) {
        throw new Error("Ride ID is missing.");
      }

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw new Error(authError.message);
      }

      if (!user) {
        throw new Error("Please log in.");
      }

      const { data: rideData, error: rideError } = await supabase
        .from("rides")
        .select(
          "id, driver_id, pickup_point, dropoff_point, departure_time, fare, total_seats, available_seats, status",
        )
        .eq("id", rideId)
        .single();

      if (rideError) {
        throw new Error(rideError.message);
      }

      if (!rideData) {
        throw new Error("Ride not found.");
      }

      if (rideData.driver_id !== user.id) {
        throw new Error("Only the ride driver can complete this ride.");
      }

      setRide(rideData);
      setCurrentTime(Date.now());

      const { data: requests, error: requestsError } = await supabase
        .from("ride_requests")
        .select("rider_id")
        .eq("ride_id", rideId)
        .eq("status", "accepted");

      if (requestsError) {
        throw new Error(requestsError.message);
      }

      const riderIds = [
        ...new Set((requests ?? []).map((request) => request.rider_id)),
      ];

      if (riderIds.length === 0) {
        setRiders([]);
        return;
      }

      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", riderIds);

      if (profilesError) {
        throw new Error(profilesError.message);
      }

      const { data: reviews, error: reviewsError } = await supabase
        .from("reviews")
        .select("reviewed_user_id")
        .eq("ride_id", rideId)
        .eq("reviewer_id", user.id);

      if (reviewsError) {
        throw new Error(reviewsError.message);
      }

      const acceptedRiders = riderIds.map((id) => {
        const profile = (profiles ?? []).find((item) => item.id === id);

        return {
          id,
          name: profile?.full_name?.trim() || "Uni Carpool User",
          rated: (reviews ?? []).some(
            (review) => review.reviewed_user_id === id,
          ),
        };
      });

      setRiders(acceptedRiders);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load ride details.",
      );
      setRide(null);
      setRiders([]);
    } finally {
      setLoading(false);
    }
  }, [rideId]);

  useFocusEffect(
    useCallback(() => {
      void loadRide();
    }, [loadRide]),
  );

  const departureTime = ride ? new Date(ride.departure_time).getTime() : NaN;

  const canComplete =
    !!ride &&
    ride.status === "active" &&
    !Number.isNaN(departureTime) &&
    departureTime <= currentTime;

  async function completeRide() {
    if (!ride || !canComplete || completing) {
      return;
    }

    setCompleting(true);

    try {
      const { error: completeError } = await supabase.rpc(
        "driver_complete_ride",
        {
          p_ride_id: ride.id,
        },
      );

      if (completeError) {
        throw new Error(completeError.message);
      }

      setRide({
        ...ride,
        status: "completed",
      });

      showDialog({
        tone: "success",
        title: "Ride Completed!",
        message: "Your ride has been marked as completed successfully.",
        primaryLabel: "Back to My Rides",
        dismissible: false,
        onPrimary: () => navigation.goBack(),
      });
    } catch (err) {
      showDialog({
        tone: "error",
        title: "Could Not Complete Ride",
        message:
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setCompleting(false);
    }
  }

  function openRating(riderId: string) {
    if (!ride) return;

    navigation.navigate("RateUser", {
      rideId: ride.id,
      reviewedUserId: riderId,
    });
  }

  return (
    <View className="flex-1 bg-[#F7F9FC]">
      <View
        className="bg-[#14213D] px-5 pb-5"
        style={{ paddingTop: insets.top + 12 }}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          className="mb-4 flex-row items-center"
        >
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
          <Text className="ml-2 font-semibold text-white">Back</Text>
        </Pressable>

        <Text className="text-xl font-bold text-white">Ride Completion</Text>

        <Text className="mt-1 text-sm text-white/70">
          Review your ride and mark it as completed.
        </Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00A878" />
          <Text className="mt-4 text-sm text-gray-500">
            Loading ride details...
          </Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="alert-circle-outline" size={48} color="#DC2626" />

          <Text className="mt-4 text-center text-lg font-bold text-[#14213D]">
            Could Not Load Ride
          </Text>

          <Text className="mt-2 text-center text-sm text-gray-500">
            {error}
          </Text>

          <Pressable
            onPress={() => void loadRide()}
            className="mt-6 rounded-xl bg-[#00A878] px-8 py-3"
          >
            <Text className="font-semibold text-white">Try Again</Text>
          </Pressable>
        </View>
      ) : ride ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            padding: 20,
            paddingBottom: insets.bottom + 30,
          }}
        >
          <View className="rounded-2xl border border-gray-200 bg-white p-5">
            <View className="mb-5 flex-row items-center justify-between">
              <Text className="text-lg font-bold text-[#14213D]">
                Ride Details
              </Text>

              <View
                className={`rounded-full px-3 py-1 ${
                  ride.status === "completed" ? "bg-green-100" : "bg-yellow-100"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    ride.status === "completed"
                      ? "text-green-700"
                      : "text-yellow-700"
                  }`}
                >
                  {ride.status === "completed"
                    ? "Completed"
                    : ride.status === "active"
                      ? "Active"
                      : "Canceled"}
                </Text>
              </View>
            </View>

            <View className="mb-5 flex-row items-start">
              <Ionicons name="location" size={21} color="#00A878" />
              <View className="ml-3 flex-1">
                <Text className="text-xs text-gray-500">Pickup Point</Text>
                <Text className="mt-1 font-semibold text-[#14213D]">
                  {ride.pickup_point}
                </Text>
              </View>
            </View>

            <View className="mb-5 flex-row items-start">
              <Ionicons name="flag" size={21} color="#14213D" />
              <View className="ml-3 flex-1">
                <Text className="text-xs text-gray-500">Destination</Text>
                <Text className="mt-1 font-semibold text-[#14213D]">
                  {ride.dropoff_point}
                </Text>
              </View>
            </View>

            <View className="mb-4 flex-row items-center">
              <Ionicons name="calendar-outline" size={19} color="#6B7280" />
              <Text className="ml-3 text-sm text-gray-700">
                {formatRideDate(ride.departure_time)}
              </Text>
            </View>

            <View className="mb-4 flex-row items-center">
              <Ionicons name="time-outline" size={19} color="#6B7280" />
              <Text className="ml-3 text-sm text-gray-700">
                {formatRideTime(ride.departure_time)}
              </Text>
            </View>

            <View className="mb-4 flex-row items-center">
              <Ionicons name="people-outline" size={19} color="#6B7280" />
              <Text className="ml-3 text-sm text-gray-700">
                {ride.total_seats - ride.available_seats} booked
                {" · "}
                {ride.total_seats} total seats
              </Text>
            </View>

            <View className="flex-row items-center">
              <Ionicons name="cash-outline" size={19} color="#6B7280" />
              <Text className="ml-3 text-sm text-gray-700">
                {formatFare(ride.fare)}
              </Text>
            </View>
          </View>

          <View className="mt-4 rounded-2xl border border-gray-200 bg-white p-5">
            <Text className="mb-4 text-lg font-bold text-[#14213D]">
              Accepted Riders
            </Text>

            {riders.length === 0 ? (
              <Text className="text-sm text-gray-500">
                No accepted riders for this ride.
              </Text>
            ) : (
              riders.map((rider) => (
                <View key={rider.id} className="border-t border-gray-100 py-4">
                  <View className="flex-row items-center">
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-gray-100">
                      <Ionicons
                        name="person-outline"
                        size={20}
                        color="#14213D"
                      />
                    </View>

                    <Text className="ml-3 flex-1 font-semibold text-[#14213D]">
                      {rider.name}
                    </Text>
                  </View>

                  {ride.status === "completed" ? (
                    rider.rated ? (
                      <View className="mt-3 flex-row items-center justify-center">
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color="#16A34A"
                        />
                        <Text className="ml-2 font-semibold text-green-700">
                          Already Rated
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => openRating(rider.id)}
                        className="mt-3 flex-row items-center justify-center rounded-xl bg-[#00A878] py-3"
                      >
                        <Ionicons name="star" size={18} color="#FFFFFF" />
                        <Text className="ml-2 font-semibold text-white">
                          Rate Rider
                        </Text>
                      </Pressable>
                    )
                  ) : null}
                </View>
              ))
            )}
          </View>

          {ride.status === "completed" ? (
            <View className="mt-6 items-center rounded-2xl bg-green-50 p-5">
              <Ionicons name="checkmark-circle" size={40} color="#16A34A" />
              <Text className="mt-2 text-lg font-bold text-green-700">
                Ride Completed!
              </Text>
            </View>
          ) : canComplete ? (
            <Pressable
              onPress={() => void completeRide()}
              disabled={completing}
              className="mt-6 flex-row items-center justify-center rounded-xl bg-[#00A878] py-4"
              style={{ opacity: completing ? 0.6 : 1 }}
            >
              {completing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={22}
                    color="#FFFFFF"
                  />
                  <Text className="ml-2 text-base font-bold text-white">
                    Mark Ride as Completed
                  </Text>
                </>
              )}
            </Pressable>
          ) : ride.status === "active" ? (
            <View className="mt-6 rounded-xl bg-yellow-50 p-4">
              <Text className="text-center text-sm text-yellow-800">
                This ride can only be completed after its departure time.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      ) : null}
    </View>
  );
}
