import React, { useMemo, useState } from "react";
import {
  Alert,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { useItems } from "../context/ItemContext";
import { colors } from "../styles/theme";

const ADMIN_SECTIONS = [
  { id: "overview", label: "Dashboard" },
  { id: "reports", label: "All reports" },
  { id: "claims", label: "Claim requests" },
  { id: "notifications", label: "Notifications" },
  { id: "activity", label: "Activity logs" },
];
const REVIEW_FILTERS = ["pending", "approved", "rejected", "all"];

function SummaryCard({ label, value, wide }) {
  return (
    <View style={[styles.summaryCard, { width: wide ? "15.5%" : "31%" }]}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function ShortcutCard({ title, count, onPress, wide }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.shortcutCard, { width: wide ? "23.5%" : "48%" }]}
      onPress={onPress}
    >
      <Text style={styles.shortcutTitle}>{title}</Text>
      {count !== undefined && <Text style={styles.shortcutCount}>{count}</Text>}
    </TouchableOpacity>
  );
}

function SectionButton({ section, selected, onPress, wide }) {
  return (
    <TouchableOpacity
      style={[
        styles.sideButton,
        !wide && styles.mobileSectionButton,
        selected && (wide ? styles.sideButtonActive : styles.mobileSectionButtonActive),
      ]}
      onPress={onPress}
    >
      <Text style={[
        styles.sideButtonText,
        !wide && styles.mobileSectionButtonText,
        selected && styles.sideButtonTextActive,
      ]}>
        {section.label}
      </Text>
    </TouchableOpacity>
  );
}

export default function AdminDashboard() {
  const { profile, user, signOut } = useAuth();
  const {
    items,
    claims,
    notifications,
    activityLogs,
    ready,
    error,
    refresh,
    resolveClaim,
    reviewItem,
    updateItemStatus,
    markNotificationRead,
  } = useItems();
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const [activeSection, setActiveSection] = useState("overview");
  const [itemView, setItemView] = useState("Active");
  const [reviewFilter, setReviewFilter] = useState("pending");
  const [claimFilter, setClaimFilter] = useState("pending");
  const [reportSearch, setReportSearch] = useState("");
  const [claimSearch, setClaimSearch] = useState("");
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [claimRemarks, setClaimRemarks] = useState({});
  const [busyId, setBusyId] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const activeSectionLabel = ADMIN_SECTIONS.find((section) => section.id === activeSection)?.label
    || "Dashboard";
  const showOverview = activeSection === "overview";

  const itemsInView = useMemo(() => items.filter((item) =>
    itemView === "Archived" ? item.status === "Archived" : item.status !== "Archived"
  ), [items, itemView]);
  const visibleItems = useMemo(() => {
    const query = reportSearch.trim().toLowerCase();
    return itemsInView.filter((item) => {
      const matchesReview = reviewFilter === "all" || item.reviewStatus === reviewFilter;
      const matchesSearch = !query ||
        [item.title, item.type, item.category, item.location, item.description]
          .some((value) => (value || "").toLowerCase().includes(query));
      return matchesReview && matchesSearch;
    });
  }, [itemsInView, reviewFilter, reportSearch]);

  const visibleClaims = useMemo(() => {
    const query = claimSearch.trim().toLowerCase();
    return claims.filter((claim) => {
      const matchesStatus = claimFilter === "all" || claim.status === claimFilter;
      const matchesSearch = !query ||
        [claim.claimant_name, claim.items?.title, claim.items?.location, claim.message]
          .some((value) => (value || "").toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [claims, claimFilter, claimSearch]);

  const pendingReports = items.filter((item) => item.reviewStatus === "pending");
  const pendingClaims = claims.filter((claim) => claim.status === "pending");
  const unreadNotifications = notifications.filter((notification) => !notification.read_at);

  const handleClaim = async (claim, status) => {
    const remarks = (claimRemarks[claim.id] || "").trim();
    if (status === "rejected" && !remarks) {
      Alert.alert("Add a reason", "Enter a short explanation so the claimant knows why the request was rejected.");
      return;
    }
    setBusyId(claim.id);
    try {
      await resolveClaim(claim.id, status, remarks);
      Alert.alert("Claim updated", status === "approved"
        ? "The item was marked as returned and other pending claims were closed."
        : "The claimant will be notified of the decision.");
    } catch (updateError) {
      Alert.alert("Could not update claim", updateError.message);
    } finally {
      setBusyId("");
    }
  };

  const handleReview = async (item, status) => {
    const reason = (rejectionReasons[item.id] || "").trim();
    if (status === "rejected" && !reason) {
      Alert.alert("Add a reason", "Enter a reason for rejecting this report.");
      return;
    }
    setBusyId(item.id);
    try {
      await reviewItem(item.id, status, reason);
      setRejectionReasons((current) => ({ ...current, [item.id]: "" }));
    } catch (reviewError) {
      Alert.alert("Could not review report", reviewError.message);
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

  const handleRefresh = () => {
    refresh().catch((refreshError) => Alert.alert("Refresh failed", refreshError.message));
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

  const openSection = (section) => {
    setAccountMenuOpen(false);
    setActiveSection(section);
  };
  const renderNavigation = (sections) => sections.map((section) => (
    <SectionButton
      key={section.id}
      section={section}
      selected={activeSection === section.id}
      wide={wide}
      onPress={() => openSection(section.id)}
    />
  ));

  const renderReportCard = (item) => (
    <View key={item.id} style={[
      styles.reportCard,
      item.reviewStatus === "approved" ? styles.approvedReport
        : item.reviewStatus === "rejected" ? styles.rejectedReport
          : styles.pendingReport,
    ]}>
      <View style={styles.reportHeader}>
        <View style={styles.reportIdentity}>
          <Text style={styles.reportType}>{item.type} report · {item.category}</Text>
          <Text style={styles.itemTitle}>{item.title}</Text>
          <Text style={styles.meta}>{item.location}</Text>
        </View>
        <Text style={[
          styles.reviewBadge,
          item.reviewStatus === "approved" ? styles.approvedReview
            : item.reviewStatus === "rejected" ? styles.rejectedReview
              : styles.pendingReview,
        ]}>
          {item.reviewStatus || "pending"}
        </Text>
      </View>
      <Text style={styles.description}>{item.description || "No description provided."}</Text>
      <View style={styles.reportFooter}>
        <Text style={styles.meta}>Submitted {new Date(item.createdAt).toLocaleDateString()}</Text>
        <StatusBadge status={item.status} />
      </View>
      {item.reviewStatus === "rejected" && !!item.rejectionReason && (
        <Text style={styles.reason}>Rejection reason: {item.rejectionReason}</Text>
      )}
      {item.reviewStatus === "pending" && (
        <>
          <TextInput
            style={styles.search}
            value={rejectionReasons[item.id] || ""}
            onChangeText={(value) => setRejectionReasons((current) => ({ ...current, [item.id]: value }))}
            placeholder="Reason required if rejecting"
            placeholderTextColor={colors.muted}
          />
          <View style={styles.actions}>
            <TouchableOpacity
              disabled={busyId === item.id}
              style={[styles.action, styles.approve]}
              onPress={() => handleReview(item, "approved")}
            >
              <Text style={styles.actionText}>Approve report</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={busyId === item.id}
              style={[styles.action, styles.reject]}
              onPress={() => handleReview(item, "rejected")}
            >
              <Text style={styles.actionText}>Reject report</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
      {item.reviewStatus === "approved" && item.status !== "Returned" && item.status !== "Archived" && (
        <TouchableOpacity
          disabled={busyId === item.id}
          style={styles.returnButton}
          onPress={() => changeItemStatus(item, "Returned")}
        >
          <Text style={styles.returnText}>Mark returned</Text>
        </TouchableOpacity>
      )}
      {item.status === "Archived" && item.reviewStatus === "approved" && (
        <TouchableOpacity
          disabled={busyId === item.id}
          style={styles.returnButton}
          onPress={() => changeItemStatus(item, "Open")}
        >
          <Text style={styles.returnText}>Restore report</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderReports = () => (
    <>
      <View style={styles.reportPageHeading}>
        <View style={styles.reportHeadingCopy}>
          <Text style={styles.reportHeading}>Item report queue</Text>
          <Text style={styles.sectionSubtitle}>Review submissions and track their approval status.</Text>
        </View>
        <Text style={styles.reportCount}>{visibleItems.length} shown</Text>
      </View>
      <Text style={styles.filterLabel}>Item status</Text>
      <View style={styles.filters}>
        {["Active", "Archived"].map((view) => (
          <TouchableOpacity key={view} onPress={() => setItemView(view)} style={[styles.filter, itemView === view && styles.activeFilter]}>
            <Text style={[styles.filterText, itemView === view && styles.activeFilterText]}>
              {view} · {view === "Archived"
                ? items.filter((item) => item.status === "Archived").length
                : items.filter((item) => item.status !== "Archived").length}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.filterLabel}>Review decision</Text>
      <View style={styles.filters}>
        {REVIEW_FILTERS.map((filter) => (
          <TouchableOpacity key={filter} onPress={() => setReviewFilter(filter)} style={[styles.filter, reviewFilter === filter && styles.activeFilter]}>
            <Text style={[styles.filterText, reviewFilter === filter && styles.activeFilterText]}>
              {filter === "all" ? "All" : `${filter[0].toUpperCase()}${filter.slice(1)}`} · {
                filter === "all"
                  ? itemsInView.length
                  : itemsInView.filter((item) => item.reviewStatus === filter).length
              }
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput
        style={styles.search}
        value={reportSearch}
        onChangeText={setReportSearch}
        placeholder="Search reports by item, type, or location"
        placeholderTextColor={colors.muted}
      />
      {visibleItems.length ? visibleItems.map(renderReportCard) : (
        <Text style={styles.empty}>No reports match these filters.</Text>
      )}
    </>
  );

  const renderClaimCard = (claim) => (
    <View key={claim.id} style={styles.card}>
      <Text style={styles.itemTitle}>{claim.items?.title || "Item report"}</Text>
      <Text style={styles.meta}>{claim.items?.type} · {claim.items?.location}</Text>
      <Text style={styles.claimant}>Claim from {claim.claimant_name}</Text>
      <Text style={styles.meta}>Status: {claim.status} · Submitted {new Date(claim.created_at).toLocaleDateString()}</Text>
      <Text style={styles.message}>{claim.message}</Text>
      {!!claim.remarks && <Text style={styles.reason}>Admin remarks: {claim.remarks}</Text>}
      {!!claim.reviewed_at && <Text style={styles.meta}>Reviewed {new Date(claim.reviewed_at).toLocaleString()}</Text>}
      {claim.status === "pending" && (
        <>
          <TextInput
            style={styles.search}
            value={claimRemarks[claim.id] || ""}
            onChangeText={(value) => setClaimRemarks((current) => ({ ...current, [claim.id]: value }))}
            placeholder="Reason / remarks (required when rejecting)"
            placeholderTextColor={colors.muted}
          />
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
        </>
      )}
    </View>
  );

  const renderClaims = () => (
    <>
      <View style={styles.filters}>
        {["pending", "approved", "rejected", "all"].map((filter) => (
          <TouchableOpacity key={filter} onPress={() => setClaimFilter(filter)} style={[styles.filter, claimFilter === filter && styles.activeFilter]}>
            <Text style={[styles.filterText, claimFilter === filter && styles.activeFilterText]}>
              {filter === "all" ? "All claims" : `${filter[0].toUpperCase()}${filter.slice(1)}`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput
        style={styles.search}
        value={claimSearch}
        onChangeText={setClaimSearch}
        placeholder="Search by claimant, item, or message"
        placeholderTextColor={colors.muted}
      />
      {visibleClaims.length ? visibleClaims.map(renderClaimCard) : (
        <Text style={styles.empty}>No claims match these filters.</Text>
      )}
    </>
  );

  const renderNotifications = () => (
    <>
      <Text style={styles.sectionSubtitle}>{unreadNotifications.length} unread</Text>
      {notifications.length === 0 ? <Text style={styles.empty}>No notifications yet.</Text> :
        notifications.map((notification) => (
          <TouchableOpacity
            key={notification.id}
            disabled={!!notification.read_at}
            style={[styles.noticeCard, !notification.read_at && styles.unreadNotice]}
            onPress={() => markNotificationRead(notification.id).catch((markError) => Alert.alert("Could not update notification", markError.message))}
          >
            <Text style={styles.noticeTitle}>{notification.title}</Text>
            <Text style={styles.message}>{notification.message}</Text>
            <Text style={styles.meta}>{new Date(notification.created_at).toLocaleString()} · {notification.read_at ? "Read" : "Tap to mark read"}</Text>
          </TouchableOpacity>
        ))}
    </>
  );

  const renderActivity = () => (
    <>
      {activityLogs.length === 0 ? <Text style={styles.empty}>No activity recorded yet.</Text> :
        activityLogs.map((activity) => (
          <View key={activity.id} style={styles.activityRow}>
            <View style={styles.activityInfo}>
              <Text style={styles.noticeTitle}>{activity.action.replace(".", " ")}</Text>
              <Text style={styles.meta}>
                {activity.details?.title || activity.details?.item_title || activity.entity_type}
              </Text>
            </View>
            <Text style={styles.activityDate}>{new Date(activity.created_at).toLocaleDateString()}</Text>
          </View>
        ))}
    </>
  );

  const renderOverview = () => (
    <>
      <Text style={styles.section}>Reports and claims</Text>
      <Text style={styles.sectionSubtitle}>Current totals and work waiting for review.</Text>
      <View style={styles.overviewGrid}>
        <TouchableOpacity style={styles.overviewCard} onPress={() => openSection("reports")}>
          <Text style={styles.overviewTitle}>Reports waiting for review</Text>
          <Text style={styles.overviewCount}>{pendingReports.length}</Text>
          <Text style={styles.overviewLink}>Review item reports →</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.overviewCard} onPress={() => openSection("claims")}>
          <Text style={styles.overviewTitle}>Claims waiting for review</Text>
          <Text style={styles.overviewCount}>{pendingClaims.length}</Text>
          <Text style={styles.overviewLink}>Review claim requests →</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.overviewCard} onPress={() => openSection("notifications")}>
          <Text style={styles.overviewTitle}>Unread notifications</Text>
          <Text style={styles.overviewCount}>{unreadNotifications.length}</Text>
          <Text style={styles.overviewLink}>View notifications →</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.overviewActivity}>
        <View style={styles.sectionHeader}>
          <Text style={styles.section}>Recent activity</Text>
          <TouchableOpacity onPress={() => openSection("activity")}>
            <Text style={styles.overviewLink}>View all →</Text>
          </TouchableOpacity>
        </View>
        {activityLogs.length === 0 ? <Text style={styles.empty}>No activity recorded yet.</Text> :
          activityLogs.slice(0, 5).map((activity) => (
            <View key={activity.id} style={styles.activityRow}>
              <View style={styles.activityInfo}>
                <Text style={styles.noticeTitle}>{activity.action.replace(".", " ")}</Text>
                <Text style={styles.meta}>
                  {activity.details?.title || activity.details?.item_title || activity.entity_type}
                </Text>
              </View>
              <Text style={styles.activityDate}>{new Date(activity.created_at).toLocaleDateString()}</Text>
            </View>
          ))}
      </View>
    </>
  );

  const sectionContent = {
    overview: renderOverview,
    reports: renderReports,
    claims: renderClaims,
    notifications: renderNotifications,
    activity: renderActivity,
  }[activeSection];

  const renderAccountMenu = () => (
    <View style={[styles.accountMenu, wide ? styles.sidebarAccountMenu : styles.mobileAccountMenu]}>
      <Text style={styles.accountMenuName}>{profile?.full_name || "Administrator"}</Text>
      <Text style={styles.accountMenuEmail}>{user?.email}</Text>
      <View style={styles.accountMenuDivider} />
      <TouchableOpacity
        disabled={signingOut}
        style={styles.signOutButton}
        onPress={handleSignOut}
      >
        <Text style={styles.signOutText}>{signingOut ? "Signing out..." : "Sign out"}</Text>
      </TouchableOpacity>
    </View>
  );
  const renderProfileButton = () => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Administrator account menu"
      style={styles.profileButton}
      onPress={() => setAccountMenuOpen((open) => !open)}
    >
      <View style={styles.profileAvatar}>
        <Text style={styles.profileAvatarText}>{(profile?.full_name || "A").charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.profileDetails}>
        <Text numberOfLines={1} style={styles.adminName}>{profile?.full_name || "Administrator"}</Text>
        <Text style={styles.profileRole}>Administrator</Text>
      </View>
      <Text style={styles.profileChevron}>{accountMenuOpen ? "⌃" : "⌄"}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.layout}>
      {wide && (
        <View style={styles.sidebar}>
          <ScrollView style={styles.sidebarNavigation} showsVerticalScrollIndicator={false}>
            <View style={styles.sideBrandBlock}>
              <Text style={styles.sideBrand}>BALIK</Text>
              <Text style={styles.sideSubtitle}>Lost & Found</Text>
              <Text style={styles.sideCaption}>ADMIN PORTAL</Text>
            </View>
            <Text style={styles.sideSectionLabel}>ADMIN PAGES</Text>
            {renderNavigation(ADMIN_SECTIONS)}
          </ScrollView>
          <View style={styles.sidebarProfile}>
            {accountMenuOpen && renderAccountMenu()}
            {renderProfileButton()}
          </View>
        </View>
      )}
      <View style={styles.content}>
        <View style={[styles.pageHeader, wide && styles.widePageHeader]}>
          <View style={styles.topbar}>
            <View>
              <Text style={styles.breadcrumb}>BALIK / ADMIN</Text>
              <Text style={styles.pageTitle}>{activeSectionLabel}</Text>
            </View>
            <View style={styles.topbarActions}>
              <TouchableOpacity style={styles.refresh} onPress={handleRefresh}>
                <Text style={styles.refreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
          {!wide && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.mobileNavigation}
              contentContainerStyle={styles.mobileNavigationContent}
            >
              {renderNavigation(ADMIN_SECTIONS)}
            </ScrollView>
          )}
        </View>
        <ScrollView
          style={styles.sectionScroll}
          contentContainerStyle={[styles.page, wide && styles.widePage]}
          keyboardShouldPersistTaps="handled"
        >
          {showOverview && (
            <>
              <View style={styles.hero}>
                <View style={styles.heroCopy}>
                  <Text style={styles.heroEyebrow}>ADMINISTRATOR PORTAL</Text>
                  <Text style={styles.heroTitle}>Dashboard overview</Text>
                  <Text style={styles.heroText}>Reports, claims, user updates, and items waiting for review.</Text>
                </View>
                <TouchableOpacity style={styles.heroButton} onPress={() => openSection("reports")}>
                  <Text style={styles.heroButtonText}>Review reports</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.shortcutGrid}>
                <ShortcutCard title="Review item reports" count={pendingReports.length} wide={wide} onPress={() => openSection("reports")} />
                <ShortcutCard title="Review claim requests" count={pendingClaims.length} wide={wide} onPress={() => openSection("claims")} />
                <ShortcutCard title="Notifications" count={unreadNotifications.length} wide={wide} onPress={() => openSection("notifications")} />
                <ShortcutCard title="View activity logs" wide={wide} onPress={() => openSection("activity")} />
              </View>
              <View style={styles.summaryGrid}>
                <SummaryCard label="Total reports" value={items.length} wide={wide} />
                <SummaryCard label="Pending reports" value={pendingReports.length} wide={wide} />
                <SummaryCard label="Pending claims" value={pendingClaims.length} wide={wide} />
                <SummaryCard label="Returned items" value={items.filter((item) => item.status === "Returned").length} wide={wide} />
                <SummaryCard label="Lost reports" value={items.filter((item) => item.type === "Lost").length} wide={wide} />
                <SummaryCard label="Found reports" value={items.filter((item) => item.type === "Found").length} wide={wide} />
              </View>
            </>
          )}
          {!ready ? <Text style={styles.empty}>Loading admin data...</Text> : sectionContent()}
        </ScrollView>
        {!wide && (
          <View style={styles.mobileProfileFooter}>
            <View style={styles.mobileProfile}>
              {accountMenuOpen && renderAccountMenu()}
              {renderProfileButton()}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { flex: 1, flexDirection: "row", backgroundColor: colors.background },
  sidebar: { width: 218, backgroundColor: colors.navy, paddingHorizontal: 14, paddingVertical: 16, justifyContent: "space-between" },
  sidebarNavigation: { flex: 1 },
  sidebarProfile: { position: "relative", zIndex: 30, marginTop: 16 },
  sideBrandBlock: { paddingHorizontal: 10, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: colors.blue },
  sideBrand: { color: colors.white, fontSize: 22, fontWeight: "900", letterSpacing: 1.5 },
  sideSubtitle: { color: colors.lightBlue, fontSize: 11, marginTop: 4 },
  sideCaption: { color: colors.lightBlue, fontSize: 9, marginTop: 4 },
  sideSectionLabel: { color: colors.lightBlue, fontSize: 9, fontWeight: "900", letterSpacing: 1, marginTop: 20, marginBottom: 8, paddingHorizontal: 10 },
  sideButton: { borderRadius: 9, paddingVertical: 12, paddingHorizontal: 10, marginBottom: 4, borderLeftWidth: 3, borderLeftColor: "transparent" },
  sideButtonActive: { backgroundColor: colors.blue, borderLeftColor: colors.lightBlue },
  sideButtonText: { color: colors.lightBlue, fontSize: 11, fontWeight: "700" },
  sideButtonTextActive: { color: colors.white, fontWeight: "900" },
  mobileSectionButton: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 1, borderLeftColor: colors.border, paddingVertical: 9, paddingHorizontal: 12, marginBottom: 2 },
  mobileSectionButtonActive: { backgroundColor: colors.blue, borderColor: colors.blue, borderLeftColor: colors.blue },
  mobileSectionButtonText: { color: colors.muted, fontSize: 10, fontWeight: "800" },
  content: { flex: 1 },
  pageHeader: { paddingHorizontal: 16, paddingTop: 16 },
  widePageHeader: { width: "100%", maxWidth: 1500, alignSelf: "center", paddingHorizontal: 24, paddingTop: 18 },
  sectionScroll: { flex: 1 },
  page: { padding: 16, paddingBottom: 30 },
  widePage: { paddingHorizontal: 24, paddingTop: 0, maxWidth: 1500, width: "100%", alignSelf: "center" },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  breadcrumb: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.6 },
  pageTitle: { color: colors.text, fontSize: 19, fontWeight: "900", marginTop: 4 },
  topbarActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  profileButton: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: colors.blue, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 9 },
  profileAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lightBlue, alignItems: "center", justifyContent: "center" },
  profileAvatarText: { color: colors.navy, fontSize: 12, fontWeight: "900" },
  profileDetails: { flex: 1 },
  adminName: { color: colors.white, fontSize: 10, fontWeight: "800", maxWidth: 150 },
  profileRole: { color: colors.lightBlue, fontSize: 9, marginTop: 3 },
  profileChevron: { color: colors.white, fontSize: 14, fontWeight: "900" },
  mobileProfileFooter: { paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  mobileProfile: { position: "relative", zIndex: 30 },
  accountMenu: { position: "absolute", bottom: 56, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 11, padding: 12, zIndex: 50, elevation: 8, shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 10 },
  sidebarAccountMenu: { left: 0, width: "100%" },
  mobileAccountMenu: { left: 0, width: 220 },
  accountMenuName: { color: colors.text, fontSize: 11, fontWeight: "900" },
  accountMenuEmail: { color: colors.muted, fontSize: 9, marginTop: 4 },
  accountMenuDivider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  signOutButton: { backgroundColor: colors.lightBlue, borderRadius: 8, paddingVertical: 9, alignItems: "center" },
  signOutText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  refresh: { paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.lightBlue, borderRadius: 8 },
  refreshText: { color: colors.blue, fontSize: 10, fontWeight: "800" },
  mobileNavigation: { height: 44, flexGrow: 0, marginBottom: 10 },
  mobileNavigationContent: { flexDirection: "row", alignItems: "center", gap: 6, paddingBottom: 2 },
  hero: { minHeight: 150, backgroundColor: colors.navy, borderRadius: 16, padding: 22, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 14 },
  heroCopy: { flex: 1 },
  heroEyebrow: { color: colors.lightBlue, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  heroTitle: { color: colors.white, fontSize: 26, fontWeight: "900", marginTop: 10 },
  heroText: { color: colors.lightBlue, fontSize: 11, lineHeight: 17, marginTop: 7 },
  heroButton: { backgroundColor: colors.lightBlue, paddingVertical: 11, paddingHorizontal: 15, borderRadius: 9 },
  heroButtonText: { color: colors.navy, fontSize: 10, fontWeight: "900" },
  shortcutGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  shortcutCard: { minHeight: 58, backgroundColor: colors.white, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingVertical: 11, paddingHorizontal: 12, justifyContent: "space-between", flexDirection: "row", alignItems: "center" },
  shortcutTitle: { flex: 1, color: colors.blue, fontSize: 10, lineHeight: 15, fontWeight: "900", marginRight: 7 },
  shortcutCount: { color: colors.navy, fontSize: 16, fontWeight: "900" },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  summaryCard: { minWidth: 96, flexGrow: 1, backgroundColor: colors.white, borderRadius: 11, borderWidth: 1, borderColor: colors.border, padding: 11 },
  summaryValue: { color: colors.navy, fontSize: 20, fontWeight: "900" },
  summaryLabel: { color: colors.muted, fontSize: 9, marginTop: 3 },
  reportPageHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14 },
  reportHeadingCopy: { flex: 1 },
  reportHeading: { color: colors.navy, fontSize: 15, fontWeight: "900" },
  reportCount: { color: colors.blue, backgroundColor: colors.lightBlue, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 9, fontSize: 9, fontWeight: "900" },
  filterLabel: { color: colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 0.6, marginBottom: 6 },
  section: { color: colors.text, fontSize: 16, fontWeight: "900", marginTop: 14, marginBottom: 6 },
  sectionSubtitle: { color: colors.muted, fontSize: 10, marginBottom: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  overviewGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  overviewCard: { flex: 1, minWidth: 190, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 15 },
  overviewTitle: { color: colors.text, fontSize: 12, fontWeight: "800" },
  overviewCount: { color: colors.navy, fontSize: 25, fontWeight: "900", marginTop: 12 },
  overviewLink: { color: colors.blue, fontSize: 10, fontWeight: "900", marginTop: 8 },
  overviewActivity: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingBottom: 8, marginTop: 14 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 13, padding: 13, marginBottom: 10 },
  reportCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, borderRadius: 12, padding: 14, marginBottom: 10 },
  pendingReport: { borderLeftColor: colors.orange },
  approvedReport: { borderLeftColor: colors.green },
  rejectedReport: { borderLeftColor: colors.red },
  reportHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  reportIdentity: { flex: 1 },
  reportType: { color: colors.blue, fontSize: 9, fontWeight: "900", letterSpacing: 0.6, textTransform: "uppercase" },
  reportFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 9, borderTopWidth: 1, borderTopColor: colors.border },
  itemRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  itemInfo: { flex: 1, marginRight: 10 },
  itemTitle: { color: colors.text, fontSize: 13, fontWeight: "900" },
  meta: { color: colors.muted, fontSize: 10, marginTop: 4 },
  description: { color: colors.text, fontSize: 11, lineHeight: 16, marginTop: 9 },
  claimant: { color: colors.navy, fontSize: 11, fontWeight: "800", marginTop: 12 },
  message: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 5 },
  reason: { color: colors.red, fontSize: 11, lineHeight: 16, marginTop: 8 },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  reviewBadge: { overflow: "hidden", borderRadius: 16, paddingHorizontal: 9, paddingVertical: 5, fontSize: 9, fontWeight: "800", textTransform: "capitalize" },
  approvedReview: { color: colors.green, backgroundColor: colors.lightGreen },
  rejectedReview: { color: colors.red, backgroundColor: "#FDECEC" },
  pendingReview: { color: colors.navy, backgroundColor: colors.lightOrange },
  actions: { flexDirection: "row", gap: 8, marginTop: 10 },
  action: { flex: 1, padding: 10, borderRadius: 8, alignItems: "center" },
  approve: { backgroundColor: colors.green },
  reject: { backgroundColor: colors.red },
  actionText: { color: colors.white, fontSize: 10, fontWeight: "900" },
  returnButton: { backgroundColor: colors.lightBlue, padding: 9, borderRadius: 8, alignItems: "center", marginTop: 10 },
  returnText: { color: colors.blue, fontSize: 10, fontWeight: "900" },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 12 },
  filter: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 11, backgroundColor: colors.white },
  activeFilter: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  activeFilterText: { color: colors.white },
  search: { minHeight: 40, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, paddingHorizontal: 11, color: colors.text, fontSize: 11, marginBottom: 10 },
  noticeCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 11, padding: 11, marginBottom: 8 },
  unreadNotice: { borderColor: colors.blue, backgroundColor: colors.lightBlue },
  noticeTitle: { color: colors.navy, fontSize: 11, fontWeight: "900" },
  activityRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 9 },
  activityInfo: { flex: 1 },
  activityDate: { color: colors.muted, fontSize: 9, marginLeft: 8 },
  empty: { color: colors.muted, fontSize: 12, paddingVertical: 14 },
  error: { color: colors.red, fontSize: 11, marginBottom: 10 },
});
