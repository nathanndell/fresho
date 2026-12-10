import type { SupabaseClient } from "@supabase/supabase-js";
import type { BarcodeProduct } from "./types";

interface OffProduct {
  product_name?: string;
  product_name_en?: string;
  generic_name_en?: string;
  brands?: string;
  categories?: string;
  image_front_small_url?: string;
  image_small_url?: string;
}

function mapCategory(raw?: string): string | null {
  if (!raw) return null;
  const first = raw.split(",").map((s) => s.trim()).filter(Boolean).pop();
  if (!first) return null;
  const lower = first.toLowerCase();
  if (/milk|cheese|yoghurt|yogurt|butter|cream|egg|dairy/.test(lower)) return "Dairy & eggs";
  if (/meat|chicken|beef|pork|fish|salmon|sausage|bacon/.test(lower)) return "Meat & fish";
  if (/fruit|vegetable|salad|herb|potato|tomato/.test(lower)) return "Fruit & veg";
  if (/bread|bakery|cake|pastry|flour/.test(lower)) return "Bakery";
  if (/frozen|ice.cream/.test(lower)) return "Frozen";
  if (/drink|juice|soda|water|coffee|tea|beer|wine/.test(lower)) return "Drinks";
  if (/sauce|ketchup|mayonnaise|condiment|spice/.test(lower)) return "Sauces & condiments";
  if (/pasta|rice|cereal|grain|snack|biscuit/.test(lower)) return "Dry goods";
  return "Other";
}

/**
 * Lookup order: 1) Fresho's shared barcode_products cache in Supabase,
 * 2) Open Food Facts. A successful OFF result is written back to the cache
 * so the next scan of the same product is instant and works offline-ish.
 * Returns null when the barcode is unknown everywhere (user types it in).
 */
export async function lookupBarcode(
  supabase: SupabaseClient,
  barcode: string,
): Promise<BarcodeProduct | null> {
  const code = barcode.trim();
  if (!code) return null;

  const { data: cached } = await supabase
    .from("barcode_products")
    .select("barcode,name,brand,category,image_url,source")
    .eq("barcode", code)
    .maybeSingle();
  if (cached) return cached as BarcodeProduct;

  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { status?: number; product?: OffProduct };
    const p = json.product;
    const name = p?.product_name_en || p?.product_name || p?.generic_name_en;
    if (!p || json.status !== 1 || !name) return null;

    const product: BarcodeProduct = {
      barcode: code,
      name: name.trim(),
      brand: p.brands?.split(",")[0]?.trim() || null,
      category: mapCategory(p.categories),
      image_url: p.image_front_small_url || p.image_small_url || null,
      source: "open_food_facts",
    };

    // Best-effort cache write; never block the user on it.
    await supabase.from("barcode_products").upsert(
      {
        barcode: product.barcode,
        name: product.name,
        brand: product.brand,
        category: product.category,
        image_url: product.image_url,
        source: product.source,
        raw: p as unknown as Record<string, unknown>,
        last_fetched_at: new Date().toISOString(),
      },
      { onConflict: "barcode" },
    );

    return product;
  } catch {
    return null;
  }
}

export function isValidBarcode(code: string): boolean {
  return /^[0-9]{4,32}$/.test(code.trim());
}
