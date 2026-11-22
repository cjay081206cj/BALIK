import React, { useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import ItemCard from "../components/ItemCard";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { colors } from "../styles/theme";

export default function MyReports({ onOpenItem, onOpenChat }) {
  const { items, claims, error } = useItems();
  const { user } = useAuth();
  const [filter, setFilter] = useState("All");
  const mine = items.filter((item) => item.createdBy === user?.id);
  const visible = filter === "All" ? mine : mine.filter((item) => item.type === filter);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Navbar title="My reports" subtitle="Review reports submitted by your account." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {["All", "Lost", "Found"].map((v) => (
          <TouchableOpacity key={v} onPress={() => setFilter(v)} style={[styles.filter, filter === v && styles.active]}>
            <Text style={[styles.filterText, filter === v && styles.activeText]}>{v}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={styles.count}>{visible.length} report(s)</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {visible.length === 0 ? <Text style={styles.empty}>You haven't submitted any reports yet.</Text> :
        visible.map((item) => <ItemCard key={item.id} item={item} onPress={() => onOpenItem(item)} />)}
      <Text style={styles.section}>My claim chats</Text>
      {claims.length === 0 ? <Text style={styles.empty}>You haven't made any claims yet.</Text> :
        claims.map((claim) => (
          <View key={claim.id} style={styles.claimCard}>
            <View style={styles.claimInfo}>
              <Text style={styles.claimTitle}>{claim.items?.title || "Item claim"}</Text>
              <Text style={styles.claimStatus}>{claim.status}</Text>
            </View>
            <TouchableOpacity style={styles.chatButton} onPress={() => onOpenChat(claim)}>
              <Text style={styles.chatText}>Open chat</Text>
            </TouchableOpacity>
          </View>
        ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 25 },
  filters: { gap: 8, paddingBottom: 12 },
  filter: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16 },
  active: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  activeText: { color: colors.white },
  count: { color: colors.muted, fontSize: 11, marginBottom: 10 },
  section: { color: colors.navy, fontSize: 15, fontWeight: "900", marginTop: 16, marginBottom: 10 },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 20 },
  claimCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.white, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12, marginBottom: 9 },
  claimInfo: { flex: 1 },
  claimTitle: { color: colors.text, fontSize: 12, fontWeight: "800" },
  claimStatus: { color: colors.muted, fontSize: 10, marginTop: 4, textTransform: "capitalize" },
  chatButton: { backgroundColor: colors.lightBlue, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, marginLeft: 8 },
  chatText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  error: { color: colors.red, fontSize: 11, marginBottom: 8 },
});