import React from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import ItemCard from "../components/ItemCard";
import { useItems } from "../context/ItemContext";
import { colors } from "../styles/theme";

export default function Home({ onBrowse, onOpenItem }) {
  const { items, ready, error } = useItems();
  const lostCount = items.filter((x) => x.type === "Lost" && x.status !== "Returned" && x.status !== "Archived").length;
  const foundCount = items.filter((x) => x.type === "Found" && x.status !== "Returned" && x.status !== "Archived").length;
  const recentItems = items.filter((item) => item.status !== "Archived");

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>CAMPUS LOST & FOUND</Text>
        <Text style={styles.heroTitle}>Lost something?{"\n"}Let's bring it back.</Text>
        <Text style={styles.heroText}>Report missing belongings or help return an item to its owner.</Text>
        <TouchableOpacity style={styles.heroButton} onPress={onBrowse}>
          <Text style={styles.heroButtonText}>Explore items  →</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.stats}>
        <View style={styles.statCard}><Text style={styles.statNumber}>{lostCount}</Text><Text style={styles.statLabel}>Lost reports</Text></View>
        <View style={styles.statCard}><Text style={styles.statNumber}>{foundCount}</Text><Text style={styles.statLabel}>Found items</Text></View>
        <View style={styles.statCard}><Text style={styles.statNumber}>{items.filter((x) => x.status === "Returned").length}</Text><Text style={styles.statLabel}>Returned</Text></View>
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Recently reported</Text>
        <TouchableOpacity onPress={onBrowse}><Text style={styles.seeAll}>See all</Text></TouchableOpacity>
      </View>
      {error ? <Text style={styles.empty}>Could not load reports: {error}</Text> :
        !ready ? <Text style={styles.empty}>Loading reports...</Text> :
        recentItems.length === 0 ? <Text style={styles.empty}>No reports yet. Be the first to submit one.</Text> :
        recentItems.slice(0, 4).map((item) => <ItemCard key={item.id} item={item} onPress={() => onOpenItem(item)} />)}
      <Text style={styles.footer}>BALIK · Helping campus belongings find their way home.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 25 },
  hero: { backgroundColor: colors.navy, borderRadius: 20, padding: 21, marginBottom: 16 },
  eyebrow: { color: "#A9D5EF", fontSize: 9, fontWeight: "900", letterSpacing: 1.7 },
  heroTitle: { color: colors.white, fontSize: 26, fontWeight: "900", lineHeight: 32, marginTop: 13 },
  heroText: { color: "#D6E2EC", fontSize: 12, lineHeight: 19, marginTop: 9, maxWidth: 270 },
  heroButton: { backgroundColor: "#B9DDF2", paddingVertical: 11, paddingHorizontal: 15, borderRadius: 10, alignSelf: "flex-start", marginTop: 17 },
  heroButtonText: { color: colors.navy, fontWeight: "800", fontSize: 12 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 22 },
  statCard: { flex: 1, backgroundColor: colors.white, borderRadius: 13, padding: 12, borderWidth: 1, borderColor: colors.border },
  statNumber: { fontSize: 22, fontWeight: "900", color: colors.navy },
  statLabel: { color: colors.muted, fontSize: 9, marginTop: 3 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: colors.text },
  seeAll: { color: colors.blue, fontWeight: "800", fontSize: 11 },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 18 },
  footer: { color: colors.muted, fontSize: 10, textAlign: "center", marginTop: 14 },
});