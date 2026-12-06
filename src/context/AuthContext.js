import React, { createContext, useContext, useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import { setRememberSession, supabase, supabaseConfigured } from "../services/supabase";
import { isAllowedAuthEmail } from "../services/authService";
import { unregisterPushToken } from "../services/pushNotifications";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) {
      setSessionLoading(false);
      return undefined;
    }

    let active = true;
    const processRecoveryUrl = async (url) => {
      if (!url) return false;
      const fragment = url.includes("#")
        ? url.split("#").slice(1).join("#")
        : url.split("?").slice(1).join("?");
      const params = new URLSearchParams(fragment);
      if (params.get("type") !== "recovery") return false;

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      if (!accessToken || !refreshToken) {
        throw new Error("The password reset link is incomplete or expired. Request a new one.");
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) throw error;
      if (!isAllowedAuthEmail(data.session?.user?.email)) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("This account is not allowed to use BALIK.");
      }
      if (active) {
        setSession(data.session);
        setRecoveryMode(true);
      }

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
      }
      return true;
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      if (nextSession && !isAllowedAuthEmail(nextSession.user.email)) {
        setSession(null);
        return;
      }
      setSession(nextSession);
    });

    const linkSubscription = Linking.addEventListener("url", ({ url }) => {
      processRecoveryUrl(url).catch((error) => {
        console.error("Could not open the password reset link:", error);
        if (active) setProfileError(error.message);
      });
    });

    const restoreSession = async () => {
      try {
        const initialUrl = Platform.OS === "web" && typeof window !== "undefined"
          ? window.location.href
          : await Linking.getInitialURL();
        const isRecoveryLink = await processRecoveryUrl(initialUrl);
        if (!isRecoveryLink) {
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;
          if (data.session && !isAllowedAuthEmail(data.session.user.email)) {
            const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
            if (signOutError) throw signOutError;
            if (active) setSession(null);
          } else if (active) {
            setSession(data.session);
          }
        }
      } catch (error) {
        console.error("Could not restore the Supabase session:", error);
        if (active) setProfileError(error.message);
      } finally {
        if (active) setSessionLoading(false);
      }
    };
    restoreSession();

    return () => {
      active = false;
      subscription.unsubscribe();
      linkSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      setProfileError("");
      setProfileLoading(false);
      return undefined;
    }

    let active = true;
    setProfileLoading(true);
    setProfileError("");

    supabase.from("profiles")
      .select("id, full_name, role")
      .eq("id", session.user.id)
      .single()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setProfile(data);
      })
      .catch((error) => {
        console.error("Could not load the signed-in user's profile:", error);
        if (active) {
          setProfile(null);
          setProfileError(error.message);
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => { active = false; };
  }, [session?.user?.id]);

  const signIn = async (email, password, rememberMe = true) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isAllowedAuthEmail(normalizedEmail)) {
      throw new Error("Students must use @cvsu.edu.ph. The designated admin email is also allowed.");
    }
    await setRememberSession(rememberMe);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) throw error;
    return data;
  };

  const signUp = async (fullName, email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isAllowedAuthEmail(normalizedEmail)) {
      throw new Error("Students must use @cvsu.edu.ph. Only the designated admin email may use another domain.");
    }
    const emailRedirectTo = Platform.OS === "web" && typeof window !== "undefined"
      ? window.location.origin
      : "balik://reset-password";
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo },
    });
    if (error) throw error;
    return data;
  };

  const sendPasswordReset = async (email) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isAllowedAuthEmail(normalizedEmail)) {
      throw new Error("Students must use @cvsu.edu.ph. The designated admin email is also allowed.");
    }
    const redirectTo = Platform.OS === "web" && typeof window !== "undefined"
      ? window.location.origin
      : "balik://reset-password";
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, { redirectTo });
    if (error) throw error;
  };

  const updatePassword = async (password) => {
    if (password.length < 8) {
      throw new Error("Use a password with at least 8 characters.");
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecoveryMode(false);
  };

  const signOut = async () => {
    if (session?.user?.id) await unregisterPushToken(session.user.id);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user || null,
        profile,
        loading: sessionLoading || profileLoading,
        profileError,
        recoveryMode,
        signIn,
        signUp,
        sendPasswordReset,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
