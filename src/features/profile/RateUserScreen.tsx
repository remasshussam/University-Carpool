import PrimaryButton from "@/components/AppButton";
import { showDialog } from "@/components/AppDialog";
import type { Ride } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import type { RootStackParamList } from "@/navigation/AppNavigator";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { getInitials } from "./profileApi";

type Props = NativeStackScreenProps<RootStackParamList, "RateUser">;

type RatingRide = {
  rideId: string;
  reviewedUserId: string;
  name: string;
  from: string;
  to: string;
  date: string;
  isDriverRating: boolean;
};

const LABELS = [
  "Tap a star to rate",
  "Poor",
  "Fair",
  "Good",
  "Very good",
  "Excellent",
];

const DRIVER_TAGS = [
  "On time",
  "Friendly",
  "Respectful",
  "Polite",
  "Good communication",
];

const RIDER_TAGS = ["On time", "Friendly", "Safe", "Clean car", "Polite"];

const COMMENT_MAX = 200;

export default function RateUserScreen({ navigation, route }: Props) {
  const { rideId, reviewedUserId } = route.params;
  const [ride, setRide] = useState<RatingRide | null>(null);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadRide() {
      setLoading(true);
      setError("");
      setRide(null);
      setStars(0);
      setTags([]);
      setComment("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) {
          throw new Error(authError.message);
        }

        if (!user) {
          throw new Error("Please log in to rate this ride.");
        }

        const { data: rideData, error: rideError } = await supabase
          .from("rides")
          .select("*")
          .eq("id", rideId)
          .maybeSingle();

        if (rideError) {
          throw new Error(rideError.message);
        }

        if (!rideData) {
          throw new Error("Ride not found.");
        }

        const savedRide = rideData as Ride;

        if (savedRide.status !== "completed") {
          throw new Error("Only completed rides can be rated.");
        }

        const isDriverRating = savedRide.driver_id === user.id;

        let targetId = "";

        if (isDriverRating) {
          if (!reviewedUserId) {
            throw new Error("Please select the rider you want to rate.");
          }

          const { data: request, error: requestError } = await supabase
            .from("ride_requests")
            .select("id")
            .eq("ride_id", rideId)
            .eq("rider_id", reviewedUserId)
            .eq("status", "accepted")
            .maybeSingle();

          if (requestError) {
            throw new Error(requestError.message);
          }

          if (!request) {
            throw new Error("This rider was not accepted on the ride.");
          }

          targetId = reviewedUserId;
        } else {
          if (reviewedUserId && reviewedUserId !== savedRide.driver_id) {
            throw new Error("You cannot rate this user for this ride.");
          }

          const { data: request, error: requestError } = await supabase
            .from("ride_requests")
            .select("id")
            .eq("ride_id", rideId)
            .eq("rider_id", user.id)
            .eq("status", "accepted")
            .maybeSingle();

          if (requestError) {
            throw new Error(requestError.message);
          }

          if (!request) {
            throw new Error("You were not accepted on this ride.");
          }

          targetId = savedRide.driver_id;
        }

        const { data: existing, error: existingError } = await supabase
          .from("reviews")
          .select("id")
          .eq("ride_id", rideId)
          .eq("reviewer_id", user.id)
          .eq("reviewed_user_id", targetId)
          .maybeSingle();

        if (existingError) {
          throw new Error(existingError.message);
        }

        if (existing) {
          throw new Error("You already rated this ride.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", targetId)
          .maybeSingle();

        if (profileError) {
          throw new Error(profileError.message);
        }

        if (!profile) {
          throw new Error("The user's profile could not be found.");
        }

        if (active) {
          setRide({
            rideId,
            reviewedUserId: targetId,
            name: profile.full_name?.trim() || "Uni Carpool User",
            from: savedRide.pickup_point,
            to: savedRide.dropoff_point,
            date: new Date(savedRide.departure_time).toLocaleDateString(
              "en-US",
              {
                timeZone: "Africa/Cairo",
                month: "short",
                day: "numeric",
                year: "numeric",
              },
            ),
            isDriverRating,
          });
        }
      } catch (err) {
        if (active) {
          setRide(null);
          setError(
            err instanceof Error ? err.message : "Unable to load ride details.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRide();

    return () => {
      active = false;
    };
  }, [rideId, reviewedUserId]);

  function toggleTag(tag: string) {
    setTags(
      tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag],
    );
  }

  async function handleSubmit() {
    if (!ride || savingRef.current) {
      return;
    }

    if (stars === 0) {
      setError("Please choose from 1 to 5 stars");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw new Error(authError.message);
      }

      if (!user) {
        throw new Error("Please log in to submit your rating.");
      }

      const reviewText = [
        comment.trim(),
        tags.length > 0 ? tags.join(", ") : "",
      ]
        .filter((text) => text !== "")
        .join("\n");

      const { error: saveError } = await supabase.from("reviews").insert({
        ride_id: ride.rideId,
        reviewer_id: user.id,
        reviewed_user_id: ride.reviewedUserId,
        stars,
        comment: reviewText,
      });

      if (saveError) {
        if (saveError.code === "23505") {
          throw new Error("You already rated this ride.");
        }

        throw new Error(saveError.message);
      }

      showDialog({
        tone: "success",
        title: "Thanks for your feedback!",
        message: `You rated this ride ${stars} out of 5.`,
        primaryLabel: "Done",
        dismissible: false,
        onPrimary: () => navigation.goBack(),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit rating. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#00A878" />
        <Text className="text-gray-500 mt-3">Loading ride details...</Text>
      </View>
    );
  }

  if (!ride) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Ionicons name="alert-circle-outline" size={56} color="#9CA3AF" />

        <Text className="text-base text-gray-600 text-center mt-3 mb-6">
          {error || "Ride not found."}
        </Text>

        <PrimaryButton
          title="Go Back"
          variant="outline"
          onPress={() => navigation.goBack()}
        />
      </View>
    );
  }

  const availableTags = ride.isDriverRating ? DRIVER_TAGS : RIDER_TAGS;

  return (
    <ScrollView
      contentContainerClassName="p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <View className="bg-white rounded-3xl p-5 items-center">
        <View className="w-16 h-16 rounded-full bg-navy items-center justify-center">
          <Text className="text-white text-xl font-bold">
            {getInitials(ride.name)}
          </Text>
        </View>

        <Text className="text-lg font-bold text-gray-900 mt-3">
          {ride.name}
        </Text>

        <Text className="text-sm text-gray-500 mt-1 text-center">
          {ride.from} → {ride.to} · {ride.date}
        </Text>

        <Text className="text-base text-gray-700 mt-5 mb-3">
          {ride.isDriverRating ? "How was your rider?" : "How was your ride?"}
        </Text>

        <View className="flex-row">
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => {
                setStars(n);
                setError("");
              }}
              disabled={saving}
              className="mx-1"
            >
              <Ionicons
                name={n <= stars ? "star" : "star-outline"}
                size={40}
                color="#F5B301"
              />
            </Pressable>
          ))}
        </View>

        <Text
          className={`text-sm font-semibold mt-2 ${
            stars ? "text-gray-900" : "text-gray-400"
          }`}
        >
          {LABELS[stars]}
        </Text>
      </View>

      <View className="bg-white rounded-2xl p-4 mt-3">
        <Text className="text-sm font-semibold text-gray-900 mb-3">
          What went well?
        </Text>

        <View className="flex-row flex-wrap">
          {availableTags.map((tag) => (
            <Pressable
              key={tag}
              onPress={() => toggleTag(tag)}
              disabled={saving}
              className={`px-3 py-2 rounded-full mr-2 mb-2 ${
                tags.includes(tag) ? "bg-primary" : "bg-gray-100"
              }`}
            >
              <Text
                className={
                  tags.includes(tag)
                    ? "text-sm text-white font-semibold"
                    : "text-sm text-gray-700"
                }
              >
                {tag}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="bg-white rounded-2xl p-4 mt-3">
        <Text className="text-sm font-semibold text-gray-900 mb-2">
          Write a review (optional)
        </Text>

        <TextInput
          className="border border-gray-200 rounded-xl p-3 text-base text-gray-900 min-h-[100px]"
          placeholder="Tell others about your experience..."
          placeholderTextColor="#9CA3AF"
          value={comment}
          onChangeText={setComment}
          maxLength={COMMENT_MAX}
          multiline
          textAlignVertical="top"
          editable={!saving}
        />

        <Text className="text-xs text-gray-400 text-right mt-1">
          {comment.length}/{COMMENT_MAX}
        </Text>
      </View>

      {error ? (
        <Text className="text-red-600 text-center mt-3">{error}</Text>
      ) : null}

      <View className="mt-4">
        <PrimaryButton
          title={saving ? "Submitting..." : "Submit Rating"}
          onPress={() => void handleSubmit()}
          disabled={saving}
        />
      </View>
    </ScrollView>
  );
}
