import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { colors } from "../styles/theme";

export default function Account({ hideNavbar = false }) {
  const { user, profile, signOut } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSignOut = async () => {
    setBusy(true);
    setError("");
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      {!hideNavbar && <Navbar title="Your account" subtitle="Your BALIK sign-in details." />}
      <View style={styles.card}>
        <Text style={styles.name}>{profile?.full_name || "BALIK user"}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <Text style={styles.role}>{profile?.role === "admin" ? "Administrator" : "User"}</Text>
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <TouchableOpacity disabled={busy} style={styles.button} onPress={handleSignOut}>
        <Text style={styles.buttonText}>{busy ? "Signing out..." : "Sign out"}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 20 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16 },
  name: { color: colors.navy, fontSize: 18, fontWeight: "900" },
  email: { color: colors.muted, fontSize: 12, marginTop: 5 },
  role: { color: colors.blue, fontSize: 11, fontWeight: "800", marginTop: 12 },
  button: { backgroundColor: colors.navy, borderRadius: 11, padding: 14, alignItems: "center", marginTop: 16 },
  buttonText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  error: { color: colors.red, marginTop: 12, fontSize: 12 },
});
