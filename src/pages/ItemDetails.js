import React, { useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, TextInput, StyleSheet, Alert, Image } from "react-native";
import StatusBadge from "../components/StatusBadge";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { colors } from "../styles/theme";

export default function ItemDetails({ item, onBack, onSignIn }) {
  const { requestClaim } = useItems();
  const { user, profile } = useAuth();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submitClaim = async () => {
    if (!message.trim()) {
      Alert.alert("Complete the form", "Explain how you can identify this item.");
      return;
    }
    setBusy(true);
    try {
      await requestClaim(item.id, message.trim());
      Alert.alert("Claim request sent", "An administrator will review your request.");
      onBack();
    } catch (error) {
      Alert.alert("Could not submit claim", error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={onBack}><Text style={styles.back}>← Back</Text></TouchableOpacity>
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={styles.photo} resizeMode="cover" />
      ) : (
        <View style={styles.photo}><Text style={styles.photoIcon}>▧</Text><Text style={styles.photoText}>NO ITEM PHOTO</Text></View>
      )}
      <Text style={styles.type}>{item.type.toUpperCase()} ITEM</Text>
      <Text style={styles.title}>{item.title}</Text>
      <StatusBadge status={item.status} />
      {item.reviewStatus && item.reviewStatus !== "approved" && (
        <Text style={styles.reviewStatus}>
          {item.reviewStatus === "pending" ? "Awaiting admin review" : `Rejected: ${item.rejectionReason || "No reason provided."}`}
        </Text>
      )}
      <View style={styles.infoCard}>
        {[
          ["Category", item.category],
          ["Location", item.location],
          ["Date", item.date],
          ["Reported by", item.reporter],
        ].map(([label, value]) => (
          <View key={label} style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value || "Not provided"}</Text></View>
        ))}
      </View>
      <Text style={styles.heading}>Description</Text>
      <Text style={styles.description}>{item.description}</Text>

      {item.reviewStatus === "approved" && item.type === "Found" && item.status === "Open" && (
        <View style={styles.claimCard}>
          <Text style={styles.heading}>Is this your item?</Text>
          {!user ? (
            <>
              <Text style={styles.help}>Sign in to submit a claim. Your account name will be shared with the administrator reviewing it.</Text>
              <TouchableOpacity style={styles.button} onPress={onSignIn}><Text style={styles.buttonText}>Sign in to claim</Text></TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.help}>Claiming as {profile?.full_name || user.email}. Describe a detail that can help verify ownership.</Text>
              <TextInput style={[styles.input, styles.message]} value={message} onChangeText={setMessage} placeholder="Describe identifying details..." placeholderTextColor={colors.muted} multiline />
              <TouchableOpacity disabled={busy} style={styles.button} onPress={submitClaim}>
                <Text style={styles.buttonText}>{busy ? "Sending..." : "Request to claim"}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}
      {item.reviewStatus === "approved" && item.type === "Found" && item.status === "Pending Claim" && (
        <Text style={styles.help}>A claim for this item is under administrator review.</Text>
      )}
      <Text style={styles.disclaimer}>For safety, arrange item verification through authorized campus personnel. Do not publish passwords, ID numbers, or other sensitive information.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingBottom: 35 },
  back: { color: colors.blue, fontSize: 13, fontWeight: "800", marginBottom: 15 },
  photo: { width: "100%", height: 175, backgroundColor: colors.lightBlue, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  photoIcon: { color: colors.blue, fontSize: 45 },
  photoText: { color: colors.blue, fontSize: 9, fontWeight: "900", letterSpacing: 1.5, marginTop: 5 },
  type: { color: colors.blue, fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: colors.navy, fontSize: 25, fontWeight: "900", marginVertical: 7 },
  reviewStatus: { color: colors.blue, fontSize: 11, lineHeight: 16, marginTop: 7 },
  infoCard: { backgroundColor: colors.white, borderRadius: 13, borderWidth: 1, borderColor: colors.border, padding: 14, marginTop: 18 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F0F1F3" },
  infoLabel: { color: colors.muted, fontSize: 11 },
  infoValue: { color: colors.text, fontSize: 11, fontWeight: "700", maxWidth: "60%", textAlign: "right" },
  heading: { color: colors.navy, fontSize: 15, fontWeight: "900", marginTop: 20, marginBottom: 7 },
  description: { color: colors.muted, fontSize: 12, lineHeight: 19 },
  claimCard: { backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, marginTop: 15 },
  help: { color: colors.muted, fontSize: 11, lineHeight: 17, marginBottom: 12 },
  input: { backgroundColor: colors.background, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, minHeight: 44, fontSize: 12, color: colors.text, marginTop: 9 },
  message: { minHeight: 78, paddingTop: 12, textAlignVertical: "top" },
  button: { backgroundColor: colors.blue, padding: 13, borderRadius: 10, alignItems: "center", marginTop: 12 },
  buttonText: { color: colors.white, fontWeight: "900", fontSize: 12 },
  disclaimer: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 20 },
});