import React, { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  Alert,
  useWindowDimensions,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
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
import { usePushNotifications } from "./src/hooks/usePushNotifications";

const USER_NAV_ITEMS = [
  ["Home", "⌂"],
  ["Browse", "⌕"],
  ["Report", "+"],
  ["My Reports", "▤"],
];

function AppContent() {
  const [tab, setTab] = useState("Home");
  const [authReturnTab, setAuthReturnTab] = useState("Home");
  const [selectedItem, setSelectedItem] = useState(null);
  const [detailReturnTab, setDetailReturnTab] = useState("Browse");
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [chatReturnTab, setChatReturnTab] = useState("My Reports");
  const { user, profile, loading, profileError, recoveryMode, signOut } = useAuth();
  usePushNotifications(user?.id);
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const openRoute = (route) => {
    setAccountMenuOpen(false);
    if ((route === "Report" || route === "My Reports") && !user) {
      setAuthReturnTab(route);
      setTab("Account");
      return;
    }
    if (route === "Admin" && profile?.role !== "admin") return;
    setSelectedItem(null);
    setSelectedClaim(null);
    setTab(route);
  };

  const openItem = (item, returnTab) => {
    setSelectedItem(item);
    setSelectedClaim(null);
    setDetailReturnTab(returnTab);
    setTab("Details");
  };

  const openChat = (claim, returnTab) => {
    if (profile?.role === "admin") return;
    setSelectedItem(null);
    setSelectedClaim(claim);
    setChatReturnTab(returnTab);
    setTab("Chat");
  };

  const routeToSignIn = (returnTo) => {
    setAccountMenuOpen(false);
    setAuthReturnTab(returnTo);
    setTab("Account");
  };
  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch (signOutError) {
      Alert.alert("Could not sign out", signOutError.message);
    } finally {
      setSigningOut(false);
    }
  };
  const isAuthScreen = !user || recoveryMode;
  const isAdmin = profile?.role === "admin";
  const activeTab = isAdmin && ["Home", "Browse", "Report", "My Reports", "Chat"].includes(tab) ? "Admin" : tab;
  const isAdminDashboard = isAdmin && activeTab === "Admin";
  const activeNavTab = activeTab === "Details" ? detailReturnTab
    : activeTab === "Chat" ? chatReturnTab
      : activeTab;
  const pageTitle = {
    Home: "Home",
    Browse: "Browse items",
    Report: "Report an item",
    "My Reports": "My reports",
    Account: "Account",
    Details: "Item details",
    Chat: "Conversation",
  }[activeTab] || "BALIK";

  const renderPage = () => {
    if (activeTab === "Account") return <Account hideNavbar />;
    if (activeTab === "Details" && selectedItem) {
      return (
        <ItemDetails
          item={selectedItem}
          onBack={() => { setSelectedItem(null); setTab(detailReturnTab); }}
          onSignIn={() => routeToSignIn("Details")}
        />
      );
    }
    if (activeTab === "Chat" && selectedClaim) {
      return (
        <ClaimChat
          claim={selectedClaim}
          onBack={() => { setSelectedClaim(null); setTab(chatReturnTab); }}
          hideNavbar
        />
      );
    }
    if (activeTab === "Home") {
      return (
        <Home
          onBrowse={() => openRoute("Browse")}
          onReport={() => openRoute("Report")}
          onOpenItem={(item) => openItem(item, "Home")}
        />
      );
    }
    if (activeTab === "Browse") {
      return <BrowseItems onOpenItem={(item) => openItem(item, "Browse")} hideNavbar />;
    }
    if (activeTab === "Report") {
      return <ReportItem onSubmitted={() => setTab("My Reports")} hideNavbar />;
    }
    if (activeTab === "My Reports") {
      return (
        <MyReports
          onOpenItem={(item) => openItem(item, "My Reports")}
          onOpenChat={(claim) => openChat(claim, "My Reports")}
          hideNavbar
        />
      );
    }
    return null;
  };

  const renderNavigation = () => USER_NAV_ITEMS.map(([name, symbol]) => (
    <TouchableOpacity
      key={name}
      style={[
        styles.portalNavItem,
        wide ? styles.portalNavItemWide : styles.portalNavItemMobile,
        activeNavTab === name && styles.portalNavItemActive,
        activeNavTab === name && (wide ? styles.portalNavItemActiveWide : styles.portalNavItemActiveMobile),
      ]}
      onPress={() => openRoute(name)}
    >
      <Text style={[
        styles.portalNavSymbol,
        wide ? styles.portalNavSymbolWide : styles.portalNavSymbolMobile,
        activeNavTab === name && styles.portalNavTextActive,
      ]}>
        {symbol}
      </Text>
      <Text style={[
        styles.portalNavLabel,
        wide ? styles.portalNavLabelWide : styles.portalNavLabelMobile,
        activeNavTab === name && styles.portalNavTextActive,
      ]}>
        {name}
      </Text>
    </TouchableOpacity>
  ));

  const renderStudentAccount = () => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Student account menu"
      style={styles.portalUser}
      onPress={() => setAccountMenuOpen((open) => !open)}
    >
      <View style={styles.portalAvatar}>
        <Text style={styles.portalAvatarText}>{(profile?.full_name || "U").charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.portalUserInfo}>
        <Text numberOfLines={1} style={styles.portalUserName}>{profile?.full_name || "BALIK user"}</Text>
        <Text style={styles.portalCaption}>Student account</Text>
      </View>
      <Text style={styles.portalAccountChevron}>{accountMenuOpen ? "⌃" : "⌄"}</Text>
    </TouchableOpacity>
  );

  const renderAccountMenu = () => (
    <View style={[styles.portalAccountMenu, wide ? styles.portalAccountMenuWide : styles.portalAccountMenuMobile]}>
      <Text numberOfLines={1} style={styles.portalAccountName}>{profile?.full_name || "BALIK user"}</Text>
      <Text numberOfLines={1} style={styles.portalAccountEmail}>{user?.email}</Text>
      <View style={styles.portalAccountDivider} />
      <TouchableOpacity
        accessibilityRole="button"
        disabled={signingOut}
        style={styles.portalSignOutButton}
        onPress={handleSignOut}
      >
        <Text style={styles.portalSignOutText}>{signingOut ? "Signing out..." : "Sign out"}</Text>
      </TouchableOpacity>
    </View>
  );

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

  return (
    <SafeAreaView style={styles.safe}>
      <ExpoStatusBar style="dark" />
      <View style={styles.screen}>
        {isAuthScreen ? (
          <AuthScreen onAuthenticated={() => setTab(authReturnTab)} />
        ) : isAdminDashboard ? (
          <AdminDashboard />
        ) : isAdmin ? (
          <Account />
        ) : (
          <View style={[styles.portalLayout, !wide && styles.portalLayoutMobile]}>
            {wide && (
              <View style={styles.portalSidebar}>
                <View>
                  <View style={styles.portalBrandBlock}>
                    <Text style={styles.portalBrand}>BALIK</Text>
                    <Text style={styles.portalSubtitle}>Lost & Found</Text>
                    <Text style={styles.portalCaption}>STUDENT PORTAL</Text>
                  </View>
                  <Text style={styles.portalSectionLabel}>PAGES</Text>
                  {renderNavigation()}
                </View>
                <View style={styles.portalSidebarAccount}>
                  {accountMenuOpen && renderAccountMenu()}
                  {renderStudentAccount()}
                </View>
              </View>
            )}
            <View style={styles.portalContent}>
              <View style={[styles.portalHeader, wide && styles.portalHeaderWide]}>
                <View>
                  <Text style={styles.portalBreadcrumb}>BALIK / STUDENT PORTAL</Text>
                  <Text style={styles.portalPageTitle}>{pageTitle}</Text>
                </View>
              </View>
              {!wide && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.portalMobileNavigation}
                  contentContainerStyle={styles.portalMobileNavigationContent}
                >
                  {renderNavigation()}
                </ScrollView>
              )}
              <View style={[styles.portalPageContent, wide && styles.portalPageContentWide]}>
                {renderPage()}
              </View>
            </View>
            {!wide && (
              <View style={styles.portalMobileAccount}>
                {accountMenuOpen && renderAccountMenu()}
                {renderStudentAccount()}
              </View>
            )}
          </View>
        )}
      </View>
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
  brand: { color: colors.navy, fontSize: 25, fontWeight: "900", letterSpacing: 2 },
  screen: { flex: 1 },
  messagePage: { flex: 1, justifyContent: "center", padding: 28 },
  message: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 12 },
  portalLayout: { flex: 1, flexDirection: "row", backgroundColor: colors.background },
  portalLayoutMobile: { flexDirection: "column" },
  portalSidebar: { width: 218, backgroundColor: colors.navy, paddingHorizontal: 14, paddingVertical: 16, justifyContent: "space-between" },
  portalSidebarAccount: { position: "relative", zIndex: 30, marginTop: 16 },
  portalBrandBlock: { paddingHorizontal: 10, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: colors.blue },
  portalBrand: { color: colors.white, fontSize: 22, fontWeight: "900", letterSpacing: 1.5 },
  portalSubtitle: { color: colors.lightBlue, fontSize: 11, marginTop: 4 },
  portalCaption: { color: colors.lightBlue, fontSize: 9, marginTop: 4 },
  portalSectionLabel: { color: colors.lightBlue, fontSize: 9, fontWeight: "900", letterSpacing: 1, marginTop: 20, marginBottom: 8, paddingHorizontal: 10 },
  portalNavItem: { borderRadius: 9, marginBottom: 5 },
  portalNavItemWide: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 12, paddingHorizontal: 10, borderLeftWidth: 3, borderLeftColor: "transparent" },
  portalNavItemMobile: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  portalNavItemActive: { backgroundColor: colors.blue },
  portalNavItemActiveWide: { borderLeftColor: colors.lightBlue },
  portalNavItemActiveMobile: { borderColor: colors.blue },
  portalNavSymbol: { fontWeight: "800" },
  portalNavSymbolWide: { color: colors.lightBlue, fontSize: 14, width: 16, textAlign: "center" },
  portalNavSymbolMobile: { color: colors.muted, fontSize: 13 },
  portalNavLabel: { fontWeight: "700" },
  portalNavLabelWide: { color: colors.lightBlue, fontSize: 11 },
  portalNavLabelMobile: { color: colors.muted, fontSize: 10 },
  portalNavTextActive: { color: colors.white, fontWeight: "900" },
  portalUser: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 9, padding: 9, borderRadius: 10, backgroundColor: colors.blue },
  portalAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lightBlue, alignItems: "center", justifyContent: "center" },
  portalAvatarText: { color: colors.navy, fontWeight: "900", fontSize: 12 },
  portalUserInfo: { flex: 1 },
  portalUserName: { color: colors.white, fontSize: 10, fontWeight: "800" },
  portalAccountChevron: { color: colors.white, fontSize: 14, fontWeight: "900" },
  portalContent: { flex: 1 },
  portalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  portalHeaderWide: { width: "100%", maxWidth: 1500, alignSelf: "center", paddingHorizontal: 24, paddingTop: 18 },
  portalBreadcrumb: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.6 },
  portalPageTitle: { color: colors.text, fontSize: 19, fontWeight: "900", marginTop: 4 },
  portalMobileNavigation: { height: 44, flexGrow: 0, marginBottom: 10 },
  portalMobileNavigationContent: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingBottom: 2 },
  portalMobileAccount: { position: "relative", zIndex: 30, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  portalAccountMenu: { position: "absolute", bottom: 56, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 11, padding: 12, zIndex: 50, elevation: 8, shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 10 },
  portalAccountMenuWide: { left: 0, width: "100%" },
  portalAccountMenuMobile: { left: 16, right: 16 },
  portalAccountName: { color: colors.text, fontSize: 11, fontWeight: "900" },
  portalAccountEmail: { color: colors.muted, fontSize: 9, marginTop: 4 },
  portalAccountDivider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  portalSignOutButton: { backgroundColor: colors.lightBlue, borderRadius: 8, paddingVertical: 9, alignItems: "center" },
  portalSignOutText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  portalPageContent: { flex: 1, width: "100%" },
  portalPageContentWide: { maxWidth: 1500, alignSelf: "center" },
});
