import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function Navbar({ title, subtitle }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { marginBottom: 17 },
  title: { fontSize: 23, fontWeight: "900", color: colors.navy },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 4, lineHeight: 18 },
});