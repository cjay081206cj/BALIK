import React, { useState } from "react";
import { SafeAreaView, StatusBar, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { ItemProvider } from "./src/context/ItemContext";
import Home from "./src/pages/Home";
import BrowseItems from "./src/pages/BrowseItems";
import ReportItem from "./src/pages/ReportItem";
import MyReports from "./src/pages/MyReports";
import ItemDetails from "./src/pages/ItemDetails";
import { colors } from "./src/styles/theme";

function AppContent() {
  const [tab, setTab] = useState("Home");
  const [selectedItem, setSelectedItem] = useState(null);

  const openItem = (item) => setSelectedItem(item);
  const closeDetails = () => setSelectedItem(null);

  return (
    <SafeAreaView style={styles.safe}>
      <ExpoStatusBar style="dark" />
      {selectedItem ? (
        <ItemDetails item={selectedItem} onBack={closeDetails} />
      ) : (
        <>
          <View style={styles.header}>
            <View>
              <Text style={styles.brand}>BALIK</Text>
              <Text style={styles.tagline}>Lost something? Find it here.</Text>
            </View>
            <View style={styles.logoCircle}><Text style={styles.logoText}>B</Text></View>
          </View>

          <View style={styles.screen}>
            {tab === "Home" && <Home onBrowse={() => setTab("Browse")} onOpenItem={openItem} />}
            {tab === "Browse" && <BrowseItems onOpenItem={openItem} />}
            {tab === "Report" && <ReportItem onSubmitted={() => setTab("My Reports")} />}
            {tab === "My Reports" && <MyReports onOpenItem={openItem} />}
          </View>

          <View style={styles.nav}>
            {[
              ["Home", "⌂"],
              ["Browse", "⌕"],
              ["Report", "+"],
              ["My Reports", "▤"],
            ].map(([name, symbol]) => (
              <TouchableOpacity key={name} style={styles.navItem} onPress={() => setTab(name)}>
                <Text style={[styles.navSymbol, tab === name && styles.navActive]}>{symbol}</Text>
                <Text style={[styles.navLabel, tab === name && styles.navActive]}>{name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ItemProvider>
      <AppContent />
    </ItemProvider>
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
  nav: {
    flexDirection: "row", backgroundColor: colors.white, borderTopWidth: 1,
    borderTopColor: colors.border, paddingVertical: 9, paddingBottom: 12,
  },
  navItem: { flex: 1, alignItems: "center", gap: 2 },
  navSymbol: { fontSize: 21, color: colors.muted, fontWeight: "700" },
  navLabel: { fontSize: 10, color: colors.muted, fontWeight: "600" },
  navActive: { color: colors.blue },
});