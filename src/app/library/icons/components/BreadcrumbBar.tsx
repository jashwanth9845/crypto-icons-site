"use client";

interface BreadcrumbBarProps {
  categoryName?: string;
  subcategoryName?: string;
  onReset: () => void;
  onCategoryClick: () => void;
}

export default function BreadcrumbBar({ categoryName, subcategoryName, onReset, onCategoryClick }: BreadcrumbBarProps) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "var(--text-secondary)" }}>
      <button onClick={onReset} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontWeight: 600, padding: 0, fontSize: "13px" }}>
        Icons
      </button>
      {categoryName && (
        <>
          <span style={{ color: "var(--text-secondary)" }}>/</span>
          <button onClick={onCategoryClick} style={{ background: "none", border: "none", cursor: "pointer", color: subcategoryName ? "var(--text-secondary)" : "#7c3aed", fontWeight: 600, padding: 0, fontSize: "13px" }}>
            {categoryName}
          </button>
        </>
      )}
      {subcategoryName && (
        <>
          <span style={{ color: "var(--text-secondary)" }}>/</span>
          <span style={{ color: "#7c3aed", fontWeight: 600 }}>{subcategoryName}</span>
        </>
      )}
    </div>
  );
}
