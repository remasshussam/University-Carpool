
  import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

  export type AppRole = "driver" | "rider";

  export type MockUser = {
    id: string;
    fullName: string;
    email: string;
    phoneNumber: string;
  };

  export type MockSession = {
    user: MockUser;
    role: AppRole;
  };

  export type AuthResult<T> =
    | { ok: true; data: T }
    | { ok: false; error: string };

  const ROLE_STORAGE_KEY = "unicarpool_role";

  export async function supabaseSignUp(
    fullName: string,
    email: string,
    phoneNumber: string,
    password: string,
  ): Promise<AuthResult<{ requiresEmailConfirmation: boolean }>> {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone_number: phoneNumber.replace(/\s/g, ""),
          },
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      if (!data.user) {
        return { ok: false, error: "Account could not be created." };
      }

      return {
        ok: true,
        data: {
          requiresEmailConfirmation: !data.session,
        },
      };
    } catch {
      return {
        ok: false,
        error: "Unable to connect to Supabase. Please try again.",
      };
    }
  }

  export async function supabaseSignIn(
    email: string,
    password: string,
    role: AppRole,
  ): Promise<AuthResult<MockSession>> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      if (!data.user || !data.session) {
        return { ok: false, error: "Unable to sign in." };
      }

      const user: MockUser = {
        id: data.user.id,
        fullName: String(data.user.user_metadata?.full_name ?? ""),
        email: data.user.email ?? "",
        phoneNumber: String(data.user.user_metadata?.phone_number ?? ""),
      };

      await AsyncStorage.setItem(ROLE_STORAGE_KEY, role);

      return {
        ok: true,
        data: {
          user,
          role,
        },
      };
    } catch {
      return {
        ok: false,
        error: "Unable to connect to Supabase. Please try again.",
      };
    }
  }

  export async function restoreSupabaseSession(): Promise<MockSession | null> {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session?.user) {
        return null;
      }

      const user = data.session.user;
      const savedRole = await AsyncStorage.getItem(ROLE_STORAGE_KEY);

      const restoredUser: MockUser = {
        id: user.id,
        fullName: String(user.user_metadata?.full_name ?? ""),
        email: user.email ?? "",
        phoneNumber: String(user.user_metadata?.phone_number ?? ""),
      };

      return {
        user: restoredUser,
        role: savedRole === "driver" ? "driver" : "rider",
      };
    } catch {
      return null;
    }
  }

  export async function supabaseRequestPasswordReset(
    email: string,
  ): Promise<AuthResult<{ sent: true }>> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
      );

      if (error) {
        return { ok: false, error: error.message };
      }

      return { ok: true, data: { sent: true } };
    } catch {
      return {
        ok: false,
        error: "Unable to connect to Supabase. Please try again.",
      };
    }
  }

  export async function supabaseVerifyResetCode(
    email: string,
    code: string,
  ): Promise<AuthResult<{ verified: true }>> {
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.trim(),
        type: "recovery",
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      return { ok: true, data: { verified: true } };
    } catch {
      return {
        ok: false,
        error: "Unable to connect to Supabase. Please try again.",
      };
    }
  }

  export async function supabaseUpdatePassword(
    newPassword: string,
  ): Promise<AuthResult<{ updated: true }>> {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      await supabase.auth.signOut();

      return { ok: true, data: { updated: true } };
    } catch {
      return {
        ok: false,
        error: "Unable to connect to Supabase. Please try again.",
      };
    }
  }

  export async function supabaseCancelPasswordReset(): Promise<void> {
    try {
      await supabase.auth.signOut();
    } catch {
      return;
    }
  }