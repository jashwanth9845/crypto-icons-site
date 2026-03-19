"use client";

import { useState, useEffect } from "react";
import IllustrationSidePanel from "@/components/IllustrationSidePanel";
import LoadingOverlay from "@/components/LoadingOverlay";
import { supabase } from "@/lib/supabase";
import { Illustration } from "@/types/illustration";
import { useUploadFlow } from "./hooks/useUploadFlow";
import UploadModal from "./components/UploadModal";
import IllustrationCard from "./components/IllustrationCard";
import SearchControlBar from "./components/SearchControlBar";
import FilterSidebar, { SortBy, ViewFilters } from "./components/FilterSidebar";
import { useSession } from "@/hooks/useSession";
import { can, NAME_TAGS } from "@/lib/permissions";

const DEFAULT_VIEW_FILTERS: ViewFilters = {
  confirmed: false, inProgress: false, updated: false,
  underReview: false, darkOnly: false, lightOnly: false,
};

// --- Tree helpers for accordion ---
interface TreeNode {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  items: Illustration[];
}

function buildTree(illustrations: Illustration[]): TreeNode {
  const root: TreeNode = { name: "Root", fullPath: "", children: new Map(), items: [] };

  // Group by category_path
  const byPath = new Map<string, Illustration[]>();
  for (const ill of illustrations) {
    const path = ill.category_path || "Uncategorised";
    if (!byPath.has(path)) byPath.set(path, []);
    byPath.get(path)!.push(ill);
  }

  for (const [catPath, items] of byPath) {
    const parts = catPath.split(" > ");
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!current.children.has(part)) {
        current.children.set(part, {
          name: part,
          fullPath: parts.slice(0, i + 1).join(" > "),
          children: new Map(),
          items: [],
        });
      }
      current = current.children.get(part)!;
    }
    current.items = items;
  }

  return root;
}

export default function IllustrationsLibrary() {
  const session = useSession();
  const role = session.role;
  const [searchQuery, setSearchQuery] = useState("");
  const [illustrations, setIllustrations] = useState<Illustration[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [commentCounts, setCommentCounts] = useState<Record<number, number>>({});
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());

  // Light / Dark view — synced with global Navbar theme toggle
  const [isDarkView, setIsDarkView] = useState(false);

  useEffect(() => {
    setIsDarkView(localStorage.getItem("graphicsLabTheme") === "dark");
    const handler = (e: Event) => setIsDarkView((e as CustomEvent).detail?.dark ?? false);
    window.addEventListener("graphicsLabThemeChange", handler);
    return () => window.removeEventListener("graphicsLabThemeChange", handler);
  }, []);

  // Filter sidebar
  const [filterSidebarOpen, setFilterSidebarOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [viewFilters, setViewFilters] = useState<ViewFilters>(DEFAULT_VIEW_FILTERS);

  const isFilterActive = sortBy !== "newest" || Object.values(viewFilters).some(Boolean);

  // Custom tags persisted in localStorage so new labels are never forgotten
  const [customTags, setCustomTags] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(localStorage.getItem("graphicsLabCustomTags") || "[]"); } catch { return []; }
  });

  const handleNewTag = (tag: string) => {
    setCustomTags(prev => {
      if (prev.includes(tag)) return prev;
      const next = [...prev, tag];
      localStorage.setItem("graphicsLabCustomTags", JSON.stringify(next));
      return next;
    });
  };

  const availableTags = [...new Set([...NAME_TAGS, ...customTags, ...illustrations.map(i => i.name_tag).filter((t): t is string => !!t)])];

  const upload = useUploadFlow((newIllustration) => {
    setIllustrations([newIllustration, ...illustrations]);
    setSelectedId(newIllustration.id);
  });

  useEffect(() => {
    setIsMounted(true);
    fetchIllustrations();
    fetchCommentCounts();
  }, []);

  const fetchIllustrations = async () => {
    const { data, error } = await supabase
      .from('illustrations')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      console.error("Error fetching illustrations:", error);
    } else if (data) {
      setIllustrations(data);
    }
  };

  const fetchCommentCounts = async () => {
    const { data, error } = await supabase.from('comments').select('illustration_id');
    if (!error && data) {
      const counts: Record<number, number> = {};
      (data as { illustration_id: number }[]).forEach((row) => {
        counts[row.illustration_id] = (counts[row.illustration_id] || 0) + 1;
      });
      setCommentCounts(counts);
    }
  };

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("graphicsLabIllustrations", JSON.stringify(illustrations));
      window.dispatchEvent(new Event("storage"));
    }
  }, [illustrations, isMounted]);

  const handleApplyFilter = (newSortBy: SortBy, newViewFilters: ViewFilters) => {
    setSortBy(newSortBy);
    setViewFilters(newViewFilters);
  };

  const filteredIllustrations = (() => {
    let result = illustrations.filter((item) => {
      const name = item.name.toLowerCase();
      if (!name.includes(searchQuery.toLowerCase())) return false;

      const anyViewActive = Object.values(viewFilters).some(Boolean);
      if (!anyViewActive) return true;

      if (viewFilters.darkOnly && name.includes("dark")) return true;
      if (viewFilters.lightOnly && name.includes("light")) return true;
      if (viewFilters.confirmed && name.includes("confirmed")) return true;
      if (viewFilters.inProgress && (name.includes("progress") || name.includes("in_progress"))) return true;
      if (viewFilters.updated && name.includes("updated")) return true;
      if (viewFilters.underReview && (name.includes("review") || name.includes("under_review"))) return true;

      return false;
    });

    if (sortBy === "oldest") {
      result = [...result].reverse();
    } else if (sortBy === "az") {
      result = [...result].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "za") {
      result = [...result].sort((a, b) => b.name.localeCompare(a.name));
    }

    return result;
  })();

  const selectedIllustration = illustrations.find(i => i.id === selectedId) || null;

  const handleCardClick = (id: number) => {
    if (isSelectionMode) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      return;
    }
    setIsLoading(true);
    setTimeout(() => {
      setSelectedId(id);
      setIsLoading(false);
    }, 400);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    if (!confirm(`Delete ${count} illustration${count > 1 ? 's' : ''}? This cannot be undone.`)) return;

    const ids = Array.from(selectedIds);
    const { error } = await supabase.from('illustrations').delete().in('id', ids);
    if (error) { alert(`Error deleting: ${error.message}`); return; }

    const storedBookmarks = JSON.parse(localStorage.getItem("graphicsLabBookmarks") || "[]");
    localStorage.setItem("graphicsLabBookmarks", JSON.stringify(storedBookmarks.filter((bid: number) => !ids.includes(bid))));
    const storedDownloads = JSON.parse(localStorage.getItem("graphicsLabDownloaded") || "[]");
    localStorage.setItem("graphicsLabDownloaded", JSON.stringify(storedDownloads.filter((d: any) => !ids.includes(d.id))));

    setIllustrations(prev => prev.filter(ill => !ids.includes(ill.id)));
    setSelectedIds(new Set());
    setIsSelectionMode(false);
    window.dispatchEvent(new Event("storage"));
  };

  const handleDeleteIllustration = async (id: number) => {
    const { error } = await supabase.from('illustrations').delete().eq('id', id);
    if (error) { alert(`Error deleting: ${error.message}`); return; }

    setIllustrations(illustrations.filter(ill => ill.id !== id));
    const storedBookmarks = JSON.parse(localStorage.getItem("graphicsLabBookmarks") || "[]");
    localStorage.setItem("graphicsLabBookmarks", JSON.stringify(storedBookmarks.filter((bid: number) => bid !== id)));
    const storedDownloads = JSON.parse(localStorage.getItem("graphicsLabDownloaded") || "[]");
    localStorage.setItem("graphicsLabDownloaded", JSON.stringify(storedDownloads.filter((d: any) => d.id !== id)));
    window.dispatchEvent(new Event("storage"));
  };

  // Collect all unique leaf paths for expand/collapse all
  const allLeafPaths = [...new Set(filteredIllustrations.map(i => i.category_path || "Uncategorised"))];

  const togglePath = (path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const tree = buildTree(filteredIllustrations);

  const renderGrid = (items: Illustration[]) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "24px" }}>
      {items.map(illustration => (
        <IllustrationCard
          key={illustration.id}
          illustration={illustration}
          onClick={handleCardClick}
          isSelected={selectedIds.has(illustration.id)}
          isSelectionMode={isSelectionMode}
          commentCount={commentCounts[illustration.id] || 0}
          isDarkView={isDarkView}
        />
      ))}
    </div>
  );

  const renderTreeNode = (node: TreeNode, depth: number = 0): React.ReactNode => {
    const hasChildren = node.children.size > 0;
    const hasItems = node.items.length > 0;

    // Non-leaf: just recurse into children
    if (hasChildren && !hasItems) {
      return (
        <div key={node.fullPath}>
          {[...node.children.values()].map(child => renderTreeNode(child, depth + 1))}
        </div>
      );
    }

    // Leaf with items: accordion
    if (hasItems) {
      const isOpen = expandedPaths.has(node.fullPath);
      return (
        <div key={node.fullPath} style={{ marginBottom: "8px" }}>
          <button
            onClick={() => togglePath(node.fullPath)}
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
              {node.items.length}
            </span>
          </button>

          {isOpen && (
            <div style={{ padding: "20px 0 8px", animation: "fadeIn 0.2s ease" }}>
              {renderGrid(node.items)}
            </div>
          )}
        </div>
      );
    }

    // Mixed: header + children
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
            {[...node.children.values()].map(child => renderTreeNode(child, depth + 1))}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <main style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", maxWidth: "1200px", margin: "0 auto", padding: "0 20px 40px", position: "relative" }}>
      {(isLoading || upload.isUploading) && <LoadingOverlay message="Uploading Illustration..." />}

      {upload.showUploadModal && (
        <UploadModal
          uploadStep={upload.uploadStep}
          setUploadStep={upload.setUploadStep}
          fileInputRef={upload.fileInputRef}
          darkFileInputRef={upload.darkFileInputRef}
          onClose={upload.closeModal}
          onFinalize={upload.finalizeUpload}
          canAssignTag={can.assignNameTag(role)}
          nameTag={upload.nameTag}
          onNameTagChange={upload.setNameTag}
          availableTags={availableTags}
          onNewTag={handleNewTag}
        />
      )}

      <IllustrationSidePanel
        illustration={selectedIllustration}
        onClose={() => setSelectedId(null)}
        onDelete={handleDeleteIllustration}
        role={role}
        isDarkView={isDarkView}
        availableTags={availableTags}
        onNewTag={handleNewTag}
        onIllustrationUpdate={(id, fields) => {
          setIllustrations(prev => prev.map(ill => ill.id === id ? { ...ill, ...fields } : ill));
        }}
      />

      <FilterSidebar
        isOpen={filterSidebarOpen}
        onClose={() => setFilterSidebarOpen(false)}
        appliedSortBy={sortBy}
        appliedViewFilters={viewFilters}
        onApply={handleApplyFilter}
      />

      <input type="file" accept="image/*" ref={upload.fileInputRef} onChange={upload.handleLightUpload} style={{ display: "none" }} />
      <input type="file" accept="image/*" ref={upload.darkFileInputRef} onChange={upload.handleDarkUpload} style={{ display: "none" }} />

      <SearchControlBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onFilterClick={() => setFilterSidebarOpen(true)}
        isFilterActive={isFilterActive}
        onUploadClick={upload.openModal}
        isSelectionMode={isSelectionMode}
        onToggleSelectionMode={() => { setIsSelectionMode(!isSelectionMode); setSelectedIds(new Set()); }}
        selectedIdsCount={selectedIds.size}
        onBulkDelete={handleBulkDelete}
        role={role}
        expandCollapseButton={
          <button
            onClick={() => {
              if (expandedPaths.size === allLeafPaths.length) {
                setExpandedPaths(new Set());
              } else {
                setExpandedPaths(new Set(allLeafPaths));
              }
            }}
            title={expandedPaths.size === allLeafPaths.length ? "Collapse all" : "Expand all"}
            style={{ width: "48px", height: "48px", borderRadius: "50%", border: "1px solid var(--border-color)", backgroundColor: "var(--input-bg)", color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {expandedPaths.size === allLeafPaths.length ? (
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
        }
      />

      {/* Title + stats */}
      <h1 style={{ fontSize: "32px", fontWeight: 700, margin: "0 0 8px", color: "var(--text-primary)" }}>
        Illustrations Library
      </h1>
      <p style={{ fontSize: "14px", color: "var(--text-secondary)", margin: "0 0 24px" }}>
        {filteredIllustrations.length} illustration{filteredIllustrations.length !== 1 ? "s" : ""} across {allLeafPaths.length} categories
      </p>

      {/* Accordion content */}
      {filteredIllustrations.length === 0 ? (
        <div style={{ textAlign: "center", padding: "64px 0", color: "var(--text-secondary)" }}>
          <p style={{ fontSize: "18px", fontWeight: 500 }}>No illustrations found.</p>
          <p style={{ marginTop: "8px" }}>Try adjusting your filters or search query.</p>
        </div>
      ) : searchQuery ? (
        // Flat grid when searching
        renderGrid(filteredIllustrations)
      ) : (
        // Accordion view when browsing
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {[...tree.children.values()].map((topLevel) => (
            <div key={topLevel.fullPath} style={{ marginBottom: "32px" }}>
              <h2 style={{
                fontSize: "22px", fontWeight: 800, color: "#6d28d9", margin: "0 0 16px",
                padding: "10px 20px", backgroundColor: "#ede9fe", border: "1.5px solid #c4b5fd",
                borderRadius: "14px", display: "inline-block",
              }}>
                {topLevel.name}
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                {[...topLevel.children.values()].map(child => renderTreeNode(child, 1))}
                {topLevel.items.length > 0 && renderTreeNode(topLevel, 1)}
              </div>
            </div>
          ))}
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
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
