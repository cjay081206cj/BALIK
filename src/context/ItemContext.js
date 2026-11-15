import React, { createContext, useContext } from "react";
import useLocalStorage from "../hooks/useLocalStorage";

const ItemContext = createContext(null);

const starterItems = [
  {
    id: "demo-1", title: "Black water bottle", category: "Bottle",
    description: "Matte black insulated bottle with a small sticker near the bottom.",
    location: "Library, 2nd floor", date: "2026-11-12", type: "Found",
    status: "Open", reporter: "Sample Student", imageUrl: "",
    createdAt: "2026-11-12T09:00:00.000Z",
  },
  {
    id: "demo-2", title: "Blue pencil case", category: "School Supplies",
    description: "Small blue fabric pencil case. Has a name tag inside.",
    location: "Room 204", date: "2026-11-13", type: "Lost",
    status: "Open", reporter: "Sample Student", imageUrl: "",
    createdAt: "2026-11-13T10:30:00.000Z",
  },
  {
    id: "demo-3", title: "Set of keys", category: "Personal Items",
    description: "Three silver keys with a round green keychain.",
    location: "Canteen", date: "2026-11-14", type: "Found",
    status: "Pending Claim", reporter: "Sample Student", imageUrl: "",
    createdAt: "2026-11-14T08:15:00.000Z",
  },
];

export function ItemProvider({ children }) {
  const [items, setItems, ready] = useLocalStorage("balik:items", starterItems);

  const addItem = (details) => {
    const item = {
      ...details,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      status: "Open",
      createdAt: new Date().toISOString(),
    };
    setItems((current) => [item, ...current]);
    return item;
  };

  const updateItem = (id, changes) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  };

  const requestClaim = (id, claimantName, message) => {
    updateItem(id, {
      status: "Pending Claim",
      claimRequest: { claimantName, message, requestedAt: new Date().toISOString() },
    });
  };

  return (
    <ItemContext.Provider value={{ items, addItem, updateItem, requestClaim, ready }}>
      {children}
    </ItemContext.Provider>
  );
}

export function useItems() {
  const context = useContext(ItemContext);
  if (!context) throw new Error("useItems must be used inside ItemProvider");
  return context;
}