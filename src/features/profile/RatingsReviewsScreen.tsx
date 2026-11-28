import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { getInitials } from "./profileApi";

type Filter = "All" | 5 | 4 | 3;

type SavedReview = {
  id: string;
  reviewer_id: string;
  stars: number;
  comment: string;
  created_at: string;
};

type DisplayReview = SavedReview & {
  from: string;
  date: string;
};

const FILTERS: Filter[] = ["All", 5, 4, 3];

function Stars({ rating, size }: { rating: number; size: number }) {
  return (
    <View className="flex-row">
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          name={n <= Math.round(rating) ? "star" : "star-outline"}
          size={size}
          color="#F5B301"
        />
      ))}
    </View>
  );
}

export default function RatingsReviewsScreen() {
  const [reviews, setReviews] = useState<DisplayReview[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadReviews() {
        setLoading(true);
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
            throw new Error("Please log in to view your reviews.");
          }

          const { data, error: reviewsError } = await supabase
            .from("reviews")
            .select("id, reviewer_id, stars, comment, created_at")
            .eq("reviewed_user_id", user.id)
            .order("created_at", { ascending: false });

          if (reviewsError) {
            throw new Error(reviewsError.message);
          }

          const savedReviews = (data ?? []) as SavedReview[];
          const reviewerIds = savedReviews.map((review) => review.reviewer_id);

          let profiles: {
            id: string;
            full_name: string | null;
          }[] = [];

          if (reviewerIds.length > 0) {
            const { data: profileData, error: profileError } = await supabase
              .from("profiles")
              .select("id, full_name")
              .in("id", reviewerIds);

            if (profileError) {
              throw new Error(profileError.message);
            }

            profiles = profileData ?? [];
          }

          const result: DisplayReview[] = savedReviews.map((review) => {
            const profile = profiles.find(
              (item) => item.id === review.reviewer_id,
            );

            return {
              ...review,
              from: profile?.full_name || "Uni Carpool User",
              date: new Date(review.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
            };
          });

          if (active) {
            setReviews(result);
          }
        } catch (err) {
          if (active) {
            setReviews([]);
            setError(
              err instanceof Error ? err.message : "Unable to load reviews.",
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      void loadReviews();

      return () => {
        active = false;
      };
    }, []),
  );

  let totalStars = 0;

  for (const review of reviews) {
    totalStars = totalStars + review.stars;
  }

  const average = reviews.length > 0 ? totalStars / reviews.length : 0;

  const filteredReviews =
    filter === "All"
      ? reviews
      : reviews.filter((review) => review.stars === filter);

  const header = (
    <View>
      <View className="mb-3 items-center rounded-3xl bg-white p-5">
        <Text className="text-5xl font-bold text-gray-900">
          {reviews.length === 0 ? "—" : average.toFixed(1)}
        </Text>

        <View className="mt-2">
          <Stars rating={average} size={22} />
        </View>

        <Text className="mt-2 text-sm text-gray-500">
          {reviews.length} reviews
        </Text>
      </View>

      <View className="mb-3 flex-row">
        {FILTERS.map((item) => (
          <Pressable
            key={String(item)}
            onPress={() => setFilter(item)}
            className={`mr-2 rounded-full px-4 py-2 ${
              filter === item ? "bg-primary" : "bg-white"
            }`}
          >
            <Text
              className={
                filter === item ? "font-semibold text-white" : "text-gray-600"
              }
            >
              {item === "All" ? "All" : `${item} ★`}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text className="mb-2 text-xs text-gray-400">
        Reviews from your completed rides appear here.
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#00A878" />
        <Text className="mt-3 text-gray-500">Loading reviews...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />

        <Text className="mt-3 text-base font-semibold text-gray-900">
          Could not load reviews
        </Text>

        <Text className="mt-2 text-center text-sm text-gray-500">{error}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={filteredReviews}
      keyExtractor={(review) => review.id}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <View className="mt-8 items-center px-4">
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={44}
            color="#9CA3AF"
          />

          <Text className="mt-2 text-center text-gray-500">
            {reviews.length === 0
              ? "No reviews yet"
              : "No reviews with this rating"}
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <View className="mb-3 rounded-2xl bg-white p-4">
          <View className="flex-row items-center">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-gray-100">
              <Text className="text-sm font-bold text-navy">
                {getInitials(item.from)}
              </Text>
            </View>

            <View className="flex-1">
              <Text className="text-base font-semibold text-gray-900">
                {item.from}
              </Text>

              <Text className="text-xs text-gray-400">{item.date}</Text>
            </View>

            <Stars rating={item.stars} size={14} />
          </View>

          {item.comment ? (
            <Text className="mt-3 text-sm text-gray-700">{item.comment}</Text>
          ) : null}
        </View>
      )}
    />
  );
}
