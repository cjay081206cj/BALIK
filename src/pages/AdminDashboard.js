import React, { useState } from "react";
import { Alert, ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";
import { useItems } from "../context/ItemContext";
import { colors } from "../styles/theme";

export default function AdminDashboard({ onOpenChat }) {
  const { items, claims, ready, error, refresh, resolveClaim, updateItemStatus } = useItems();
  const [busyId, setBusyId] = useState("");
  const [itemView, setItemView] = useState("Active");
  const visibleItems = items.filter((item) => itemView === "Archived" ? item.status === "Archived" : item.status !== "Archived");

  const handleClaim = async (claim, status) => {
    setBusyId(claim.id);
    try {
      await resolveClaim(claim.id, status);
      Alert.alert("Claim updated", status === "approved" ? "The item was marked as returned." : "The claim was rejected.");
    } catch (updateError) {
      Alert.alert("Could not update claim", updateError.message);
    } finally {
      setBusyId("");
    }
  };

  const changeItemStatus = async (item, status) => {
    setBusyId(item.id);
    try {
      await updateItemStatus(item.id, status);
    } catch (updateError) {
      Alert.alert("Could not update item", updateError.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.headingRow}>
        <Navbar title="Admin dashboard" subtitle="Review claims and manage item statuses." />
        <TouchableOpacity style={styles.refresh} onPress={() => refresh().catch((refreshError) => Alert.alert("Refresh failed", refreshError.message))}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!ready ? <Text style={styles.empty}>Loading admin data...</Text> : (
        <>
          <Text style={styles.section}>Claim conversations ({claims.length})</Text>
          {claims.length === 0 ? <Text style={styles.empty}>No claims have been submitted.</Text> :
            claims.map((claim) => (
              <View key={claim.id} style={styles.card}>
                <Text style={styles.itemTitle}>{claim.items?.title || "Item report"}</Text>
                <Text style={styles.meta}>{claim.items?.type} · {claim.items?.location}</Text>
                <Text style={styles.claimant}>Claim from {claim.claimant_name}</Text>
                <Text style={styles.meta}>Status: {claim.status}</Text>
                <Text style={styles.message}>{claim.message}</Text>
                <TouchableOpacity style={styles.chatButton} onPress={() => onOpenChat(claim)}>
                  <Text style={styles.chatText}>Open chat</Text>
                </TouchableOpacity>
                {claim.status === "pending" && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      disabled={busyId === claim.id}
                      style={[styles.action, styles.approve]}
                      onPress={() => handleClaim(claim, "approved")}
                    >
                      <Text style={styles.actionText}>Approve & return</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={busyId === claim.id}
                      style={[styles.action, styles.reject]}
                      onPress={() => handleClaim(claim, "rejected")}
                    >
                      <Text style={styles.actionText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}

          <Text style={styles.section}>Item reports</Text>
          <View style={styles.filters}>
            {["Active", "Archived"].map((view) => (
              <TouchableOpacity key={view} onPress={() => setItemView(view)} style={[styles.filter, itemView === view && styles.activeFilter]}>
                <Text style={[styles.filterText, itemView === view && styles.activeFilterText]}>
                  {view} ({items.filter((item) => view === "Archived" ? item.status === "Archived" : item.status !== "Archived").length})
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {visibleItems.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.meta}>{item.type} · {item.location}</Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              {item.status !== "Returned" && (
                <TouchableOpacity
                  disabled={busyId === item.id}
                  style={styles.returnButton}
                  onPress={() => changeItemStatus(item, item.status === "Archived" ? "Open" : "Returned")}
                >
                  <Text style={styles.returnText}>{item.status === "Archived" ? "Restore report" : "Mark returned"}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
          {visibleItems.length === 0 && <Text style={styles.empty}>No {itemView.toLowerCase()} reports.</Text>}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 30 },
  headingRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  refresh: { padding: 8, backgroundColor: colors.lightBlue, borderRadius: 8 },
  refreshText: { color: colors.blue, fontSize: 10, fontWeight: "800" },
  section: { color: colors.navy, fontSize: 15, fontWeight: "900", marginTop: 12, marginBottom: 10 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 13, padding: 13, marginBottom: 10 },
  itemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  itemInfo: { flex: 1, marginRight: 10 },
  itemTitle: { color: colors.text, fontSize: 13, fontWeight: "900" },
  meta: { color: colors.muted, fontSize: 10, marginTop: 4 },
  claimant: { color: colors.navy, fontSize: 11, fontWeight: "800", marginTop: 12 },
  message: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 5 },
  chatButton: { alignSelf: "flex-start", backgroundColor: colors.lightBlue, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, marginTop: 10 },
  chatText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  action: { flex: 1, padding: 10, borderRadius: 8, alignItems: "center" },
  approve: { backgroundColor: colors.green },
  reject: { backgroundColor: colors.red },
  actionText: { color: colors.white, fontSize: 10, fontWeight: "900" },
  returnButton: { backgroundColor: colors.lightBlue, padding: 9, borderRadius: 8, alignItems: "center", marginTop: 10 },
  returnText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  filters: { flexDirection: "row", gap: 8, marginBottom: 10 },
  filter: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 13, backgroundColor: colors.white },
  activeFilter: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  activeFilterText: { color: colors.white },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 12 },
  error: { color: colors.red, fontSize: 11, marginBottom: 8 },
});
