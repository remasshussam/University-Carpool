import { AppButton } from "@/components/AppButton";
import { RideCard } from "@/components/RideCard";
import { EmptyState } from "@/features/driver/components/EmptyState";
import { RideStatusBadge } from "@/features/driver/components/RideStatusBadge";
import { getDriverRides } from "@/features/driver/driverApi";
import { readParam } from "@/features/driver/navigationParams";
import type { RideListTab } from "@/features/driver/types";
import type { Ride } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import {
  navigateToCreateRide,
  navigateToEditCancelRide,
  navigateToManageRequests,
  navigationRef,
  type DriverTabParams,
  type RootStackParamList,
} from "@/navigation/navigationRef";
import { Ionicons } from "@expo/vector-icons";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type AcceptedRider = {
  id: string;
  rideId: string;
  name: string;
  rated: boolean;
};

const TABS: { id: RideListTab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "canceled", label: "Canceled" },
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseTab(value: string | undefined): RideListTab | null {
  if (value === "upcoming" || value === "completed" || value === "canceled") {
    return value;
  }

  return null;
}

function matchesTab(ride: Ride, tab: RideListTab): boolean {
  if (tab === "completed") return ride.status === "completed";
  if (tab === "canceled") return ride.status === "canceled";
  return ride.status === "active";
}

async function getAcceptedRiders(
  completedRides: Ride[],
): Promise<AcceptedRider[]> {
  const rideIds = completedRides
    .filter((ride) => ride.status === "completed" && UUID_PATTERN.test(ride.id))
    .map((ride) => ride.id);

  if (rideIds.length === 0) return [];

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw new Error(authError.message);
  if (!user) throw new Error("Please log in.");

  const { data: requests, error: requestsError } = await supabase
    .from("ride_requests")
    .select("ride_id, rider_id")
    .in("ride_id", rideIds)
    .eq("status", "accepted");

  if (requestsError) throw new Error(requestsError.message);
  if (!requests || requests.length === 0) return [];

  const riderIds = [...new Set(requests.map((request) => request.rider_id))];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", riderIds);

  if (profilesError) throw new Error(profilesError.message);

  const { data: reviews, error: reviewsError } = await supabase
    .from("reviews")
    .select("ride_id, reviewed_user_id")
    .eq("reviewer_id", user.id)
    .in("ride_id", rideIds);

  if (reviewsError) throw new Error(reviewsError.message);

  const result: AcceptedRider[] = [];

  for (const request of requests) {
    if (
      result.some(
        (item) =>
          item.rideId === request.ride_id && item.id === request.rider_id,
      )
    ) {
      continue;
    }

    const profile = (profiles ?? []).find(
      (item) => item.id === request.rider_id,
    );

    const rated = (reviews ?? []).some(
      (review) =>
        review.ride_id === request.ride_id &&
        review.reviewed_user_id === request.rider_id,
    );

    result.push({
      id: request.rider_id,
      rideId: request.ride_id,
      name: profile?.full_name?.trim() || "Uni Carpool User",
      rated,
    });
  }

  return result;
}

export default function MyRidesScreen() {
  const insets = useSafeAreaInsets();
  const tabNavigation = useNavigation();
  const route = useRoute<RouteProp<DriverTabParams, "MyRides">>();
  const params = route.params ?? {};
  const requestedTab = parseTab(readParam(params.tab));
  const focusToken = readParam(params.focus);

  const [rides, setRides] = useState<Ride[]>([]);
  const [acceptedRiders, setAcceptedRiders] = useState<AcceptedRider[]>([]);
  const [tab, setTab] = useState<RideListTab>(requestedTab ?? "upcoming");
  const [currentTime, setCurrentTime] = useState(0);

  const requestKey = requestedTab
    ? `${requestedTab}:${focusToken ?? ""}`
    : null;

  const [appliedRequestKey, setAppliedRequestKey] = useState<string | null>(
    requestKey,
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ridersError, setRidersError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const result = await getDriverRides();

      if (!result.ok) {
        setError(result.error);
        setRides([]);
        setAcceptedRiders([]);
        setRidersError(null);
        return;
      }

      setError(null);
      setRides(result.data);
      setCurrentTime(Date.now());
      setRidersError(null);

      try {
        const riders = await getAcceptedRiders(result.data);
        setAcceptedRiders(riders);
      } catch (err) {
        setAcceptedRiders([]);
        setRidersError(
          err instanceof Error
            ? err.message
            : "Unable to load accepted riders.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load rides.");
      setRides([]);
      setAcceptedRiders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  if (requestKey && requestKey !== appliedRequestKey && requestedTab) {
    setAppliedRequestKey(requestKey);
    setTab(requestedTab);
  }

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visibleRides = useMemo(
    () => rides.filter((ride) => matchesTab(ride, tab)),
    [rides, tab],
  );

  function openRating(rideId: string, riderId: string) {
    if (!navigationRef.isReady()) return;

    navigationRef.navigate("RateUser", {
      rideId,
      reviewedUserId: riderId,
    });
  }

  function openRideCompletion(rideId: string) {
    const parent =
      tabNavigation.getParent<NativeStackNavigationProp<RootStackParamList>>();

    if (!parent) {
      console.warn("Root Stack Navigator not found");
      return;
    }
    parent.navigate("RideCompletion", { rideId });
  }

  return (
    <View className="flex-1 bg-[#F7F9FC]">
      <View
        className="bg-[#14213D] px-5 pb-5"
        style={{ paddingTop: insets.top + 12 }}
      >
        <Text className="text-lg font-bold text-white">My Rides</Text>
        <Text className="mt-1 text-xs text-white/70">
          Only rides you published appear here.
        </Text>
      </View>

      <View className="flex-row gap-2 px-5 py-4">
        {TABS.map((item) => {
          const selected = item.id === tab;

          return (
            <Pressable
              key={item.id}
              onPress={() => setTab(item.id)}
              className={`flex-1 rounded-full px-3 py-2 ${
                selected ? "bg-[#00A878]" : "bg-white border border-[#E5E7EB]"
              }`}
            >
              <Text
                className={`text-center text-sm font-semibold ${
                  selected ? "text-white" : "text-[#6B7280]"
                }`}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00A878" />
        </View>
      ) : error ? (
        <View className="px-5">
          <EmptyState
            icon="alert-circle-outline"
            title="Could not load rides"
            message={error}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        </View>
      ) : (
        <FlatList
          data={visibleRides}
          keyExtractor={(item) => item.id}
          contentContainerClassName="px-5 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor="#00A878"
            />
          }
          ItemSeparatorComponent={() => <View className="h-3" />}
          ListEmptyComponent={
            <EmptyState
              title={
                tab === "completed"
                  ? "No completed rides yet."
                  : tab === "canceled"
                    ? "No canceled rides."
                    : "No upcoming rides."
              }
              actionLabel={tab === "upcoming" ? "Create Ride" : undefined}
              onAction={tab === "upcoming" ? navigateToCreateRide : undefined}
            />
          }
          renderItem={({ item }) => {
            const riders = acceptedRiders.filter(
              (rider) => rider.rideId === item.id,
            );

            const departureTime = new Date(item.departure_time).getTime();

            const canComplete =
              item.status === "active" &&
              UUID_PATTERN.test(item.id) &&
              !Number.isNaN(departureTime) &&
              departureTime <= currentTime;

            return (
              <RideCard
                ride={item}
                badge={<RideStatusBadge ride={item} />}
                actions={
                  item.status === "active" ? (
                    <View>
                      <View className="flex-row gap-2">
                        <View className="flex-1">
                          <AppButton
                            title="View Requests"
                            onPress={() => navigateToManageRequests(item.id)}
                          />
                        </View>

                        <View className="flex-1">
                          <AppButton
                            title="Edit Ride"
                            variant="secondary"
                            onPress={() => navigateToEditCancelRide(item.id)}
                          />
                        </View>
                      </View>

                      {canComplete ? (
                        <Pressable
                          onPress={() => openRideCompletion(item.id)}
                          accessibilityRole="button"
                          className="mt-3 flex-row items-center justify-center rounded-xl bg-[#00A878] py-3"
                        >
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={19}
                            color="#FFFFFF"
                          />
                          <Text className="ml-2 font-semibold text-white">
                            Complete Ride
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : item.status === "completed" ? (
                    <View className="mt-2">
                      <Text className="mb-3 text-sm font-bold text-[#14213D]">
                        Accepted Riders
                      </Text>

                      {ridersError ? (
                        <Text className="mb-2 text-sm text-red-600">
                          {ridersError}
                        </Text>
                      ) : riders.length === 0 ? (
                        <Text className="text-sm text-gray-500">
                          No accepted riders for this ride.
                        </Text>
                      ) : (
                        riders.map((rider) => (
                          <View
                            key={rider.id}
                            className="border-t border-gray-100 py-3"
                          >
                            <View className="mb-2 flex-row items-center">
                              <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-gray-100">
                                <Ionicons
                                  name="person-outline"
                                  size={19}
                                  color="#14213D"
                                />
                              </View>

                              <Text className="flex-1 text-sm font-semibold text-[#14213D]">
                                {rider.name}
                              </Text>
                            </View>

                            {rider.rated ? (
                              <View className="flex-row items-center justify-center py-2">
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
                                onPress={() => openRating(item.id, rider.id)}
                                className="flex-row items-center justify-center rounded-xl bg-[#00A878] py-3"
                              >
                                <Ionicons
                                  name="star"
                                  size={17}
                                  color="#FFFFFF"
                                />
                                <Text className="ml-2 font-semibold text-white">
                                  Rate Rider
                                </Text>
                              </Pressable>
                            )}
                          </View>
                        ))
                      )}
                    </View>
                  ) : undefined
                }
              />
            );
          }}
        />
      )}
    </View>
  );
}
