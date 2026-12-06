import React, { useState } from "react";
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Image } from "react-native";
import Navbar from "../components/Navbar";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { CATEGORIES } from "../services/itemService";
import { deleteItemPhoto, pickImage, uploadItemPhoto } from "../services/imageUploads";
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
  const { user } = useAuth();
  const [type, setType] = useState("Lost");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal Items");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);

  const choosePhoto = async () => {
    try {
      const selectedPhoto = await pickImage();
      if (selectedPhoto) setPhoto(selectedPhoto);
    } catch (error) {
      Alert.alert("Could not choose photo", error.message);
    }
  };

  const submit = async () => {
    if (busy) return;
    if (!title.trim() || !description.trim() || !location.trim()) {
      Alert.alert("Missing information", "Please complete the item name, description, and location.");
      return;
    }
    setBusy(true);
    let uploadedPhoto;
    try {
      if (photo) uploadedPhoto = await uploadItemPhoto(user.id, photo);
      await addItem({
        type,
        title: title.trim(),
        category,
        description: description.trim(),
        location: location.trim(),
        date,
        reporter: "BALIK user",
        imageUrl: uploadedPhoto?.url || "",
      });
      uploadedPhoto = null;
      Alert.alert("Report submitted", "Your report is awaiting admin review. It will appear in Browse after approval.");
      setTitle(""); setDescription(""); setLocation(""); setPhoto(null);
      setType("Lost"); setCategory("Personal Items");
      onSubmitted?.();
    } catch (error) {
      if (uploadedPhoto?.path) {
        try {
          await deleteItemPhoto(uploadedPhoto.path);
        } catch (cleanupError) {
          console.error("Could not remove the item photo after report submission failed:", cleanupError);
        }
      }
      Alert.alert("Could not submit report", error.message);
    } finally {
      setBusy(false);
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
      <Text style={[styles.label, styles.photoLabel]}>Item photo (optional)</Text>
      {photo && <Image source={{ uri: photo.uri }} style={styles.photoPreview} resizeMode="cover" />}
      <View style={styles.photoActions}>
        <TouchableOpacity style={styles.photoButton} onPress={choosePhoto}>
          <Text style={styles.photoButtonText}>{photo ? "Choose another photo" : "Choose from gallery"}</Text>
        </TouchableOpacity>
        {photo && (
          <TouchableOpacity onPress={() => setPhoto(null)}>
            <Text style={styles.removePhoto}>Remove</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.note}>Choose a JPEG, PNG, WebP, or HEIC photo up to 8 MB.</Text>
      <TouchableOpacity disabled={busy} style={[styles.submit, busy && styles.disabled]} onPress={submit}>
        <Text style={styles.submitText}>{busy ? "Submitting..." : "Submit report"}</Text>
      </TouchableOpacity>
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
  photoLabel: { marginTop: 17 },
  photoPreview: { width: "100%", height: 190, borderRadius: 12, backgroundColor: colors.lightBlue },
  photoActions: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 10 },
  photoButton: { backgroundColor: colors.lightBlue, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 13 },
  photoButtonText: { color: colors.navy, fontSize: 11, fontWeight: "800" },
  removePhoto: { color: colors.red, fontSize: 11, fontWeight: "700" },
  submit: { backgroundColor: colors.blue, borderRadius: 12, padding: 15, alignItems: "center", marginTop: 20 },
  disabled: { opacity: 0.6 },
  submitText: { color: colors.white, fontSize: 13, fontWeight: "900" },
});