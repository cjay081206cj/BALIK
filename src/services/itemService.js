export const CATEGORIES = [
  "Electronics", "Wallet / ID", "School Supplies", "Clothing",
  "Bottle", "Personal Items", "Other",
];

export function filterItems(items, query, typeFilter, categoryFilter) {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    const matchesText = !normalized ||
      [item.title, item.description, item.location, item.category]
        .some((value) => (value || "").toLowerCase().includes(normalized));
    const matchesType = typeFilter === "All" || item.type === typeFilter;
    const matchesCategory = categoryFilter === "All" || item.category === categoryFilter;
    return matchesText && matchesType && matchesCategory;
  });
}

export function getStatusLabel(status) {
  return status || "Open";
}