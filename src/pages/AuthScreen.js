import React, { useState } from "react";
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { colors } from "../styles/theme";

export default function AuthScreen({ onAuthenticated }) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState("signIn");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const submit = async () => {
    setError("");
    setNotice("");
    if (mode === "signUp" && !fullName.trim()) {
      setError("Enter your name to create an account.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (mode === "signUp" && password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signIn") {
        await signIn(email.trim(), password);
        onAuthenticated();
      } else {
        const result = await signUp(fullName.trim(), email.trim(), password);
        if (result.session) {
          onAuthenticated();
        } else {
          setNotice("Account created. Check your email to confirm it, then sign in.");
          setMode("signIn");
        }
      }
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Navbar
        title={mode === "signIn" ? "Sign in" : "Create an account"}
        subtitle="Browse BALIK without an account. Sign in to report an item or make a claim."
      />
      {mode === "signUp" && (
        <TextInput
          style={styles.input}
          value={fullName}
          onChangeText={setFullName}
          placeholder="Full name"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
        />
      )}
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={colors.muted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor={colors.muted}
        secureTextEntry
        autoComplete={mode === "signIn" ? "current-password" : "new-password"}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!notice && <Text style={styles.notice}>{notice}</Text>}
      <TouchableOpacity disabled={busy} style={styles.button} onPress={submit}>
        <Text style={styles.buttonText}>{busy ? "Please wait..." : mode === "signIn" ? "Sign in" : "Create account"}</Text>
      </TouchableOpacity>
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>
          {mode === "signIn" ? "New to BALIK?" : "Already have an account?"}
        </Text>
        <TouchableOpacity
          onPress={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn");
            setError("");
            setNotice("");
          }}
        >
          <Text style={styles.switchAction}>{mode === "signIn" ? " Create account" : " Sign in"}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.adminNote}>Admin access is assigned by the project owner. Public sign-up creates a regular user account.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingBottom: 35 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 11, backgroundColor: colors.white, paddingHorizontal: 13, color: colors.text, fontSize: 13, marginBottom: 11 },
  button: { backgroundColor: colors.blue, borderRadius: 11, padding: 14, alignItems: "center", marginTop: 5 },
  buttonText: { color: colors.white, fontWeight: "900", fontSize: 13 },
  switchRow: { flexDirection: "row", justifyContent: "center", marginTop: 17 },
  switchText: { color: colors.muted, fontSize: 12 },
  switchAction: { color: colors.blue, fontSize: 12, fontWeight: "800" },
  error: { color: colors.red, fontSize: 12, marginBottom: 8 },
  notice: { color: colors.green, fontSize: 12, marginBottom: 8 },
  adminNote: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 19, textAlign: "center" },
});
