import { supabase } from './supabase';
import type { Asset, AssetFilters, Category, Subcategory } from '@/types/asset';

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('display_order');
  if (error) throw error;
  return data ?? [];
}

export async function fetchSubcategories(categoryId: number): Promise<Subcategory[]> {
  const { data, error } = await supabase
    .from('subcategories')
    .select('*')
    .eq('category_id', categoryId)
    .order('display_order');
  if (error) throw error;
  return data ?? [];
}

export async function fetchAssets(filters: AssetFilters = {}): Promise<Asset[]> {
  let query = supabase
    .from('assets')
    .select('*, categories(*), subcategories(*)');

  if (filters.categoryId) {
    query = query.eq('category_id', filters.categoryId);
  }
  if (filters.subcategoryId) {
    query = query.eq('subcategory_id', filters.subcategoryId);
  }
  if (filters.assetType) {
    query = query.eq('asset_type', filters.assetType);
  }
  if (filters.search) {
    const term = filters.search.toLowerCase();
    query = query.or(`name.ilike.%${term}%,display_name.ilike.%${term}%`);
  }

  // Sort
  const sortBy = filters.sortBy || 'newest';
  if (sortBy === 'newest') {
    query = query.order('created_at', { ascending: false });
  } else if (sortBy === 'oldest') {
    query = query.order('created_at', { ascending: true });
  } else if (sortBy === 'az') {
    query = query.order('display_name', { ascending: true });
  } else if (sortBy === 'za') {
    query = query.order('display_name', { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw error;

  // Client-side tag filtering (Supabase .contains on text[] can be tricky)
  let results = data ?? [];
  if (filters.search) {
    const term = filters.search.toLowerCase();
    results = results.filter(
      (a) =>
        a.name.toLowerCase().includes(term) ||
        a.display_name.toLowerCase().includes(term) ||
        a.tags.some((t: string) => t.includes(term))
    );
  }

  return results;
}

export async function fetchAssetById(id: number): Promise<Asset | null> {
  const { data, error } = await supabase
    .from('assets')
    .select('*, categories(*), subcategories(*)')
    .eq('id', id)
    .single();
  if (error) return null;
  return data;
}
