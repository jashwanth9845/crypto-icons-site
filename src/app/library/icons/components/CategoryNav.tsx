"use client";

import type { Category } from "@/types/asset";

interface CategoryNavProps {
  categories: Category[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}

export default function CategoryNav({ categories, selectedId, onSelect }: CategoryNavProps) {
  return (
    <div style={{ display: "flex", gap: "10px", overflowX: "auto", paddingBottom: "4px" }}>
      <button
        onClick={() => onSelect(null)}
        style={{
          padding: "8px 20px", borderRadius: "20px", border: "none", fontWeight: 600, fontSize: "14px",
          cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease",
          backgroundColor: selectedId === null ? "#7c3aed" : "var(--input-bg)",
          color: selectedId === null ? "#fff" : "var(--text-secondary)",
        }}
      >
        All
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.id)}
          style={{
            padding: "8px 20px", borderRadius: "20px", border: "none", fontWeight: 600, fontSize: "14px",
            cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease",
            backgroundColor: selectedId === cat.id ? "#7c3aed" : "var(--input-bg)",
            color: selectedId === cat.id ? "#fff" : "var(--text-secondary)",
          }}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}
