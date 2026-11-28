
import type { AppRole } from "@/features/auth/authApi";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createNavigationContainerRef,
  type NavigatorScreenParams,
} from "@react-navigation/native";

export type DriverTabParams = {
  Home: undefined;
  MyRides: {
    tab?: "upcoming" | "completed" | "canceled";
    focus?: string;
  };
  CreateRide: undefined;
  Profile: undefined;
};

export type RiderTabParams = {
  Home: undefined;
  Search: undefined;
  MyRequests: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Login: { role?: AppRole } | undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  DriverTabs: NavigatorScreenParams<DriverTabParams> | undefined;
  RiderTabs: NavigatorScreenParams<RiderTabParams> | undefined;
  DriverRequests: { rideId?: string };
  EditCancelRide: { rideId: string };
  RideDetails: { rideId: number | string };
  RequestRide: { rideId: number | string };
  RiderNotifications: undefined;
  Profile: undefined;
  EditProfile: undefined;
  RideHistory: undefined;
  RateUser: {
    rideId: string;
    reviewedUserId?: string;
  };
  RatingsReviews: undefined;
  Settings: undefined;
  ChangePassword: undefined;
  PublicProfile: { userId: string };
  Notifications: undefined;
  ManageRequests: undefined;
  ChatList: undefined;
  Chat: {
    rideId: string;
    otherUserId: string;
    otherUserName: string;
  } | undefined;
  UpcomingRide: undefined;
  RideCompletion: { rideId: string } | undefined;
};

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

function resetTo(
  name: keyof RootStackParamList,
  params?: RootStackParamList[keyof RootStackParamList],
) {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.reset({
    index: 0,
    routes: [{ name, params }],
  });
}

export function navigateToLogin(preferredRole?: AppRole) {
  resetTo("Login", preferredRole ? { role: preferredRole } : undefined);
}

export function navigateToSignUp() {
  if (navigationRef.isReady()) {
    navigationRef.navigate("SignUp");
  }
}

export function navigateToForgotPassword() {
  if (navigationRef.isReady()) {
    navigationRef.navigate("ForgotPassword");
  }
}

export function navigateToDriverHome() {
  resetTo("DriverTabs");
}

export function navigateToRiderHome() {
  resetTo("RiderTabs");
}

export async function logoutToLogin() {
  try {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.warn("Logout failed, clearing local session:", error.message);
      await supabase.auth.signOut({ scope: "local" });
    }
  } catch (error) {
    console.warn("Logout failed:", error);
  }

  try {
    await AsyncStorage.removeItem("unicarpool_role");
  } catch {
  }

  resetTo("Login");
}

export function navigateToCreateRide() {
  if (navigationRef.isReady()) {
    navigationRef.navigate("DriverTabs", {
      screen: "CreateRide",
    });
  }
}

export function navigateToMyRides(tab?: "upcoming" | "completed" | "canceled") {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.navigate("DriverTabs", {
    screen: "MyRides",
    params: tab ? { tab, focus: String(Date.now()) } : {},
  });
}

export function navigateToManageRequests(rideId?: string) {
  if (navigationRef.isReady()) {
    navigationRef.navigate("DriverRequests", { rideId });
  }
}

export function navigateToEditCancelRide(rideId: string) {
  if (navigationRef.isReady()) {
    navigationRef.navigate("EditCancelRide", { rideId });
  }
}

export async function navigateToProfile() {
  if (!navigationRef.isReady()) {
    return;
  }

  try {
    const role = await AsyncStorage.getItem("unicarpool_role");

    if (!navigationRef.isReady()) {
      return;
    }

    if (role === "rider") {
      navigationRef.navigate("RiderTabs", {
        screen: "Profile",
      });
      return;
    }

    if (role === "driver") {
      navigationRef.navigate("DriverTabs", {
        screen: "Profile",
      });
      return;
    }

    const state = navigationRef.getRootState();

    const currentTab = [...(state?.routes ?? [])]
      .reverse()
      .find(
        (route) => route.name === "RiderTabs" || route.name === "DriverTabs",
      );

    if (currentTab?.name === "RiderTabs") {
      navigationRef.navigate("RiderTabs", {
        screen: "Profile",
      });
    } else if (currentTab?.name === "DriverTabs") {
      navigationRef.navigate("DriverTabs", {
        screen: "Profile",
      });
    }
  } catch (error) {
    console.warn("Unable to open profile:", error);
  }
}

export function navigateToNotifications() {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.navigate("Notifications");
}
