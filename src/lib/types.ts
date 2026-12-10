export type Plan = "free" | "premium" | "multi_site";
export type Role = "owner" | "manager" | "staff";
export type IngredientStatus = "active" | "used" | "binned";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
}

export interface Business {
  id: string;
  name: string;
  owner_id: string;
  plan: Plan;
  created_at: string;
  updated_at: string;
}

export interface Membership {
  id: string;
  business_id: string;
  user_id: string;
  role: Role;
  created_at: string;
}

export interface Ingredient {
  id: string;
  business_id: string;
  created_by: string | null;
  name: string;
  barcode: string | null;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  quantity: number | null;
  unit: string | null;
  location: string | null;
  expiry_date: string;
  opened_date: string | null;
  notes: string | null;
  status: IngredientStatus;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  source: string;
}

export interface AlertRow {
  id: string;
  business_id: string;
  ingredient_id: string;
  kind: "expired" | "today" | "soon";
  alert_date: string;
  is_read: boolean;
  is_dismissed: boolean;
  created_at: string;
  ingredient: Pick<Ingredient, "id" | "name" | "expiry_date" | "status"> | null;
}

export interface ActivityRow {
  id: string;
  action: "added" | "edited" | "used" | "binned" | "restored" | "deleted";
  ingredient_name: string | null;
  created_at: string;
}

export interface MemberRow {
  id: string;
  role: Role;
  user_id: string;
  profile: Pick<Profile, "email" | "full_name"> | null;
}

export interface InviteRow {
  id: string;
  email: string;
  role: Role;
  token: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export const CATEGORIES = [
  "Dairy & eggs",
  "Meat & fish",
  "Fruit & veg",
  "Bakery",
  "Dry goods",
  "Frozen",
  "Drinks",
  "Sauces & condiments",
  "Other",
] as const;

export const UNITS = ["items", "packs", "kg", "g", "L", "ml"] as const;
export const LOCATIONS = ["Fridge", "Freezer", "Pantry", "Dry store", "Cellar", "Other"] as const;
export const FREE_LIMIT = 10;
