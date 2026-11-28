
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
