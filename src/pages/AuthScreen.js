import React, { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StyleSheet,
} from "react-native";
import { getAuthErrorMessage, isAllowedAuthEmail } from "../services/authService";
import { useAuth } from "../context/AuthContext";
import { colors } from "../styles/theme";

export default function AuthScreen({ onAuthenticated }) {
  const {
    signIn,
    signUp,
    sendPasswordReset,
    updatePassword,
    recoveryMode,
  } = useAuth();
  const [mode, setMode] = useState(recoveryMode ? "resetPassword" : "signIn");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (recoveryMode) {
      setMode("resetPassword");
      setError("");
      setNotice("");
    }
  }, [recoveryMode]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPassword("");
    setConfirmPassword("");
    setError("");
    setNotice("");
  };

  const submit = async () => {
    setError("");
    setNotice("");
    const normalizedEmail = email.trim().toLowerCase();

    if (mode !== "resetPassword") {
      if (!normalizedEmail) {
        setError("Enter your email address.");
        return;
      }
      if (!isAllowedAuthEmail(normalizedEmail)) {
        setError("Students must use @cvsu.edu.ph. Only the designated admin email may use another domain.");
        return;
      }
    }
    if (mode === "signUp" && !fullName.trim()) {
      setError("Enter your name to create an account.");
      return;
    }
    if (mode === "signIn" && !password) {
      setError("Enter your password.");
      return;
    }
    if ((mode === "signUp" || mode === "resetPassword") && password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if ((mode === "signUp" || mode === "resetPassword") && password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signIn") {
        await signIn(normalizedEmail, password, rememberMe);
        onAuthenticated();
      } else if (mode === "signUp") {
        const result = await signUp(fullName.trim(), normalizedEmail, password);
        if (result.session) {
          onAuthenticated();
        } else {
          setNotice("Account created. Check your CvSU email to confirm it, then sign in.");
          setMode("signIn");
          setPassword("");
          setConfirmPassword("");
        }
      } else if (mode === "forgotPassword") {
        await sendPasswordReset(normalizedEmail);
        setNotice("If an account exists for that CvSU email, a password reset link has been sent.");
      } else {
        await updatePassword(password);
        Alert.alert("Password updated", "Your password has been changed.");
        onAuthenticated();
      }
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signIn"
    ? "Sign in"
    : mode === "signUp"
      ? "Create your account"
      : mode === "forgotPassword"
        ? "Forgot password?"
        : "Reset password";
  const subtitle = mode === "signIn"
    ? "Use your registered email to track your reports."
    : mode === "signUp"
      ? "Students need a CvSU email; the designated admin uses its authorized email."
      : mode === "forgotPassword"
        ? "We will send a secure password reset link to your email."
        : "Choose a new password for your account.";
  const heroTitle = mode === "signUp"
    ? "Join the campus.\nHelp items find home."
    : mode === "forgotPassword" || mode === "resetPassword"
      ? "Let's get you\nback to BALIK."
      : "Welcome back.\nLet's bring it back.";

  return (
    <KeyboardAvoidingView
      style={styles.keyboard}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.brandBlock}>
            <View style={styles.logo}><Text style={styles.logoText}>B</Text></View>
            <View>
              <Text style={styles.brand}>BALIK</Text>
              <Text style={styles.brandSubtitle}>Lost something? Find it here.</Text>
            </View>
          </View>
          <Text style={styles.heroEyebrow}>CAMPUS LOST & FOUND</Text>
          <Text style={styles.heroTitle}>{heroTitle}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          {mode === "signUp" && (
            <View style={styles.field}>
              <Text style={styles.label}>Full name</Text>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your full name"
                placeholderTextColor={colors.muted}
                autoCapitalize="words"
                autoComplete="name"
                editable={!busy}
              />
            </View>
          )}

          {mode !== "resetPassword" && (
            <View style={styles.field}>
              <Text style={styles.label}>Email address</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="name@cvsu.edu.ph"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                editable={!busy}
              />
            </View>
          )}

          {mode !== "forgotPassword" && (
            <View style={styles.field}>
              <Text style={styles.label}>{mode === "resetPassword" ? "New password" : "Password"}</Text>
              <View style={styles.passwordBox}>
                <TextInput
                  style={styles.passwordInput}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={mode === "signIn" ? "Enter your password" : "At least 8 characters"}
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!passwordVisible}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                  editable={!busy}
                />
                <TouchableOpacity onPress={() => setPasswordVisible((visible) => !visible)} disabled={busy}>
                  <Text style={styles.passwordToggle}>{passwordVisible ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {(mode === "signUp" || mode === "resetPassword") && (
            <View style={styles.field}>
              <Text style={styles.label}>Confirm password</Text>
              <View style={styles.passwordBox}>
                <TextInput
                  style={styles.passwordInput}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter your password"
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!confirmPasswordVisible}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  editable={!busy}
                />
                <TouchableOpacity onPress={() => setConfirmPasswordVisible((visible) => !visible)} disabled={busy}>
                  <Text style={styles.passwordToggle}>{confirmPasswordVisible ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {mode === "signIn" && (
            <View style={styles.optionsRow}>
              <TouchableOpacity
                style={styles.rememberOption}
                onPress={() => setRememberMe((remember) => !remember)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberMe }}
                disabled={busy}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                  {rememberMe && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.optionText}>Remember me</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => switchMode("forgotPassword")} disabled={busy}>
                <Text style={styles.link}>Forgot password?</Text>
              </TouchableOpacity>
            </View>
          )}

          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!notice && <Text style={styles.notice}>{notice}</Text>}

          <TouchableOpacity disabled={busy} style={styles.button} onPress={submit}>
            <Text style={styles.buttonText}>
              {busy
                ? "Please wait..."
                : mode === "signIn"
                  ? "Sign in"
                  : mode === "signUp"
                    ? "Create account"
                    : mode === "forgotPassword"
                      ? "Send reset link"
                      : "Update password"}
            </Text>
          </TouchableOpacity>

          {mode === "forgotPassword" && (
            <TouchableOpacity style={styles.backLink} onPress={() => switchMode("signIn")} disabled={busy}>
              <Text style={styles.link}>← Back to sign in</Text>
            </TouchableOpacity>
          )}
          {mode === "resetPassword" && (
            <Text style={styles.resetHint}>Password must contain at least 8 characters.</Text>
          )}
        </View>
        <View style={styles.footer}>
          {(mode === "signIn" || mode === "signUp") ? (
            <View style={styles.switchRow}>
              <Text style={styles.switchText}>
                {mode === "signIn" ? "New here?" : "Already have an account?"}
              </Text>
              <TouchableOpacity
                onPress={() => switchMode(mode === "signIn" ? "signUp" : "signIn")}
                disabled={busy}
              >
                <Text style={styles.link}>{mode === "signIn" ? " Create an account" : " Sign in"}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.emailNote}>Students must use @cvsu.edu.ph; the designated admin may use its authorized email.</Text>
          )}
          <Text style={styles.adminNote}>Administrator accounts are assigned by the project owner.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  page: { flexGrow: 1, backgroundColor: colors.background, paddingHorizontal: 20, paddingBottom: 28 },
  hero: { minHeight: 315, marginHorizontal: -20, marginBottom: 0, paddingTop: 32, paddingHorizontal: 28, paddingBottom: 94, backgroundColor: colors.navy, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  brandBlock: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 28 },
  logo: { width: 40, height: 40, borderRadius: 11, backgroundColor: colors.lightBlue, alignItems: "center", justifyContent: "center" },
  logoText: { color: colors.navy, fontWeight: "900", fontSize: 22 },
  brand: { color: colors.white, fontSize: 20, fontWeight: "900", letterSpacing: 2 },
  brandSubtitle: { color: colors.lightBlue, fontSize: 10, marginTop: 2 },
  heroEyebrow: { color: colors.lightBlue, fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  heroTitle: { color: colors.white, fontSize: 30, lineHeight: 35, fontWeight: "900", marginTop: 10 },
  card: { width: "100%", maxWidth: 470, alignSelf: "center", marginTop: -76, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 20, shadowColor: colors.navy, shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  title: { color: colors.navy, fontSize: 20, fontWeight: "900" },
  subtitle: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 3, marginBottom: 4 },
  field: { marginTop: 12 },
  label: { color: colors.text, fontSize: 10, fontWeight: "800", marginBottom: 6 },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.white, paddingHorizontal: 12, color: colors.text, fontSize: 12 },
  passwordBox: { minHeight: 46, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 12 },
  passwordInput: { flex: 1, minHeight: 44, color: colors.text, fontSize: 12 },
  passwordToggle: { color: colors.blue, fontSize: 10, fontWeight: "800", paddingLeft: 8 },
  optionsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 13 },
  rememberOption: { flexDirection: "row", alignItems: "center", gap: 7 },
  checkbox: { width: 16, height: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  checkboxChecked: { backgroundColor: colors.blue, borderColor: colors.blue },
  checkmark: { color: colors.white, fontSize: 11, fontWeight: "900", lineHeight: 14 },
  optionText: { color: colors.muted, fontSize: 10 },
  link: { color: colors.blue, fontSize: 10, fontWeight: "800" },
  button: { minHeight: 46, backgroundColor: colors.navy, borderRadius: 9, padding: 13, alignItems: "center", justifyContent: "center", marginTop: 18 },
  buttonText: { color: colors.white, fontWeight: "900", fontSize: 12 },
  switchRow: { flexDirection: "row", justifyContent: "center", marginTop: 16 },
  switchText: { color: colors.muted, fontSize: 10 },
  backLink: { alignSelf: "center", marginTop: 15 },
  error: { color: colors.red, fontSize: 11, lineHeight: 16, marginTop: 12 },
  notice: { color: colors.green, fontSize: 11, lineHeight: 16, marginTop: 12 },
  resetHint: { color: colors.muted, fontSize: 10, textAlign: "center", marginTop: 13 },
  footer: { width: "100%", maxWidth: 470, alignSelf: "center", marginTop: 16 },
  emailNote: { color: colors.muted, fontSize: 9, textAlign: "center" },
  adminNote: { color: colors.muted, fontSize: 9, lineHeight: 14, marginTop: 8, textAlign: "center" },
});
