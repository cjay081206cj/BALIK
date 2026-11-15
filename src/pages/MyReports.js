import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import ItemCard from "../components/ItemCard";
import { useItems } from "../context/ItemContext";
import { colors } from "../styles/theme";

export default function MyReports({ onOpenItem }) {
  const { items } = useItems();
  const [filter, setFilter] = useState("All");
  // Demo version: reports are associated with the name entered when submitting.
  // A production version should filter by the authenticated user's ID.
  const visible = filter === "All" ? items : items.filter((item) => item.type === filter);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Navbar title="My reports" subtitle="Review the reports stored on this device." />
      <Text style={styles.notice}>Demo mode: this screen currently shows all locally saved reports. User accounts will be connected in a later version.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {["All", "Lost", "Found"].map((v) => (
          <TouchableOpacity key={v} onPress={() => setFilter(v)} style={[styles.filter, filter === v && styles.active]}>
            <Text style={[styles.filterText, filter === v && styles.activeText]}>{v}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={styles.count}>{visible.length} report(s)</Text>
      {visible.length === 0 ? <Text style={styles.empty}>You haven't submitted any reports yet.</Text> :
        visible.map((item) => <ItemCard key={item.id} item={item} onPress={() => onOpenItem(item)} />)}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 25 },
  notice: { color: colors.muted, fontSize: 10, lineHeight: 15, backgroundColor: colors.lightBlue, padding: 11, borderRadius: 10, marginBottom: 15 },
  filters: { gap: 8, paddingBottom: 12 },
  filter: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16 },
  active: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  activeText: { color: colors.white },
  count: { color: colors.muted, fontSize: 11, marginBottom: 10 },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 20 },
});