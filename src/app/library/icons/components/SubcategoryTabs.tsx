"use client";

import type { Subcategory } from "@/types/asset";

interface SubcategoryTabsProps {
  subcategories: Subcategory[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}

export default function SubcategoryTabs({ subcategories, selectedId, onSelect }: SubcategoryTabsProps) {
  if (subcategories.length === 0) return null;

  return (
    <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "4px" }}>
      <button
        onClick={() => onSelect(null)}
        style={{
          padding: "6px 16px", borderRadius: "16px", fontSize: "13px", fontWeight: 600,
          cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease",
          border: `1.5px solid ${selectedId === null ? "#7c3aed" : "var(--border-color)"}`,
          backgroundColor: selectedId === null ? "#ede9fe" : "transparent",
          color: selectedId === null ? "#7c3aed" : "var(--text-secondary)",
        }}
      >
        All
      </button>
      {subcategories.map((sub) => (
        <button
          key={sub.id}
          onClick={() => onSelect(sub.id)}
          style={{
            padding: "6px 16px", borderRadius: "16px", fontSize: "13px", fontWeight: 600,
            cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease",
            border: `1.5px solid ${selectedId === sub.id ? "#7c3aed" : "var(--border-color)"}`,
            backgroundColor: selectedId === sub.id ? "#ede9fe" : "transparent",
            color: selectedId === sub.id ? "#7c3aed" : "var(--text-secondary)",
          }}
        >
          {sub.name}
        </button>
      ))}
    </div>
  );
}
