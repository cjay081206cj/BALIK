export function isCvsuEmail(email) {
  return /^[A-Z0-9._%+-]+@cvsu\.edu\.ph$/i.test((email || "").trim());
}

export function isAllowedAuthEmail(email) {
  const normalizedEmail = (email || "").trim().toLowerCase();
  return isCvsuEmail(normalizedEmail) || normalizedEmail === "admindemo103@gmail.com";
}

export function getAuthErrorMessage(error) {
  const message = error?.message || "Something went wrong. Please try again.";
  if (/failed to fetch|network request failed|networkerror/i.test(message)) {
    return "Could not connect to Supabase. Check that the Project URL and publishable key in .env.local belong to the same project, then restart Expo.";
  }
  return message;
}
