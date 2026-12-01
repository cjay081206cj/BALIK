import React, { useState } from "react";
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from "react-native";
import Navbar from "../components/Navbar";
import { useItems } from "../context/ItemContext";
import { CATEGORIES } from "../services/itemService";
import { colors } from "../styles/theme";

const Field = ({ label, value, onChangeText, placeholder, multiline = false }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      style={[styles.input, multiline && styles.multiline]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#98A2B3"
      multiline={multiline}
      textAlignVertical={multiline ? "top" : "center"}
    />
  </View>
);

export default function ReportItem({ onSubmitted, hideNavbar = false }) {
  const { addItem } = useItems();
  const [type, setType] = useState("Lost");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal Items");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [imageUrl, setImageUrl] = useState("");

  const submit = async () => {
    if (!title.trim() || !description.trim() || !location.trim()) {
      Alert.alert("Missing information", "Please complete the item name, description, and location.");
      return;
    }
    try {
      await addItem({
        type,
        title: title.trim(),
        category,
        description: description.trim(),
        location: location.trim(),
        date,
        reporter: "BALIK user",
        imageUrl: imageUrl.trim(),
      });
      Alert.alert("Report submitted", "Your report is awaiting admin review. It will appear in Browse after approval.");
      setTitle(""); setDescription(""); setLocation(""); setImageUrl("");
      setType("Lost"); setCategory("Personal Items");
      onSubmitted?.();
    } catch (error) {
      Alert.alert("Could not submit report", error.message);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {!hideNavbar && <Navbar title="Report an item" subtitle="Give enough details to help identify the item." />}
      <Text style={styles.label}>What are you reporting?</Text>
      <View style={styles.typeRow}>
        {["Lost", "Found"].map((v) => (
          <TouchableOpacity key={v} onPress={() => setType(v)} style={[styles.typeButton, type === v && styles.typeActive]}>
            <Text style={[styles.typeText, type === v && styles.typeTextActive]}>{v} item</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Field label="Item name *" value={title} onChangeText={setTitle} placeholder="e.g. Black wallet" />
      <Text style={styles.label}>Category</Text>
      <View style={styles.categoryWrap}>
        {CATEGORIES.map((v) => (
          <TouchableOpacity key={v} onPress={() => setCategory(v)} style={[styles.category, category === v && styles.categoryActive]}>
            <Text style={[styles.categoryText, category === v && styles.categoryTextActive]}>{v}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Field label="Description *" value={description} onChangeText={setDescription} placeholder="Color, brand, marks, or other identifying details..." multiline />
      <Field label="Location *" value={location} onChangeText={setLocation} placeholder="Where was it lost or found?" />
      <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-11-15" />
      <Text style={styles.accountNote}>Your name is not shown on public reports.</Text>
      <Field label="Photo URL (optional)" value={imageUrl} onChangeText={setImageUrl} placeholder="https://..." />
      <Text style={styles.note}>Photo upload from your phone gallery will be added in a later development step.</Text>
      <TouchableOpacity style={styles.submit} onPress={submit}><Text style={styles.submitText}>Submit report</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 35 },
  field: { marginTop: 13 },
  label: { color: colors.text, fontSize: 11, fontWeight: "800", marginBottom: 7 },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 11, backgroundColor: colors.white, paddingHorizontal: 13, color: colors.text, fontSize: 12 },
  multiline: { minHeight: 88, paddingTop: 12 },
  typeRow: { flexDirection: "row", gap: 9, marginBottom: 10 },
  typeButton: { flex: 1, padding: 12, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, alignItems: "center" },
  typeActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  typeText: { color: colors.muted, fontWeight: "800", fontSize: 12 },
  typeTextActive: { color: colors.white },
  categoryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  category: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 10 },
  categoryActive: { backgroundColor: colors.lightBlue, borderColor: colors.blue },
  categoryText: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  categoryTextActive: { color: colors.navy, fontWeight: "800" },
  note: { color: colors.muted, fontSize: 10, marginTop: 8, lineHeight: 15 },
  accountNote: { color: colors.muted, fontSize: 10, marginTop: 14 },
  submit: { backgroundColor: colors.blue, borderRadius: 12, padding: 15, alignItems: "center", marginTop: 20 },
  submitText: { color: colors.white, fontSize: 13, fontWeight: "900" },
});