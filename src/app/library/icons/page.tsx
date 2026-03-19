"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { fetchCategories, fetchAssets } from "@/lib/assets";
import type { Category, Asset, AssetFilters } from "@/types/asset";
import AssetCard from "./components/AssetCard";
import AssetSidePanel from "@/components/AssetSidePanel";

export default function IconsLibrary() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategoryId] = useState<number | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<AssetFilters["sortBy"]>("az");
  const [filterType, setFilterType] = useState<"all" | "icon" | "illustration">("all");
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<number>>(new Set());

  // Dark view — synced with global theme toggle
  const [isDarkView, setIsDarkView] = useState(false);
  useEffect(() => {
    setIsDarkView(localStorage.getItem("graphicsLabTheme") === "dark");
    const handler = (e: Event) => setIsDarkView((e as CustomEvent).detail?.dark ?? false);
    window.addEventListener("graphicsLabThemeChange", handler);
    return () => window.removeEventListener("graphicsLabThemeChange", handler);
  }, []);

  // Load categories on mount
  useEffect(() => {
    fetchCategories().then(setCategories).catch(console.error);
  }, []);

  // Load assets when filters change
  const loadAssets = useCallback(async () => {
    setIsLoading(true);
    try {
      const filters: AssetFilters = { sortBy };
      if (selectedCategoryId) filters.categoryId = selectedCategoryId;
      if (searchQuery) filters.search = searchQuery;
      if (filterType !== "all") filters.assetType = filterType;
      const data = await fetchAssets(filters);
      setAssets(data);
    } catch (err) {
      console.error("Error loading assets:", err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCategoryId, searchQuery, sortBy, filterType]);

  useEffect(() => { loadAssets(); }, [loadAssets]);

  // Debounced search
  const [searchInput, setSearchInput] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || null;
  const isFilterActive = sortBy !== "az" || filterType !== "all";

  // Group assets by category for accordion view
  const assetsByCategory = new Map<number, Asset[]>();
  for (const asset of assets) {
    const catId = asset.category_id;
    if (!assetsByCategory.has(catId)) assetsByCategory.set(catId, []);
    assetsByCategory.get(catId)!.push(asset);
  }

  // Build a tree from category names like "V3 MVP epic 4 > Trading screens > Spot view > coin view"
  interface TreeNode {
    name: string;
    fullPath: string;
    categoryId?: number;
    children: Map<string, TreeNode>;
    assets: Asset[];
  }

  const buildTree = (): TreeNode => {
    const root: TreeNode = { name: "Root", fullPath: "", children: new Map(), assets: [] };

    for (const cat of categories) {
      const parts = cat.name.split(" > ");
      let current = root;

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (!current.children.has(part)) {
          current.children.set(part, {
            name: part,
            fullPath: parts.slice(0, i + 1).join(" > "),
            children: new Map(),
            assets: [],
          });
        }
        current = current.children.get(part)!;
      }

      // Leaf node — attach category ID and assets
      current.categoryId = cat.id;
      current.assets = assetsByCategory.get(cat.id) || [];
    }

    return root;
  };

  const tree = buildTree();

  const renderTreeNode = (node: TreeNode, depth: number = 0): React.ReactNode => {
    const hasChildren = node.children.size > 0;
    const hasAssets = node.assets.length > 0;

    // For non-leaf nodes with children, render as accordion header
    if (hasChildren && !hasAssets) {
      return (
        <div key={node.fullPath} style={{ marginLeft: depth > 0 ? 0 : 0 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {[...node.children.values()].map((child) => renderTreeNode(child, depth + 1))}
          </div>
        </div>
      );
    }

    // Leaf nodes with assets — render as expandable accordion section
    if (hasAssets) {
      const isOpen = expandedCategories.has(node.categoryId!);
      return (
        <div key={node.fullPath} style={{ marginBottom: "8px" }}>
          <button
            onClick={() => {
              setExpandedCategories((prev) => {
                const next = new Set(prev);
                if (next.has(node.categoryId!)) next.delete(node.categoryId!);
                else next.add(node.categoryId!);
                return next;
              });
            }}
            style={{
              width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "14px 20px", borderRadius: "14px", border: "1.5px solid var(--border-color)",
              backgroundColor: isOpen ? "#ede9fe" : "var(--card-bg)", cursor: "pointer",
              transition: "all 0.2s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <svg
                width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke={isOpen ? "#7c3aed" : "var(--text-secondary)"}
                strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s ease", flexShrink: 0 }}
              >
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
              <span style={{ fontSize: "15px", fontWeight: 700, color: isOpen ? "#6d28d9" : "var(--text-primary)" }}>
                {node.fullPath}
              </span>
            </div>
            <span style={{
              fontSize: "12px", fontWeight: 700, padding: "4px 10px", borderRadius: "20px",
              backgroundColor: isOpen ? "#c4b5fd" : "var(--input-bg)",
              color: isOpen ? "#4c1d95" : "var(--text-secondary)",
            }}>
              {node.assets.length}
            </span>
          </button>

          {isOpen && (
            <div style={{ padding: "20px 0 8px", animation: "fadeIn 0.2s ease" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "16px" }}>
                {node.assets.map((asset) => (
                  <AssetCard key={asset.id} asset={asset} onClick={setSelectedAssetId} isDarkView={isDarkView} />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // Nodes with children but also has sub-trees
    if (hasChildren) {
      return (
        <div key={node.fullPath}>
          {depth > 0 && (
            <h3 style={{
              fontSize: "18px", fontWeight: 800, color: "#6d28d9", margin: "24px 0 16px",
              padding: "8px 16px", backgroundColor: "#ede9fe", border: "1.5px solid #c4b5fd",
              borderRadius: "12px", display: "inline-block",
            }}>
              {node.name}
            </h3>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {[...node.children.values()].map((child) => renderTreeNode(child, depth + 1))}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <main style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", maxWidth: "1200px", margin: "0 auto", padding: "0 20px 40px", position: "relative" }}>
      {/* Side panel */}
      {selectedAsset && (
        <AssetSidePanel asset={selectedAsset} onClose={() => setSelectedAssetId(null)} isDarkView={isDarkView} />
      )}

      {/* Search bar */}
      <div style={{ position: "sticky", top: "60px", zIndex: 1000, backgroundColor: "var(--background)", padding: "24px 0", display: "flex", alignItems: "center", gap: "16px" }}>
        <Link href="/dashboard" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "48px", height: "48px", borderRadius: "50%", backgroundColor: "var(--input-bg)", color: "var(--text-primary)", textDecoration: "none", flexShrink: 0 }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Link>

        <div style={{ position: "relative", flex: 1, height: "48px" }}>
          <div style={{ position: "absolute", left: "16px", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)", pointerEvents: "none" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search icons by name, tag, or category..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ width: "100%", height: "100%", padding: "0 16px 0 48px", borderRadius: "24px", border: "1px solid var(--border-color)", backgroundColor: "var(--input-bg)", color: "var(--text-primary)", fontSize: "16px", outline: "none" }}
          />
        </div>

        <button
          onClick={() => setShowFilterPanel(!showFilterPanel)}
          title="Filter & Sort"
          style={{ width: "48px", height: "48px", borderRadius: "50%", border: `1px solid ${isFilterActive ? "#7c3aed" : "var(--border-color)"}`, backgroundColor: isFilterActive ? "#ede9fe" : "var(--input-bg)", color: isFilterActive ? "#7c3aed" : "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
          </svg>
        </button>

        {/* Expand/Collapse all */}
        <button
          onClick={() => {
            if (expandedCategories.size === categories.length) {
              setExpandedCategories(new Set());
            } else {
              setExpandedCategories(new Set(categories.map((c) => c.id)));
            }
          }}
          title={expandedCategories.size === categories.length ? "Collapse all" : "Expand all"}
          style={{ width: "48px", height: "48px", borderRadius: "50%", border: "1px solid var(--border-color)", backgroundColor: "var(--input-bg)", color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {expandedCategories.size === categories.length ? (
              <>
                <polyline points="4 14 10 14 10 20"></polyline>
                <polyline points="20 10 14 10 14 4"></polyline>
                <line x1="14" y1="10" x2="21" y2="3"></line>
                <line x1="3" y1="21" x2="10" y2="14"></line>
              </>
            ) : (
              <>
                <polyline points="15 3 21 3 21 9"></polyline>
                <polyline points="9 21 3 21 3 15"></polyline>
                <line x1="21" y1="3" x2="14" y2="10"></line>
                <line x1="3" y1="21" x2="10" y2="14"></line>
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Filter panel */}
      {showFilterPanel && (
        <div style={{ display: "flex", gap: "16px", alignItems: "center", padding: "12px 16px", marginBottom: "8px", borderRadius: "12px", backgroundColor: "var(--input-bg)", border: "1px solid var(--border-color)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <label style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)" }}>Sort:</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as AssetFilters["sortBy"])} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid var(--border-color)", backgroundColor: "var(--background)", color: "var(--text-primary)", fontSize: "13px", outline: "none" }}>
              <option value="az">A-Z</option>
              <option value="za">Z-A</option>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <label style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)" }}>Type:</label>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value as "all" | "icon" | "illustration")} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid var(--border-color)", backgroundColor: "var(--background)", color: "var(--text-primary)", fontSize: "13px", outline: "none" }}>
              <option value="all">All</option>
              <option value="icon">Icons only</option>
              <option value="illustration">Illustrations only</option>
            </select>
          </div>
          <button onClick={() => { setSortBy("az"); setFilterType("all"); setShowFilterPanel(false); }} style={{ marginLeft: "auto", padding: "6px 14px", borderRadius: "8px", border: "1px solid var(--border-color)", background: "var(--background)", color: "var(--text-secondary)", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
            Reset
          </button>
        </div>
      )}

      {/* Title */}
      <h1 style={{ fontSize: "32px", fontWeight: 700, margin: "0 0 8px", color: "var(--text-primary)" }}>
        Icons & Assets
      </h1>
      <p style={{ fontSize: "14px", color: "var(--text-secondary)", margin: "0 0 24px" }}>
        {isLoading ? "Loading..." : `${assets.length} assets across ${categories.length} categories`}
      </p>

      {/* Accordion tree */}
      {!isLoading && assets.length === 0 ? (
        <div style={{ textAlign: "center", padding: "64px 0", color: "var(--text-secondary)" }}>
          <p style={{ fontSize: "18px", fontWeight: 500 }}>No assets found.</p>
          <p style={{ marginTop: "8px" }}>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {searchQuery ? (
            // Flat grid when searching
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "16px" }}>
              {assets.map((asset) => (
                <AssetCard key={asset.id} asset={asset} onClick={setSelectedAssetId} isDarkView={isDarkView} />
              ))}
            </div>
          ) : (
            // Accordion view when browsing
            [...tree.children.values()].map((topLevel) => (
              <div key={topLevel.fullPath} style={{ marginBottom: "32px" }}>
                <h2 style={{
                  fontSize: "22px", fontWeight: 800, color: "#6d28d9", margin: "0 0 16px",
                  padding: "10px 20px", backgroundColor: "#ede9fe", border: "1.5px solid #c4b5fd",
                  borderRadius: "14px", display: "inline-block",
                }}>
                  {topLevel.name}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  {[...topLevel.children.values()].map((child) => renderTreeNode(child, 1))}
                  {/* If top-level itself has assets (e.g. "Web Design System" with ic_favicon) */}
                  {topLevel.assets.length > 0 && renderTreeNode(topLevel, 1)}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .illustration-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 12px 24px rgba(0,0,0,0.12) !important;
        }
        .illustration-card:hover .illustration-img {
          transform: scale(1.05);
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}} />
    </main>
  );
}
