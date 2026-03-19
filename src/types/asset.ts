export interface Category {
  id: number;
  name: string;
  slug: string;
  display_order: number;
}

export interface Subcategory {
  id: number;
  category_id: number;
  name: string;
  slug: string;
  display_order: number;
}

export interface Asset {
  id: number;
  name: string;
  display_name: string;
  asset_type: 'icon' | 'illustration';
  category_id: number;
  subcategory_id: number | null;
  svg_url: string | null;
  dark_svg_url: string | null;
  png_url: string | null;
  dark_png_url: string | null;
  tags: string[];
  status?: string;
  name_tag?: string;
  original_path?: string;
  created_at?: string;
  // Joined fields
  categories?: Category;
  subcategories?: Subcategory;
}

export interface AssetFilters {
  categoryId?: number;
  subcategoryId?: number;
  search?: string;
  assetType?: 'icon' | 'illustration';
  tags?: string[];
  sortBy?: 'newest' | 'oldest' | 'az' | 'za';
}
