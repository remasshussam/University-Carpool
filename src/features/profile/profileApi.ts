
import type { Ride, RideRequest } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Role = "Rider" | "Driver" | "Rider & Driver";

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  faculty: string;
  role: Role;
  bio: string;
  memberSince: string;
};

export type HistoryRide = {
  id: string;
  from: string;
  to: string;
  date: string;
  time: string;
  role: "Rider" | "Driver";
  status: "Completed" | "Canceled";
  otherUser: string;
  fare: number;
  rated: boolean;
};

export type PublicProfileReview = {
  id: string;
  from: string;
  date: string;
  stars: number;
  comment: string;
};

export type PublicProfileData = {
  name: string;
  faculty: string;
  role: string;
  memberSince: string;
  ridesCount: string;
  reviews: PublicProfileReview[];
};

export type EditableProfile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  faculty: string;
  bio: string;
  role: Role;
};

export type RideCounts = {
  taken: number;
  offered: number;
};

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchRideCounts(
  userId: string,
): Promise<RideCounts> {
  if (!UUID_PATTERN.test(userId)) {
    throw new Error("Invalid user ID.");
  }

  const { count: offered, error: driverError } = await supabase
    .from("rides")
    .select("id", { count: "exact", head: true })
    .eq("driver_id", userId)
    .eq("status", "completed");

  if (driverError) {
    throw new Error(driverError.message);
  }

  const { data: acceptedRequests, error: requestError } = await supabase
    .from("ride_requests")
    .select("ride_id")
    .eq("rider_id", userId)
    .eq("status", "accepted");

  if (requestError) {
    throw new Error(requestError.message);
  }

  const rideIds = [
    ...new Set((acceptedRequests ?? []).map((item) => item.ride_id)),
  ];

  let taken = 0;

  if (rideIds.length > 0) {
    const { count, error } = await supabase
      .from("rides")
      .select("id", { count: "exact", head: true })
      .in("id", rideIds)
      .eq("status", "completed");

    if (error) {
      throw new Error(error.message);
    }

    taken = count ?? 0;
  }

  return {
    taken,
    offered: offered ?? 0,
  };
}

export async function fetchMyProfile(): Promise<{
  user: User;
  rating: number | null;
  rideCounts: RideCounts;
}> {
  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!authUser) {
    throw new Error("Please log in to view your profile.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "full_name, email, phone_number, average_rating, faculty, bio, role",
    )
    .eq("id", authUser.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const storedRole = await AsyncStorage.getItem("unicarpool_role");

  const preferredRole = profile?.role ?? storedRole;

  let role: Role = "Rider";

  if (preferredRole?.toLowerCase() === "driver") {
    role = "Driver";
  } else if (preferredRole?.toLowerCase() === "rider") {
    role = "Rider";
  } else if (preferredRole?.toLowerCase() === "rider & driver") {
    role = "Rider & Driver";
  }

  const name =
    profile?.full_name?.trim() ||
    authUser.user_metadata?.full_name ||
    authUser.email?.split("@")[0] ||
    "User";

  const memberSince = authUser.created_at
    ? new Date(authUser.created_at).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : "";

  const currentUser: User = {
    id: authUser.id,
    name,
    email: authUser.email || profile?.email || "",
    phone:
      profile?.phone_number ||
      authUser.user_metadata?.phone_number ||
      "",
    faculty: profile?.faculty ?? "",
    role,
    bio: profile?.bio ?? "",
    memberSince,
  };

  const rideCounts = await fetchRideCounts(authUser.id);

  return {
    user: currentUser,
    rating: profile?.average_rating ?? null,
    rideCounts,
  };
}

export async function fetchPublicProfile(
  userId: string,
): Promise<PublicProfileData | null> {
  if (!UUID_PATTERN.test(userId)) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  if (!profile) {
    return null;
  }

  const { data: savedReviews, error: reviewsError } = await supabase
    .from("reviews")
    .select("id, reviewer_id, stars, comment, created_at")
    .eq("reviewed_user_id", userId)
    .order("created_at", { ascending: false });

  if (reviewsError) {
    throw new Error(reviewsError.message);
  }

  const reviewerIds = [
    ...new Set((savedReviews ?? []).map((review) => review.reviewer_id)),
  ];

  let reviewerProfiles: {
    id: string;
    full_name: string | null;
  }[] = [];

  if (reviewerIds.length > 0) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", reviewerIds);

    if (error) {
      throw new Error(error.message);
    }

    reviewerProfiles = data ?? [];
  }

  const reviews: PublicProfileReview[] = (savedReviews ?? []).map(
    (review) => {
      const reviewer = reviewerProfiles.find(
        (item) => item.id === review.reviewer_id,
      );

      return {
        id: review.id,
        from: reviewer?.full_name || "Uni Carpool User",
        stars: review.stars,
        comment: review.comment || "",
        date: new Date(review.created_at).toLocaleDateString(
          "en-US",
          {
            month: "short",
            day: "numeric",
            year: "numeric",
          },
        ),
      };
    },
  );

  const createdAt =
    typeof profile.created_at === "string"
      ? profile.created_at
      : "";

  const rideCounts = await fetchRideCounts(userId);

  return {
    name: profile.full_name?.trim() || "Uni Carpool User",
    faculty: profile.faculty ?? "",
    role: profile.role || "Member",
    memberSince: createdAt
      ? new Date(createdAt).toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        })
      : "",
    ridesCount: String(rideCounts.taken + rideCounts.offered),
    reviews,
  };
}

export async function fetchEditableProfile(): Promise<EditableProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user) {
    throw new Error("Please log in to edit your profile.");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, phone_number, faculty, bio, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const storedRole = await AsyncStorage.getItem("unicarpool_role");

  const fallbackRole: Role =
    storedRole?.toLowerCase() === "driver"
      ? "Driver"
      : "Rider";

  const savedRole = profile?.role;

  return {
    id: user.id,
    name:
      profile?.full_name?.trim() ||
      String(user.user_metadata?.full_name ?? ""),
    email: user.email ?? "",
    phone:
      profile?.phone_number ||
      String(user.user_metadata?.phone_number ?? ""),
    faculty: profile?.faculty ?? "",
    bio: profile?.bio ?? "",
    role:
      savedRole === "Rider" ||
      savedRole === "Driver" ||
      savedRole === "Rider & Driver"
        ? savedRole
        : fallbackRole,
  };
}

export async function saveEditableProfile(
  changes: EditableProfile,
): Promise<void> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user || user.id !== changes.id) {
    throw new Error("Please log in to edit your profile.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: changes.name.trim(),
      phone_number: changes.phone.trim(),
      faculty: changes.faculty.trim(),
      bio: changes.bio.trim(),
      role: changes.role,
    })
    .eq("id", user.id)
    .select("id");

  if (error) {
    throw new Error(error.message);
  }

  if (!data?.length) {
    throw new Error(
      "Your profile could not be saved. Please try again.",
    );
  }
}

export type HistoryRow = HistoryRide & {
  rideId: string;
  canRate: boolean;
  departureTime: number;
};

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", {
    timeZone: "Africa/Cairo",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString("en-US", {
    timeZone: "Africa/Cairo",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export async function fetchRideHistory(): Promise<HistoryRow[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user) {
    throw new Error("Please log in to view your ride history.");
  }

  const { data: driverData, error: driverError } = await supabase
    .from("rides")
    .select("*")
    .eq("driver_id", user.id)
    .in("status", ["completed", "canceled"]);

  if (driverError) {
    throw new Error(driverError.message);
  }

  const driverRides = (driverData ?? []) as Ride[];

  const { data: requestsData, error: requestsError } = await supabase
    .from("ride_requests")
    .select("*")
    .eq("rider_id", user.id)
    .in("status", ["accepted", "canceled"]);

  if (requestsError) {
    throw new Error(requestsError.message);
  }

  const riderRequests = (requestsData ?? []) as RideRequest[];

  let riderRides: Ride[] = [];

  if (riderRequests.length > 0) {
    const rideIds = riderRequests.map((request) => request.ride_id);

    const { data, error: ridesError } = await supabase
      .from("rides")
      .select("*")
      .in("id", rideIds);

    if (ridesError) {
      throw new Error(ridesError.message);
    }

    riderRides = (data ?? []) as Ride[];
  }

  const completedRideIds: string[] = [];

  for (const ride of riderRides) {
    if (ride.status === "completed") {
      completedRideIds.push(ride.id);
    }
  }

  let ratedRideIds: string[] = [];

  if (completedRideIds.length > 0) {
    const { data: reviewsData, error: reviewsError } = await supabase
      .from("reviews")
      .select("ride_id")
      .eq("reviewer_id", user.id)
      .in("ride_id", completedRideIds);

    if (reviewsError) {
      throw new Error(reviewsError.message);
    }

    ratedRideIds = (reviewsData ?? []).map((review) => review.ride_id);
  }

  const driverHistory: HistoryRow[] = driverRides.map((ride) => ({
    id: `driver-${ride.id}`,
    rideId: ride.id,
    from: ride.pickup_point,
    to: ride.dropoff_point,
    date: formatDate(ride.departure_time),
    time: formatTime(ride.departure_time),
    role: "Driver",
    status: ride.status === "completed" ? "Completed" : "Canceled",
    otherUser: "",
    fare: ride.fare,
    rated: false,
    canRate: false,
    departureTime: new Date(ride.departure_time).getTime(),
  }));

  const riderHistory: HistoryRow[] = [];

  for (const request of riderRequests) {
    const ride = riderRides.find((item) => item.id === request.ride_id);

    if (!ride) {
      continue;
    }

    const canceled =
      request.status === "canceled" || ride.status === "canceled";

    if (!canceled && ride.status !== "completed") {
      continue;
    }

    const rated = ratedRideIds.includes(ride.id);

    riderHistory.push({
      id: `rider-${request.id}`,
      rideId: ride.id,
      from: ride.pickup_point,
      to: ride.dropoff_point,
      date: formatDate(ride.departure_time),
      time: formatTime(ride.departure_time),
      role: "Rider",
      status: canceled ? "Canceled" : "Completed",
      otherUser: "",
      fare: ride.fare,
      rated,
      canRate: !canceled && !rated,
      departureTime: new Date(ride.departure_time).getTime(),
    });
  }

  const history = [...driverHistory, ...riderHistory];

  history.sort((a, b) => b.departureTime - a.departureTime);

  return history;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<"changed" | "wrong-current"> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw new Error(userError.message);

  if (!user?.email) {
    throw new Error("Unable to verify your account.");
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (verifyError) return "wrong-current";

  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) throw new Error(updateError.message);

  return "changed";
}

export async function fetchMyReviews(): Promise<DisplayReview[]> {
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
  return result;
}

export type SavedReview = {
  id: string;
  reviewer_id: string;
  stars: number;
  comment: string;
  created_at: string;
};

export type DisplayReview = SavedReview & {
  from: string;
  date: string;
};

export type RatingRide = {
  rideId: string;
  reviewedUserId: string;
  name: string;
  from: string;
  to: string;
  date: string;
  isDriverRating: boolean;
};

export async function fetchRideToRate(
  rideId: string,
  reviewedUserId: string | undefined,
): Promise<RatingRide> {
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

  return {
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
  };
}

export async function submitReview(
  rideId: string,
  reviewedUserId: string,
  stars: number,
  comment: string,
  tags: string[],
): Promise<void> {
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
    ride_id: rideId,
    reviewer_id: user.id,
    reviewed_user_id: reviewedUserId,
    stars,
    comment: reviewText,
  });

  if (saveError) {
    if (saveError.code === "23505") {
      throw new Error("You already rated this ride.");
    }

    throw new Error(saveError.message);
  }
}

export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.rpc("delete_own_account");

  if (error) throw new Error(error.message);

  const keys = await AsyncStorage.getAllKeys();
  const appKeys = keys.filter((key) => key.startsWith("unicarpool_"));

  if (appKeys.length > 0) {
    await AsyncStorage.multiRemove(appKeys);
  }
}
