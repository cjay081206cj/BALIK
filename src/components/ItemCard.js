import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Image } from "react-native";
import StatusBadge from "./StatusBadge";
import { colors } from "../styles/theme";

export default function ItemCard({ item, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.85} style={styles.card} onPress={onPress}>
      <View style={styles.row}>
        {item.imageUrl
          ? <Image source={{ uri: item.imageUrl }} style={styles.image} resizeMode="cover" />
          : <View style={styles.imagePlaceholder}><Text style={styles.imageIcon}>▧</Text></View>}
        <View style={styles.info}>
          <View style={styles.topLine}>
            <Text style={styles.type}>{item.type.toUpperCase()}</Text>
            <StatusBadge status={item.status} />
          </View>
          <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.meta}>{item.category} · {item.location}</Text>
          <Text style={styles.date}>{item.date}</Text>
          {item.reviewStatus && item.reviewStatus !== "approved" && (
            <Text style={styles.reviewStatus}>
              {item.reviewStatus === "pending" ? "Awaiting admin review" : "Report rejected"}
            </Text>
          )}
          {item.reviewStatus === "rejected" && !!item.rejectionReason && (
            <Text style={styles.rejectionReason} numberOfLines={2}>{item.rejectionReason}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 15, padding: 13, marginBottom: 11, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: "row", gap: 12 },
  image: { width: 76, height: 82, borderRadius: 11, backgroundColor: colors.lightBlue },
  imagePlaceholder: { width: 76, height: 82, borderRadius: 11, backgroundColor: colors.lightBlue, alignItems: "center", justifyContent: "center" },
  imageIcon: { fontSize: 29, color: colors.blue },
  info: { flex: 1, justifyContent: "center" },
  topLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  type: { color: colors.blue, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  title: { color: colors.text, fontSize: 15, fontWeight: "800", marginTop: 5 },
  meta: { color: colors.muted, fontSize: 11, marginTop: 4 },
  date: { color: colors.muted, fontSize: 10, marginTop: 5 },
  reviewStatus: { color: colors.blue, fontSize: 10, fontWeight: "800", marginTop: 6, textTransform: "capitalize" },
  rejectionReason: { color: colors.red, fontSize: 10, marginTop: 4 },
});