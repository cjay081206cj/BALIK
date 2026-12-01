import React, { useMemo, useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import SearchBar from "../components/SearchBar";
import ItemCard from "../components/ItemCard";
import { useItems } from "../context/ItemContext";
import { filterItems } from "../services/itemService";
import { colors } from "../styles/theme";

export default function BrowseItems({ onOpenItem, hideNavbar = false }) {
  const { items, ready, error } = useItems();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All");
  const filtered = useMemo(
    () => filterItems(items.filter((item) => item.reviewStatus === "approved"), query, type, "All"),
    [items, query, type]
  );
  return (
    <ScrollView contentContainerStyle={styles.page}>
      {!hideNavbar && <Navbar title="Browse items" subtitle="Search through lost and found reports." />}
      <SearchBar value={query} onChangeText={setQuery} placeholder="Item, category, or location..." />
      <View style={styles.filters}>
        {["All", "Lost", "Found"].map((option) => (
          <TouchableOpacity key={option} onPress={() => setType(option)} style={[styles.filter, type === option && styles.selected]}>
            <Text style={[styles.filterText, type === option && styles.selectedText]}>{option}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.resultCount}>{filtered.length} item(s) found</Text>
      {error ? <Text style={styles.error}>Could not load reports: {error}</Text> :
        !ready ? <Text style={styles.empty}>Loading reports...</Text> :
        filtered.length === 0 ? <Text style={styles.empty}>No matching items. Try another search.</Text> :
        filtered.map((item) => <ItemCard key={item.id} item={item} onPress={() => onOpenItem(item)} />)}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 25 },
  filters: { flexDirection: "row", gap: 8, marginBottom: 14 },
  filter: { borderRadius: 20, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 17, backgroundColor: colors.white },
  selected: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  selectedText: { color: colors.white },
  resultCount: { color: colors.muted, fontSize: 11, marginBottom: 10 },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 20 },
  error: { color: colors.red, fontSize: 12, paddingVertical: 20 },
});