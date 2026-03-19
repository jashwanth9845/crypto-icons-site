"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import type { Asset } from "@/types/asset";

interface AssetSidePanelProps {
  asset: Asset | null;
  onClose: () => void;
  isDarkView?: boolean;
}

export default function AssetSidePanel({ asset, onClose, isDarkView = false }: AssetSidePanelProps) {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [selectedSize, setSelectedSize] = useState<"1x" | "2x" | "3x">("1x");
  const [isDarkPreview, setIsDarkPreview] = useState(isDarkView);
  const [nameCopied, setNameCopied] = useState(false);

  useEffect(() => { setIsDarkPreview(isDarkView); }, [isDarkView]);

  useEffect(() => {
    if (asset) {
      const bookmarks = JSON.parse(localStorage.getItem("graphicsLabAssetBookmarks") || "[]");
      setIsBookmarked(bookmarks.includes(asset.id));
    }
  }, [asset]);

  if (!asset) return null;

  const hasDarkVariant = !!asset.dark_svg_url || !!asset.dark_png_url;
  const previewSrc = isDarkPreview && asset.dark_svg_url
    ? asset.dark_svg_url
    : (asset.svg_url || asset.png_url || "");
  const devName = isDarkPreview && hasDarkVariant
    ? asset.name + "_dark"
    : asset.name + "_light";

  const handleCopyName = () => {
    navigator.clipboard.writeText(devName).then(() => {
      setNameCopied(true);
      setTimeout(() => setNameCopied(false), 2000);
    });
  };

  const handleCopySVG = async () => {
    const src = isDarkPreview && asset.dark_svg_url ? asset.dark_svg_url : asset.svg_url;
    if (!src) { alert("No SVG available for this asset."); return; }
    try {
      const response = await fetch(src);
      const text = await response.text();
      await navigator.clipboard.writeText(text);
      alert("SVG copied to clipboard!");
    } catch {
      alert("Failed to copy SVG.");
    }
  };

  const downloadSVG = async () => {
    const src = isDarkPreview && asset.dark_svg_url ? asset.dark_svg_url : asset.svg_url;
    if (!src) return;
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `${devName}.svg`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      const link = document.createElement("a");
      link.download = `${devName}.svg`;
      link.href = src;
      link.click();
    }
  };

  const downloadPNG = () => {
    // Direct PNG URL if available
    const pngSrc = isDarkPreview && asset.dark_png_url ? asset.dark_png_url : asset.png_url;
    if (pngSrc) {
      const link = document.createElement("a");
      link.download = `${devName}.png`;
      link.href = pngSrc;
      link.click();
      return;
    }
    // Fallback: canvas conversion from SVG
    const src = previewSrc;
    if (!src) return;
    const canvas = document.createElement("canvas");
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    img.onload = () => {
      const scale = parseInt(selectedSize);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const link = document.createElement("a");
        link.download = `${devName}_${selectedSize}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      }
    };
  };

  const toggleBookmark = () => {
    const bookmarks = JSON.parse(localStorage.getItem("graphicsLabAssetBookmarks") || "[]");
    const next = isBookmarked
      ? bookmarks.filter((id: number) => id !== asset.id)
      : [...bookmarks, asset.id];
    localStorage.setItem("graphicsLabAssetBookmarks", JSON.stringify(next));
    setIsBookmarked(!isBookmarked);
  };

  const categoryPath = [
    asset.categories?.name,
    asset.subcategories?.name,
  ].filter(Boolean).join(" > ");

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)", zIndex: 3000, backdropFilter: "blur(4px)" }} />

      {/* Panel */}
      <div style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: "100%", maxWidth: "450px", backgroundColor: "var(--background)", zIndex: 3100, boxShadow: "-10px 0 30px rgba(0,0,0,0.1)", display: "flex", flexDirection: "column", overflowY: "auto", animation: "slideIn 0.3s ease-out" }}>
        {/* Header */}
        <div style={{ padding: "24px 24px 16px", display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <button onClick={onClose} style={{ display: "flex", alignItems: "center", gap: "8px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", padding: 0 }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
            </button>
            <button onClick={toggleBookmark} style={{ background: "none", border: "none", cursor: "pointer", color: isBookmarked ? "#7c3aed" : "var(--text-secondary)" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
            </button>
          </div>

          {/* Category breadcrumb */}
          {categoryPath && (
            <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)", letterSpacing: "0.03em" }}>
              {categoryPath}
            </div>
          )}

          <h2 style={{ margin: 0, fontSize: "22px", fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.2 }}>
            {asset.display_name}
          </h2>
        </div>

        {/* Content */}
        <div style={{ padding: "32px", display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Preview */}
          <div style={{ position: "relative", borderRadius: "16px", overflow: "hidden", aspectRatio: "4 / 3", backgroundColor: isDarkPreview ? "#1f2937" : "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", transition: "background-color 0.3s ease" }}>
            {previewSrc && (
              <Image src={previewSrc} alt={asset.display_name} fill sizes="450px" style={{ objectFit: "contain", padding: "32px" }} />
            )}
            {/* Light/Dark toggle */}
            {hasDarkVariant && (
              <div style={{ position: "absolute", bottom: "12px", right: "12px", display: "flex", gap: "4px", backgroundColor: "rgba(255,255,255,0.9)", borderRadius: "10px", padding: "4px", boxShadow: "0 2px 8px rgba(0,0,0,0.12)" }}>
                <button onClick={() => setIsDarkPreview(false)} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: !isDarkPreview ? "#f3f4f6" : "transparent" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={!isDarkPreview ? "#f59e0b" : "#9ca3af"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                </button>
                <button onClick={() => setIsDarkPreview(true)} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: isDarkPreview ? "#374151" : "transparent" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isDarkPreview ? "#fbbf24" : "#9ca3af"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                </button>
              </div>
            )}
          </div>

          {/* Dev name badge */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div onClick={handleCopyName} title="Copy developer name" style={{ display: "inline-flex", alignItems: "center", gap: "8px", backgroundColor: "#ede9fe", borderRadius: "10px", padding: "8px 12px", cursor: "pointer" }}>
              <span style={{ fontSize: "13px", fontWeight: 600, color: "#6d28d9", fontFamily: "monospace", letterSpacing: "0.01em" }}>
                {devName}
              </span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6d28d9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
            </div>
            {nameCopied && <span style={{ fontSize: "12px", fontWeight: 500, color: "#16a34a" }}>Copied</span>}
          </div>

          {/* Tags */}
          {asset.tags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {asset.tags.map((tag) => (
                <span key={tag} style={{ padding: "4px 10px", borderRadius: "8px", fontSize: "12px", fontWeight: 600, backgroundColor: "var(--input-bg)", color: "var(--text-secondary)", border: "1px solid var(--border-color)" }}>
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Actions grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <button onClick={handleCopySVG} style={{ padding: "12px", borderRadius: "12px", border: "1px solid var(--border-color)", background: "var(--background)", color: "var(--text-primary)", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
              Copy SVG
            </button>
            <button onClick={downloadSVG} style={{ padding: "12px", borderRadius: "12px", border: "1px solid var(--border-color)", background: "var(--background)", color: "var(--text-primary)", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
              Download SVG
            </button>
          </div>

          {/* PNG Download row */}
          <div style={{ display: "flex", gap: "12px" }}>
            <div style={{ position: "relative", flex: 1 }}>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value as "1x" | "2x" | "3x")}
                style={{ width: "100%", height: "48px", padding: "0 16px", borderRadius: "12px", border: "1px solid var(--border-color)", background: "var(--input-bg)", color: "var(--text-primary)", fontSize: "16px", outline: "none", appearance: "none" }}
              >
                <option value="1x">1x Size</option>
                <option value="2x">2x Size</option>
                <option value="3x">3x Size</option>
              </select>
              <div style={{ position: "absolute", right: "16px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "var(--text-secondary)" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </div>
            </div>
            <button onClick={downloadPNG} style={{ flex: 1.5, background: "#7c3aed", color: "#ffffff", border: "none", borderRadius: "12px", fontWeight: 700, cursor: "pointer", padding: "0 20px" }}>
              Download as PNG
            </button>
          </div>

          {/* Metadata */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "16px", borderRadius: "12px", backgroundColor: "var(--input-bg)", border: "1px solid var(--border-color)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
              <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>Type</span>
              <span style={{ color: "var(--text-primary)", fontWeight: 600, textTransform: "capitalize" }}>{asset.asset_type}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
              <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>Format</span>
              <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                {[asset.svg_url && "SVG", asset.png_url && "PNG"].filter(Boolean).join(", ")}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
              <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>Dark variant</span>
              <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{hasDarkVariant ? "Yes" : "No"}</span>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </>
  );
}
