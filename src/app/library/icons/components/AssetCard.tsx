"use client";

import { useState } from "react";
import Image from "next/image";
import type { Asset } from "@/types/asset";

interface AssetCardProps {
  asset: Asset;
  onClick: (id: number) => void;
  isDarkView?: boolean;
}

export default function AssetCard({ asset, onClick, isDarkView = false }: AssetCardProps) {
  const [showDownloadPopup, setShowDownloadPopup] = useState(false);
  const [pngSize, setPngSize] = useState<"1x" | "2x" | "3x">("1x");
  const [svgCopied, setSvgCopied] = useState(false);

  const imageSrc = isDarkView && asset.dark_svg_url
    ? asset.dark_svg_url
    : (asset.svg_url || asset.png_url || "");

  const handleDownloadClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDownloadPopup(true);
  };

  const handleCopySVG = async () => {
    const src = isDarkView && asset.dark_svg_url ? asset.dark_svg_url : asset.svg_url;
    if (!src) return;
    try {
      const response = await fetch(src);
      const text = await response.text();
      await navigator.clipboard.writeText(text);
      setSvgCopied(true);
      setTimeout(() => setSvgCopied(false), 2000);
    } catch {
      alert("Failed to copy SVG");
    }
  };

  const handleDownloadSVG = async () => {
    const src = isDarkView && asset.dark_svg_url ? asset.dark_svg_url : asset.svg_url;
    if (!src) return;
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `${asset.name}${isDarkView ? "_dark" : "_light"}.svg`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      const link = document.createElement("a");
      link.download = `${asset.name}.svg`;
      link.href = src;
      link.click();
    }
  };

  const handleDownloadPNG = () => {
    // If we have a direct PNG URL, use it
    const pngSrc = isDarkView && asset.dark_png_url ? asset.dark_png_url : asset.png_url;
    if (pngSrc) {
      const link = document.createElement("a");
      link.download = `${asset.name}${isDarkView ? "_dark" : "_light"}.png`;
      link.href = pngSrc;
      link.click();
      return;
    }
    // Fallback: convert SVG to PNG via canvas
    const src = imageSrc;
    if (!src) return;
    const canvas = document.createElement("canvas");
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    img.onload = () => {
      const scale = parseInt(pngSize);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const link = document.createElement("a");
        link.download = `${asset.name}_${pngSize}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      }
    };
  };

  if (!imageSrc) return null;

  return (
    <>
      <div
        onClick={() => onClick(asset.id)}
        style={{
          position: "relative", aspectRatio: "1 / 1", borderRadius: "16px",
          backgroundColor: "var(--card-bg)", overflow: "hidden",
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          border: "2px solid transparent",
          transition: "transform 0.3s ease, box-shadow 0.3s ease",
          cursor: "pointer", display: "flex", flexDirection: "column",
        }}
        className="illustration-card"
      >
        {/* Asset type badge */}
        <div style={{ position: "absolute", top: "10px", left: "10px", zIndex: 10, padding: "2px 8px", borderRadius: "8px", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", backgroundColor: asset.asset_type === "icon" ? "#dbeafe" : "#ede9fe", color: asset.asset_type === "icon" ? "#2563eb" : "#7c3aed" }}>
          {asset.asset_type}
        </div>

        {/* Image */}
        <div style={{ position: "relative", flex: 1, backgroundColor: isDarkView ? "#1f2937" : "var(--input-bg)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", transition: "background-color 0.3s ease" }}>
          {imageSrc && (
            <Image
              src={imageSrc}
              alt={asset.display_name}
              fill
              sizes="(max-width: 768px) 50vw, 200px"
              style={{ objectFit: "contain", padding: "24px", transition: "transform 0.3s ease" }}
              className="illustration-img"
            />
          )}

          {/* Download button */}
          <button
            onClick={handleDownloadClick}
            title="Download"
            style={{ position: "absolute", bottom: "10px", right: "10px", zIndex: 10, width: "32px", height: "32px", borderRadius: "8px", backgroundColor: "rgba(255,255,255,0.9)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.15)" }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>
        </div>

        {/* Footer */}
        <div style={{ padding: "12px 16px", backgroundColor: "var(--card-bg)", borderTop: "1px solid var(--border-color)", display: "flex", alignItems: "center", gap: "8px" }}>
          <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flex: 1 }}>
            {asset.display_name}
          </h3>
        </div>
      </div>

      {/* Download popup */}
      {showDownloadPopup && (
        <div
          onClick={(e) => { e.stopPropagation(); setShowDownloadPopup(false); }}
          style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: "var(--background)", borderRadius: "20px", padding: "28px", width: "320px", boxShadow: "0 24px 48px rgba(0,0,0,0.2)", display: "flex", flexDirection: "column", gap: "16px" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>{asset.display_name}</h3>
              <button onClick={() => setShowDownloadPopup(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", display: "flex", padding: "4px" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            {/* SVG options */}
            {asset.svg_url && (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <button onClick={handleCopySVG} style={{ padding: "12px 16px", borderRadius: "12px", border: "1px solid var(--border-color)", background: "var(--input-bg)", color: "var(--text-primary)", fontWeight: 600, fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                  {svgCopied ? <span style={{ color: "#16a34a" }}>Copied!</span> : "Copy SVG"}
                </button>
                <button onClick={handleDownloadSVG} style={{ padding: "12px 16px", borderRadius: "12px", border: "1px solid var(--border-color)", background: "var(--input-bg)", color: "var(--text-primary)", fontWeight: 600, fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  Download SVG
                </button>
              </div>
            )}

            <div style={{ height: "1px", backgroundColor: "var(--border-color)" }} />

            {/* PNG options */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Download PNG</span>
              <div style={{ display: "flex", gap: "8px" }}>
                {(["1x", "2x", "3x"] as const).map(size => (
                  <button key={size} onClick={() => setPngSize(size)} style={{ flex: 1, padding: "8px", borderRadius: "10px", border: `1.5px solid ${pngSize === size ? "#7c3aed" : "var(--border-color)"}`, backgroundColor: pngSize === size ? "#ede9fe" : "var(--input-bg)", color: pngSize === size ? "#7c3aed" : "var(--text-secondary)", fontWeight: 700, fontSize: "14px", cursor: "pointer" }}>
                    {size}
                  </button>
                ))}
              </div>
              <button onClick={handleDownloadPNG} style={{ padding: "12px 16px", borderRadius: "12px", backgroundColor: "#7c3aed", color: "#fff", fontWeight: 600, fontSize: "14px", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                Download {pngSize} PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
