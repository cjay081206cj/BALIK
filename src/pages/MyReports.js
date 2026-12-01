import React, { useState } from "react";
import { Alert, ScrollView, TextInput, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import ItemCard from "../components/ItemCard";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { colors } from "../styles/theme";

export default function MyReports({ onOpenItem, onOpenChat, hideNavbar = false, allowConversations = true }) {
  const { items, claims, notifications, markNotificationRead, error } = useItems();
  const { user } = useAuth();
  const [activeView, setActiveView] = useState("reports");
  const [typeFilter, setTypeFilter] = useState("All");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [search, setSearch] = useState("");

  const mine = items.filter((item) => item.createdBy === user?.id);
  const conversations = claims.filter((claim) =>
    claim.claimant_id === user?.id || claim.items?.created_by === user?.id
  );
  const unreadNotifications = notifications.filter((notification) => !notification.read_at);
  const query = search.trim().toLowerCase();
  const visible = mine.filter((item) => {
    const matchesType = typeFilter === "All" || item.type === typeFilter;
    const matchesReview = reviewFilter === "all" || item.reviewStatus === reviewFilter;
    const matchesSearch = !query ||
      [item.title, item.category, item.location, item.description]
        .some((value) => (value || "").toLowerCase().includes(query));
    return matchesType && matchesReview && matchesSearch;
  });

  const tabs = [
    { id: "reports", label: "My reports", count: mine.length },
    ...(allowConversations ? [{ id: "conversations", label: "Conversations", count: conversations.length }] : []),
    { id: "updates", label: "Updates", count: unreadNotifications.length, suffix: "unread" },
  ];

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {!hideNavbar && <Navbar title="My reports" subtitle="Review reports submitted by your account." />}

      <View style={styles.intro}>
        <Text style={styles.eyebrow}>YOUR ACTIVITY</Text>
        <Text style={styles.introTitle}>Keep track of your reports</Text>
        <Text style={styles.introText}>
          {allowConversations
            ? "Check report decisions, conversations about found items, and account updates here."
            : "Check report decisions and account updates here."}
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{mine.length}</Text>
          <Text style={styles.summaryLabel}>Reports submitted</Text>
        </View>
        {allowConversations && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{conversations.length}</Text>
            <Text style={styles.summaryLabel}>Conversations</Text>
          </View>
        )}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{unreadNotifications.length}</Text>
          <Text style={styles.summaryLabel}>Unread updates</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tab, activeView === tab.id && styles.activeTab]}
            onPress={() => setActiveView(tab.id)}
          >
            <Text style={[styles.tabText, activeView === tab.id && styles.activeTabText]}>
              {tab.label} · {tab.count}{tab.suffix ? ` ${tab.suffix}` : ""}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {!!error && <Text style={styles.error}>{error}</Text>}

      {activeView === "reports" && (
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Submitted reports</Text>
              <Text style={styles.sectionSubtitle}>Select a report to see its details and review status.</Text>
            </View>
            <Text style={styles.resultCount}>{visible.length} shown</Text>
          </View>

          <Text style={styles.filterLabel}>Report type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {["All", "Lost", "Found"].map((value) => (
              <TouchableOpacity
                key={value}
                onPress={() => setTypeFilter(value)}
                style={[styles.filter, typeFilter === value && styles.activeFilter]}
              >
                <Text style={[styles.filterText, typeFilter === value && styles.activeFilterText]}>{value}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.filterLabel}>Review status</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {["all", "pending", "approved", "rejected"].map((value) => (
              <TouchableOpacity
                key={value}
                onPress={() => setReviewFilter(value)}
                style={[styles.filter, reviewFilter === value && styles.activeFilter]}
              >
                <Text style={[styles.filterText, reviewFilter === value && styles.activeFilterText]}>
                  {value === "all" ? "All statuses" : `${value[0].toUpperCase()}${value.slice(1)}`}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search title, category, or location"
            placeholderTextColor={colors.muted}
          />
          {visible.length === 0 ? (
            <Text style={styles.empty}>
              {mine.length === 0 ? "You haven't submitted any reports yet." : "No reports match these filters."}
            </Text>
          ) : visible.map((item) => (
            <ItemCard key={item.id} item={item} onPress={() => onOpenItem(item)} />
          ))}
        </View>
      )}

      {activeView === "conversations" && allowConversations && (
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Conversations about found items</Text>
              <Text style={styles.sectionSubtitle}>Reply to the person who reported or claimed the item.</Text>
            </View>
          </View>
          {conversations.length === 0 ? <Text style={styles.empty}>No item claim conversations yet.</Text> :
            conversations.map((claim) => {
              const isClaimant = claim.claimant_id === user?.id;
              return (
                <View key={claim.id} style={styles.claimCard}>
                  <View style={styles.claimInfo}>
                    <Text style={styles.claimTitle}>{claim.items?.title || "Item claim"}</Text>
                    <Text style={styles.claimMeta}>
                      {claim.items?.type || "Item"}{claim.items?.location ? ` · ${claim.items.location}` : ""}
                    </Text>
                    <Text style={styles.claimRole}>
                      {isClaimant
                        ? "Your claim · chat with the item reporter"
                        : `Claim from ${claim.claimant_name || "a student"} · your reported item`}
                    </Text>
                    <View style={styles.claimStatusRow}>
                      <Text style={[styles.claimStatus, claim.status === "approved" && styles.approvedStatus]}>
                        {claim.status}
                      </Text>
                      {!!claim.reviewed_at && (
                        <Text style={styles.claimDate}>Reviewed {new Date(claim.reviewed_at).toLocaleDateString()}</Text>
                      )}
                    </View>
                    {!!claim.remarks && <Text style={styles.claimRemark}>Admin remarks: {claim.remarks}</Text>}
                  </View>
                  <TouchableOpacity style={styles.chatButton} onPress={() => onOpenChat(claim)}>
                    <Text style={styles.chatText}>Open conversation</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
        </View>
      )}

      {activeView === "updates" && (
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Recent updates</Text>
              <Text style={styles.sectionSubtitle}>Tap an unread update to mark it as read.</Text>
            </View>
          </View>
          {notifications.length === 0 ? <Text style={styles.empty}>No updates yet.</Text> :
            notifications.map((notification) => (
              <TouchableOpacity
                key={notification.id}
                style={[styles.notification, !notification.read_at && styles.unreadNotification]}
                disabled={!!notification.read_at}
                onPress={() => markNotificationRead(notification.id).catch((markError) =>
                  Alert.alert("Could not update notification", markError.message)
                )}
              >
                <View style={styles.notificationHeading}>
                  <Text style={styles.claimTitle}>{notification.title}</Text>
                  <Text style={styles.notificationState}>{notification.read_at ? "Read" : "Unread"}</Text>
                </View>
                <Text style={styles.noticeMessage}>{notification.message}</Text>
                <Text style={styles.notificationDate}>{new Date(notification.created_at).toLocaleString()}</Text>
              </TouchableOpacity>
            ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 28 },
  intro: { backgroundColor: colors.navy, borderRadius: 16, padding: 18, marginBottom: 12 },
  eyebrow: { color: colors.lightBlue, fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  introTitle: { color: colors.white, fontSize: 20, fontWeight: "900", marginTop: 7 },
  introText: { color: colors.lightBlue, fontSize: 11, lineHeight: 17, marginTop: 6 },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  summaryCard: { flex: 1, minWidth: 86, backgroundColor: colors.white, borderRadius: 11, borderWidth: 1, borderColor: colors.border, padding: 11 },
  summaryValue: { color: colors.navy, fontSize: 19, fontWeight: "900" },
  summaryLabel: { color: colors.muted, fontSize: 9, lineHeight: 13, marginTop: 3 },
  tabs: { gap: 7, paddingBottom: 12 },
  tab: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 13 },
  activeTab: { backgroundColor: colors.navy, borderColor: colors.navy },
  tabText: { color: colors.muted, fontSize: 10, fontWeight: "800" },
  activeTabText: { color: colors.white },
  section: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 },
  sectionTitle: { color: colors.navy, fontSize: 14, fontWeight: "900" },
  sectionSubtitle: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  resultCount: { color: colors.blue, fontSize: 10, fontWeight: "800" },
  filterLabel: { color: colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 0.6, marginBottom: 6 },
  filters: { gap: 7, paddingBottom: 11 },
  filter: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 12 },
  activeFilter: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  activeFilterText: { color: colors.white },
  search: { minHeight: 40, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.background, paddingHorizontal: 11, color: colors.text, fontSize: 11, marginBottom: 10 },
  empty: { color: colors.muted, fontSize: 11, lineHeight: 17, paddingVertical: 16 },
  claimCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: colors.background, borderRadius: 11, borderWidth: 1, borderColor: colors.border, padding: 12, marginBottom: 8 },
  claimInfo: { flex: 1 },
  claimTitle: { color: colors.text, fontSize: 11, fontWeight: "900" },
  claimMeta: { color: colors.muted, fontSize: 10, marginTop: 4 },
  claimRole: { color: colors.blue, fontSize: 9, fontWeight: "800", marginTop: 6 },
  claimStatusRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 7 },
  claimStatus: { color: colors.navy, backgroundColor: colors.lightOrange, borderRadius: 14, overflow: "hidden", paddingVertical: 4, paddingHorizontal: 8, fontSize: 9, fontWeight: "900", textTransform: "capitalize" },
  approvedStatus: { color: colors.green, backgroundColor: colors.lightGreen },
  claimDate: { color: colors.muted, fontSize: 9 },
  claimRemark: { color: colors.red, fontSize: 10, lineHeight: 15, marginTop: 6 },
  chatButton: { backgroundColor: colors.lightBlue, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10 },
  chatText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  notification: { backgroundColor: colors.background, borderRadius: 11, borderWidth: 1, borderColor: colors.border, padding: 11, marginBottom: 8 },
  unreadNotification: { borderColor: colors.blue, backgroundColor: colors.lightBlue },
  notificationHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  notificationState: { color: colors.blue, fontSize: 9, fontWeight: "900", textTransform: "uppercase" },
  noticeMessage: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 5 },
  notificationDate: { color: colors.muted, fontSize: 9, marginTop: 6 },
  error: { color: colors.red, fontSize: 10, marginBottom: 8 },
});
