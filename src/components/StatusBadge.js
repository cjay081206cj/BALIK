import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function StatusBadge({ status }) {
  const style = status === "Returned"
    ? [styles.badge, styles.returned]
    : status === "Pending Claim"
      ? [styles.badge, styles.pending]
      : status === "Archived"
        ? [styles.badge, styles.archived]
        : [styles.badge, styles.open];
  return <View style={style}><Text style={styles.text}>{status || "Open"}</Text></View>;
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  open: { backgroundColor: colors.lightBlue },
  pending: { backgroundColor: colors.lightOrange },
  returned: { backgroundColor: colors.lightGreen },
  archived: { backgroundColor: colors.lightOrange },
  text: { fontSize: 10, fontWeight: "800", color: colors.navy },
});