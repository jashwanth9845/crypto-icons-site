import "dotenv/config";
import AdmZip from "adm-zip";
import path from "path";
import { createClient } from "@supabase/supabase-js";

// --- Config ---
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const ZIP_PATH = path.resolve(__dirname, "../Zoho WorkDrive.zip");
const BUCKET = "assets-storage";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Noise folder names — format/container folders, not meaningful categories
const NOISE = new Set(["svg", "png", "graphics", "icons", "icon", "graphic"]);

// --- Types ---
interface FileEntry {
  fullPath: string;
  fileName: string;
  ext: string;
  category: string; // Full meaningful path like "V3 MVP epic 4 > Trading screens > Spot view > coin view"
  baseName: string;
  variant: "light" | "dark" | "neutral";
  buffer: Buffer;
}

interface AssetGroup {
  baseName: string;
  category: string;
  assetType: "icon" | "illustration";
  displayName: string;
  tags: string[];
  originalPath: string;
  svgLight?: FileEntry;
  svgDark?: FileEntry;
  pngLight?: FileEntry;
  pngDark?: FileEntry;
}

// --- Helpers ---
function slugify(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function getVariant(name: string): "light" | "dark" | "neutral" {
  const lower = name.toLowerCase();
  if (/_dark/.test(lower)) return "dark";
  if (/_light/.test(lower)) return "light";
  return "neutral";
}

function getBaseName(fileName: string): string {
  let name = fileName.replace(/\.[^.]+$/, "");
  name = name.replace(/@\d+x$/, "");
  name = name.replace(/[_-](light|dark)$/i, "");
  return name.toLowerCase();
}

function getAssetType(name: string): "icon" | "illustration" {
  return name.startsWith("ic_") ? "icon" : "illustration";
}

function generateDisplayName(baseName: string): string {
  let name = baseName.replace(/^(ic_|ill_)/, "");
  return name.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function generateTags(baseName: string, category: string): string[] {
  const tags = new Set<string>();

  // From filename (strip prefix)
  const nameWithoutPrefix = baseName.replace(/^(ic_|ill_)/, "");
  nameWithoutPrefix.split("_").forEach((w) => {
    if (w.length >= 2) tags.add(w.toLowerCase());
  });

  // From category path segments
  category.split(" > ").forEach((segment) => {
    segment.toLowerCase().split(/[\s\-_]+/).forEach((w) => {
      if (w.length >= 2 && !["the", "and", "for"].includes(w)) tags.add(w);
    });
  });

  return [...tags];
}

/**
 * Parse a ZIP entry path into a category.
 * Category = full meaningful folder path (noise folders like SVG/PNG/Graphics/Icons stripped).
 * The entire meaningful path IS the category — no separate subcategory.
 */
function parseCategory(fullPath: string): string | null {
  const parts = fullPath.split("/").filter(Boolean);
  if (parts.length < 2) return null; // need at least folder + file

  // All path segments except the filename, filtering out noise
  const meaningful = parts.slice(0, -1).filter((p) => !NOISE.has(p.toLowerCase()));

  if (meaningful.length === 0) return null;

  return meaningful.join(" > ");
}

// --- Main ---
async function main() {
  console.log("Reading ZIP file...");
  const zip = new AdmZip(ZIP_PATH);
  const entries = zip.getEntries();
  console.log(`Found ${entries.length} entries in ZIP`);

  // Parse all file entries
  const files: FileEntry[] = [];
  for (const entry of entries) {
    if (entry.isDirectory) continue;

    const fullPath = entry.entryName;
    const fileName = path.basename(fullPath);
    const ext = path.extname(fileName).slice(1).toLowerCase();

    if (ext !== "svg" && ext !== "png") continue;

    const category = parseCategory(fullPath);
    if (!category) continue;

    files.push({
      fullPath,
      fileName,
      ext,
      category,
      baseName: getBaseName(fileName),
      variant: getVariant(fileName),
      buffer: entry.getData(),
    });
  }

  console.log(`Found ${files.length} asset files (SVG + PNG)`);

  // Group by (category, baseName) to pair light/dark and SVG/PNG
  const groups = new Map<string, AssetGroup>();

  for (const file of files) {
    const key = `${file.category}||${file.baseName}`;

    if (!groups.has(key)) {
      groups.set(key, {
        baseName: file.baseName,
        category: file.category,
        assetType: getAssetType(file.baseName),
        displayName: generateDisplayName(file.baseName),
        tags: generateTags(file.baseName, file.category),
        originalPath: file.fullPath,
      });
    }

    const group = groups.get(key)!;

    if (file.ext === "svg") {
      if (file.variant === "dark") group.svgDark = file;
      else if (!group.svgLight) group.svgLight = file;
    } else if (file.ext === "png") {
      // Skip @2x/@3x variants
      if (/@\d+x\.\w+$/.test(file.fileName)) continue;
      if (file.variant === "dark") group.pngDark = file;
      else if (!group.pngLight) group.pngLight = file;
    }
  }

  console.log(`Grouped into ${groups.size} unique assets`);

  // --- Insert categories (each unique category path becomes a row) ---
  const categoryMap = new Map<string, number>();
  const uniqueCategories = [...new Set([...groups.values()].map((g) => g.category))].sort();

  console.log(`\nCreating ${uniqueCategories.length} categories...`);
  for (let i = 0; i < uniqueCategories.length; i++) {
    const name = uniqueCategories[i];
    const slug = slugify(name);
    const { data, error } = await supabase
      .from("categories")
      .upsert({ name, slug, display_order: i }, { onConflict: "slug" })
      .select("id")
      .single();
    if (error) {
      console.error(`  FAIL "${name}":`, error.message);
      continue;
    }
    categoryMap.set(name, data.id);
    console.log(`  OK [${data.id}] ${name}`);
  }

  // --- Upload files and insert assets ---
  console.log(`\nUploading ${groups.size} assets...`);
  let uploaded = 0;
  let failed = 0;

  for (const [, group] of groups) {
    const categoryId = categoryMap.get(group.category);
    if (!categoryId) { failed++; continue; }

    const catSlug = slugify(group.category);

    const urls: Record<string, string | null> = {
      svg_url: null, dark_svg_url: null, png_url: null, dark_png_url: null,
    };

    const filesToUpload: Array<{ file: FileEntry; urlKey: string }> = [];
    if (group.svgLight) filesToUpload.push({ file: group.svgLight, urlKey: "svg_url" });
    if (group.svgDark) filesToUpload.push({ file: group.svgDark, urlKey: "dark_svg_url" });
    if (group.pngLight) filesToUpload.push({ file: group.pngLight, urlKey: "png_url" });
    if (group.pngDark) filesToUpload.push({ file: group.pngDark, urlKey: "dark_png_url" });

    for (const { file, urlKey } of filesToUpload) {
      const storagePath = `${catSlug}/${file.fileName}`;
      const contentType = file.ext === "svg" ? "image/svg+xml" : "image/png";

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, file.buffer, { contentType, upsert: true });

      if (uploadError) {
        console.error(`  FAIL upload ${file.fileName}:`, uploadError.message);
        continue;
      }

      const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
      urls[urlKey] = urlData.publicUrl;
    }

    // Insert asset row (no subcategory — category IS the full path)
    const { error: insertError } = await supabase.from("assets").insert({
      name: group.baseName,
      display_name: group.displayName,
      asset_type: group.assetType,
      category_id: categoryId,
      subcategory_id: null,
      svg_url: urls.svg_url,
      dark_svg_url: urls.dark_svg_url,
      png_url: urls.png_url,
      dark_png_url: urls.dark_png_url,
      tags: group.tags,
      original_path: group.originalPath,
    });

    if (insertError) {
      console.error(`  FAIL insert ${group.baseName}:`, insertError.message);
      failed++;
    } else {
      uploaded++;
      if (uploaded % 20 === 0) console.log(`  Progress: ${uploaded} assets...`);
    }
  }

  console.log(`\nDone! ${uploaded} uploaded, ${failed} failed.`);

  // Also seed the illustrations table
  console.log("\nSeeding illustrations table from assets...");

  // Select assets, insert into illustrations
  const { data: allAssets } = await supabase.from("assets").select("*");
  if (allAssets) {
    for (const a of allAssets) {
      const imageUrl = a.svg_url || a.png_url || a.dark_svg_url || a.dark_png_url || "";
      const darkUrl = a.dark_svg_url || a.dark_png_url || null;
      await supabase.from("illustrations").insert({
        name: a.name,
        image: imageUrl,
        image_url: imageUrl,
        dark_image_url: darkUrl,
        name_tag: null, // will be set below
      });
    }
  }

  // Assign name_tags to illustrations based on category
  const { data: assetsWithCats } = await supabase
    .from("assets")
    .select("name, category_id, categories(name)");

  if (assetsWithCats) {
    for (const a of assetsWithCats) {
      const catName = ((a as any).categories?.name || "").toLowerCase();
      let tag = "Home";
      if (catName.includes("trading") || catName.includes("trade") || catName.includes("order") || catName.includes("leverage") || catName.includes("pnl") || catName.includes("funding") || catName.includes("warning")) tag = "Trading";
      else if (catName.includes("market") || catName.includes("holding") || catName.includes("history") || catName.includes("coin") || catName.includes("selector")) tag = "Market";
      else if (catName.includes("profile") || catName.includes("kyc") || catName.includes("passkey") || catName.includes("notification") || catName.includes("disabled") || catName.includes("loading")) tag = "Auth";
      else if (catName.includes("deposit") || catName.includes("wallet")) tag = "Wallet";

      await supabase.from("illustrations").update({ name_tag: tag }).eq("name", a.name);
    }
  }

  // Summary
  const { data: catCount } = await supabase.from("categories").select("id");
  const { data: assetCount } = await supabase.from("assets").select("id");
  const { data: illCount } = await supabase.from("illustrations").select("id");
  console.log(`\nDatabase summary:`);
  console.log(`  Categories: ${catCount?.length}`);
  console.log(`  Assets: ${assetCount?.length}`);
  console.log(`  Illustrations: ${illCount?.length}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
