import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { decode } from "base64-arraybuffer";
import { supabase } from "./supabase";

const itemPhotoBucket = "item-photos";
const chatPhotoBucket = "chat-photos";
const maxPhotoBytes = 8 * 1024 * 1024;
const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);
const imageExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

export async function pickImage() {
  if (Platform.OS === "ios") {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new Error("Allow BALIK to access your photo library to attach an image.");
    }
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    quality: 0.75,
    base64: true,
  });

  return result.canceled ? null : result.assets[0];
}

function getImageData(asset) {
  const contentType = asset.mimeType || "image/jpeg";
  if (!allowedImageTypes.has(contentType)) {
    throw new Error("Choose a JPEG, PNG, WebP, or HEIC image.");
  }
  if (!asset.base64) {
    throw new Error("Could not read the selected image. Please choose it again.");
  }

  const base64 = asset.base64.replace(/^data:[^;]+;base64,/, "");
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const sizeInBytes = Math.floor((base64.length * 3) / 4) - padding;
  if (sizeInBytes > maxPhotoBytes) {
    throw new Error("Choose an image smaller than 8 MB.");
  }

  return { bytes: decode(base64), contentType };
}

async function uploadImage(bucket, path, asset) {
  const { bytes, contentType } = getImageData(asset);
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
    contentType,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
}

function createFileName(asset) {
  const extension = imageExtensions[asset.mimeType || "image/jpeg"];
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
}

export async function uploadItemPhoto(userId, asset) {
  const path = `${userId}/${createFileName(asset)}`;
  await uploadImage(itemPhotoBucket, path, asset);
  const { data } = supabase.storage.from(itemPhotoBucket).getPublicUrl(path);
  return { path, url: data.publicUrl };
}

export function deleteItemPhoto(path) {
  return supabase.storage.from(itemPhotoBucket).remove([path]).then(({ error }) => {
    if (error) throw error;
  });
}

export async function uploadChatPhoto(claimId, asset) {
  const path = `${claimId}/${createFileName(asset)}`;
  await uploadImage(chatPhotoBucket, path, asset);
  return path;
}

export function deleteChatPhoto(path) {
  return supabase.storage.from(chatPhotoBucket).remove([path]).then(({ error }) => {
    if (error) throw error;
  });
}

export async function addChatImageUrls(messages) {
  const paths = [...new Set(messages.map((message) => message.image_path).filter(Boolean))];
  if (paths.length === 0) return messages.map((message) => ({ ...message, imageUrl: null }));

  const { data, error } = await supabase.storage
    .from(chatPhotoBucket)
    .createSignedUrls(paths, 60 * 60 * 24);
  if (error) throw error;
  const failedUrl = data.find((entry) => entry.error || !entry.signedUrl);
  if (failedUrl) throw new Error(failedUrl.error || "Could not create a chat photo link.");

  const urlsByPath = new Map(data.map((entry) => [entry.path, entry.signedUrl]));
  return messages.map((message) => ({
    ...message,
    imageUrl: message.image_path ? urlsByPath.get(message.image_path) || null : null,
  }));
}
