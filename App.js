import React, { useState } from "react";
import { SafeAreaView, StatusBar, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { ItemProvider } from "./src/context/ItemContext";
import Home from "./src/pages/Home";
import BrowseItems from "./src/pages/BrowseItems";
import ReportItem from "./src/pages/ReportItem";
import MyReports from "./src/pages/MyReports";
import ItemDetails from "./src/pages/ItemDetails";
import ClaimChat from "./src/pages/ClaimChat";
import AuthScreen from "./src/pages/AuthScreen";
import Account from "./src/pages/Account";
import AdminDashboard from "./src/pages/AdminDashboard";
import { supabaseConfigured } from "./src/services/supabase";
import { colors } from "./src/styles/theme";

function AppContent() {
  const [tab, setTab] = useState("Home");
  const [authReturnTab, setAuthReturnTab] = useState("Home");
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [chatReturnTab, setChatReturnTab] = useState("My Reports");
  const { user, profile, loading, profileError } = useAuth();

  const openRoute = (route) => {
    if ((route === "Report" || route === "My Reports") && !user) {
      setAuthReturnTab(route);
      setTab("Account");
      return;
    }
    if (route === "Admin" && profile?.role !== "admin") return;
    setSelectedItem(null);
    setTab(route);
  };

  const openItem = (item) => {
    setSelectedItem(item);
    setTab("Details");
  };

  const openChat = (claim, returnTab) => {
    setSelectedClaim(claim);
    setChatReturnTab(returnTab);
    setTab("Chat");
  };

  const routeToSignIn = (returnTo) => {
    setAuthReturnTab(returnTo);
    setTab("Account");
  };

  if (!supabaseConfigured) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.messagePage}>
          <Text style={styles.brand}>BALIK setup needed</Text>
          <Text style={styles.message}>
            Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.local, then restart Expo.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.messagePage}><Text style={styles.message}>Connecting to BALIK...</Text></View>
      </SafeAreaView>
    );
  }

  if (profileError) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.messagePage}>
          <Text style={styles.brand}>Account setup issue</Text>
          <Text style={styles.message}>{profileError}</Text>
          <Text style={styles.message}>Confirm the Supabase database setup has been applied, then sign out and sign in again.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const navItems = [
    ["Home", "⌂"],
    ["Browse", "⌕"],
    ["Report", "+"],
    ["My Reports", "▤"],
    ...(profile?.role === "admin" ? [["Admin", "⚙"]] : []),
    ["Account", user ? "●" : "○"],
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ExpoStatusBar style="dark" />
      {tab !== "Account" && tab !== "Details" && tab !== "Chat" && (
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>BALIK</Text>
            <Text style={styles.tagline}>Lost something? Find it here.</Text>
          </View>
          <View style={styles.logoCircle}><Text style={styles.logoText}>B</Text></View>
        </View>
      )}

      <View style={styles.screen}>
        {tab === "Account" && (
          user
            ? <Account />
            : <AuthScreen onAuthenticated={() => setTab(authReturnTab)} />
        )}
        {tab === "Details" && selectedItem && (
          <ItemDetails
            item={selectedItem}
            onBack={() => { setSelectedItem(null); setTab("Browse"); }}
            onSignIn={() => routeToSignIn("Details")}
          />
        )}
        {tab === "Chat" && selectedClaim && (
          <ClaimChat
            claim={selectedClaim}
            onBack={() => { setSelectedClaim(null); setTab(chatReturnTab); }}
          />
        )}
        {tab === "Home" && <Home onBrowse={() => openRoute("Browse")} onOpenItem={openItem} />}
        {tab === "Browse" && <BrowseItems onOpenItem={openItem} />}
        {tab === "Report" && <ReportItem onSubmitted={() => setTab("My Reports")} />}
        {tab === "My Reports" && (
          <MyReports onOpenItem={openItem} onOpenChat={(claim) => openChat(claim, "My Reports")} />
        )}
        {tab === "Admin" && profile?.role === "admin" && (
          <AdminDashboard onOpenChat={(claim) => openChat(claim, "Admin")} />
        )}
      </View>

      {tab !== "Details" && tab !== "Chat" && (
        <View style={styles.nav}>
          {navItems.map(([name, symbol]) => (
            <TouchableOpacity key={name} style={styles.navItem} onPress={() => openRoute(name)}>
              <Text style={[styles.navSymbol, tab === name && styles.navActive]}>{symbol}</Text>
              <Text style={[styles.navLabel, tab === name && styles.navActive]}>{name === "Account" && !user ? "Sign in" : name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ItemProvider>
        <AppContent />
      </ItemProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background, paddingTop: StatusBar.currentHeight || 0 },
  header: {
    paddingHorizontal: 22, paddingTop: 14, paddingBottom: 14,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: colors.white,
  },
  brand: { color: colors.navy, fontSize: 25, fontWeight: "900", letterSpacing: 2 },
  tagline: { color: colors.muted, fontSize: 12, marginTop: 2 },
  logoCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.lightBlue, alignItems: "center", justifyContent: "center" },
  logoText: { color: colors.navy, fontWeight: "900", fontSize: 20 },
  screen: { flex: 1 },
  messagePage: { flex: 1, justifyContent: "center", padding: 28 },
  message: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 12 },
  nav: {
    flexDirection: "row", backgroundColor: colors.white, borderTopWidth: 1,
    borderTopColor: colors.border, paddingVertical: 9, paddingBottom: 12,
  },
  navItem: { flex: 1, alignItems: "center", gap: 2 },
  navSymbol: { fontSize: 21, color: colors.muted, fontWeight: "700" },
  navLabel: { fontSize: 9, color: colors.muted, fontWeight: "600" },
  navActive: { color: colors.blue },
});
