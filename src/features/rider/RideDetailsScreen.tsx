import { navigationRef } from "@/navigation/navigationRef";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import { getAvailableRides, type AvailableRide } from "./riderApi";

type Props = {
  rideId: number | string;
  onBackPress: () => void;
  onRequestPress: (rideId: number | string) => void;
};

type Coordinates = {
  latitude: number;
  longitude: number;
};

const placeNames: Record<string, string> = {
  "Nasr City": "Nasr City, Cairo, Egypt",
  Heliopolis: "Heliopolis, Cairo, Egypt",
  Maadi: "Maadi, Cairo, Egypt",
  "New Cairo": "New Cairo, Egypt",
  "GIU University":
    "German International University, New Administrative Capital, Egypt",
  "FUE University": "Future University in Egypt, New Cairo, Egypt",
  "BUE University": "British University in Egypt, El Shorouk, Egypt",
};

export default function RideDetailsScreen({
  rideId,
  onBackPress,
  onRequestPress,
}: Props) {
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [pickup, setPickup] = useState<Coordinates | null>(null);
  const [destination, setDestination] = useState<Coordinates | null>(null);
  const [loading, setLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [realRide, setRealRide] = useState<AvailableRide | null>(null);
  const [rideLoading, setRideLoading] = useState(true);
  const [rideError, setRideError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRide() {
      setRideLoading(true);
      setRideError("");
      setRealRide(null);
      setLocation(null);
      setPickup(null);
      setDestination(null);
      setLocationError("");

      try {
        if (typeof rideId !== "string") {
          throw new Error("This demo ride is no longer available.");
        }

        const availableRides = await getAvailableRides();

        if (!active) return;

        const selectedRide =
          availableRides.find((item) => item.id === rideId) ?? null;

        if (!selectedRide) {
          throw new Error("Ride not found or no longer available.");
        }

        setRealRide(selectedRide);
      } catch (err) {
        if (active) {
          setRideError(
            err instanceof Error ? err.message : "Unable to load ride details.",
          );
        }
      } finally {
        if (active) {
          setRideLoading(false);
        }
      }
    }

    void loadRide();

    return () => {
      active = false;
    };
  }, [rideId]);

  const ride =
    realRide && realRide.id === rideId
      ? {
          id: realRide.id,
          driver: realRide.driver_name,
          rating: realRide.driver_rating,
          from: realRide.pickup_point,
          to: realRide.dropoff_point,
          date: new Date(realRide.departure_time).toLocaleDateString(),
          time: new Date(realRide.departure_time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          seats: realRide.available_seats,
          price: realRide.fare,
        }
      : null;

  const rideInfo = ride
    ? [
        { label: "Date", value: ride.date },
        { label: "Time", value: ride.time },
        { label: "Available Seats", value: `${ride.seats} seats` },
        { label: "Fare per Seat", value: `${ride.price} EGP` },
      ]
    : [];

  function openDriverProfile() {
    if (!realRide || !navigationRef.isReady()) return;

    navigationRef.navigate("PublicProfile", {
      userId: realRide.driver_id,
    });
  }

  async function findPlace(name: string): Promise<Coordinates | null> {
    try {
      const results = await Location.geocodeAsync(
        placeNames[name] || `${name}, Egypt`,
      );

      if (results.length === 0) return null;

      return {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      };
    } catch {
      return null;
    }
  }

  async function showMyLocation() {
    if (!ride || loading) return;

    setLoading(true);
    setLocationError("");
    setPickup(null);
    setDestination(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        setLocationError("Location permission was denied.");
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();

      if (!servicesEnabled) {
        try {
          await Location.enableNetworkProviderAsync();
        } catch {
          setLocationError(
            "Location services are turned off. Please enable GPS/Location in your phone settings.",
          );
          return;
        }
      }

      let position: Location.LocationObject | null = null;

      try {
        position = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          new Promise<null>((resolve) =>
            setTimeout(() => resolve(null), 15000),
          ),
        ]);
      } catch (error) {
        console.warn("getCurrentPositionAsync failed:", error);
      }

      if (!position) {
        position = await Location.getLastKnownPositionAsync();
      }

      if (!position) {
        setLocationError(
          "Could not get a GPS fix. Move near a window or outdoors and try again.",
        );
        return;
      }

      setLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      const pickupResult = await findPlace(ride.from);
      const destinationResult = await findPlace(ride.to);

      setPickup(pickupResult);
      setDestination(destinationResult);

      if (!pickupResult || !destinationResult) {
        setLocationError("Some route locations could not be found.");
      }
    } catch (error) {
      console.warn("showMyLocation failed:", error);
      const message = error instanceof Error ? error.message : String(error);
      setLocationError(`Unable to get your location: ${message}`);
    } finally {
      setLoading(false);
    }
  }

  const mapRegion =
    pickup && destination
      ? {
          latitude: (pickup.latitude + destination.latitude) / 2,
          longitude: (pickup.longitude + destination.longitude) / 2,
          latitudeDelta: Math.max(
            Math.abs(pickup.latitude - destination.latitude) * 1.5,
            0.02,
          ),
          longitudeDelta: Math.max(
            Math.abs(pickup.longitude - destination.longitude) * 1.5,
            0.02,
          ),
        }
      : {
          latitude: location?.latitude ?? 30.0444,
          longitude: location?.longitude ?? 31.2357,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F8FC]" edges={["top"]}>
      <View className="flex-row items-center bg-[#071E3B] px-5 py-5">
        <Pressable onPress={onBackPress} className="mr-4">
          <Ionicons name="arrow-back" size={24} color="white" />
        </Pressable>

        <Text className="text-xl font-bold text-white">Ride Details</Text>
      </View>

      {rideLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00A878" />

          <Text className="mt-3 text-sm text-gray-500">
            Loading ride details...
          </Text>
        </View>
      ) : rideError !== "" ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="alert-circle-outline" size={42} color="#EF4444" />

          <Text className="mt-3 text-center font-semibold text-[#071E3B]">
            Unable to load ride
          </Text>

          <Text className="mt-2 text-center text-sm text-gray-500">
            {rideError}
          </Text>

          <Pressable
            onPress={onBackPress}
            className="mt-5 rounded-xl bg-[#00A878] px-6 py-3"
          >
            <Text className="font-semibold text-white">Go Back</Text>
          </Pressable>
        </View>
      ) : !ride ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center font-semibold text-[#071E3B]">
            Ride not found or no longer available
          </Text>
        </View>
      ) : (
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <Pressable
            onPress={openDriverProfile}
            disabled={!realRide?.driver_id}
            className="mx-4 mt-5 flex-row items-center rounded-2xl bg-white p-4"
          >
            <View className="h-14 w-14 items-center justify-center rounded-full bg-[#E8F5FF]">
              <Ionicons name="person-outline" size={28} color="#07558C" />
            </View>

            <View className="ml-3 flex-1">
              <Text className="text-base font-bold text-[#071E3B]">
                {ride.driver}
              </Text>

              <View className="mt-1 flex-row items-center">
                <Ionicons name="star" size={15} color="#F59E0B" />

                <Text className="ml-1 text-xs text-gray-500">
                  {ride.rating === null ? "Not rated" : ride.rating.toFixed(1)}
                </Text>
              </View>

              {realRide?.driver_id ? (
                <Text className="mt-1 text-xs font-semibold text-[#00A878]">
                  View Public Profile
                </Text>
              ) : null}
            </View>

            {realRide?.driver_id ? (
              <Ionicons name="chevron-forward" size={21} color="#64748B" />
            ) : null}
          </Pressable>

          <View className="mx-4 mt-4 rounded-2xl bg-white p-5">
            <Text className="mb-5 text-lg font-bold text-[#071E3B]">Route</Text>

            <View className="flex-row">
              <View className="mr-4 items-center">
                <View className="h-4 w-4 rounded-full border-4 border-[#00A878] bg-white" />
                <View className="h-14 w-1 bg-[#07558C]" />
                <View className="h-4 w-4 rounded-full border-4 border-[#07558C] bg-white" />
              </View>

              <View className="flex-1 justify-between">
                <View>
                  <Text className="font-bold text-[#071E3B]">{ride.from}</Text>

                  <Text className="mt-1 text-xs text-gray-500">
                    Pickup Location
                  </Text>
                </View>

                <View>
                  <Text className="font-bold text-[#071E3B]">{ride.to}</Text>

                  <Text className="mt-1 text-xs text-gray-500">
                    Destination
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View className="mx-4 mt-4 rounded-2xl bg-white p-4">
            <View className="mb-4 flex-row items-center">
              <Ionicons name="map-outline" size={22} color="#07558C" />

              <Text className="ml-2 text-lg font-bold text-[#071E3B]">
                Google Maps
              </Text>
            </View>

            {location ? (
              <View className="h-56 overflow-hidden rounded-xl">
                <MapView
                  key={`${rideId}-${pickup?.latitude}-${destination?.latitude}`}
                  provider={PROVIDER_GOOGLE}
                  style={{ flex: 1 }}
                  initialRegion={mapRegion}
                  showsUserLocation
                >
                  {pickup ? (
                    <Marker
                      coordinate={pickup}
                      title={`Pickup: ${ride.from}`}
                      pinColor="green"
                    />
                  ) : null}

                  {destination ? (
                    <Marker
                      coordinate={destination}
                      title={`Destination: ${ride.to}`}
                      pinColor="blue"
                    />
                  ) : null}

                  <Marker
                    coordinate={location}
                    title="My Current Location"
                    pinColor="red"
                  />
                </MapView>
              </View>
            ) : (
              <View className="h-40 items-center justify-center rounded-xl bg-[#E8F5FF]">
                <Ionicons name="location-outline" size={40} color="#07558C" />

                <Text className="mt-3 text-sm text-[#071E3B]">
                  View your location and ride route
                </Text>
              </View>
            )}

            {locationError !== "" ? (
              <Text className="mt-3 text-center text-sm text-red-500">
                {locationError}
              </Text>
            ) : null}

            <Pressable
              onPress={() => void showMyLocation()}
              disabled={loading}
              className="mt-4 h-12 flex-row items-center justify-center rounded-xl bg-[#07558C]"
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <>
                  <Ionicons name="navigate-outline" size={20} color="white" />

                  <Text className="ml-2 font-bold text-white">
                    Show My Location
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          <View className="mx-4 mt-4 rounded-2xl bg-white p-5">
            <Text className="mb-4 text-lg font-bold text-[#071E3B]">
              Ride Information
            </Text>

            {rideInfo.map((item) => (
              <View
                key={item.label}
                className="flex-row items-center justify-between border-b border-gray-100 py-3"
              >
                <Text className="text-sm text-gray-500">{item.label}</Text>

                <Text className="text-sm font-semibold text-[#071E3B]">
                  {item.value}
                </Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => onRequestPress(ride.id)}
            className="mx-4 mb-8 mt-6 h-14 items-center justify-center rounded-xl bg-[#00A878]"
          >
            <Text className="text-base font-bold text-white">
              Request to Join Ride
            </Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
