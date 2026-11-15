import React from "react";
import { View, TextInput, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function SearchBar({ value, onChangeText, placeholder = "Search items..." }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.icon}>⌕</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        returnKeyType="search"
      />
    </View>
  );
}

import { Text } from "react-native";
const styles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, marginBottom: 13 },
  icon: { color: colors.blue, fontSize: 23, marginRight: 8 },
  input: { flex: 1, height: 46, color: colors.text, fontSize: 13 },
});