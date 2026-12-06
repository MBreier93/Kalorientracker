export type Sex = 'm' | 'w' | 'd';
export type Activity = 'sitzend' | 'leicht' | 'mittel' | 'hoch' | 'sehr_hoch';
export type Aim = 'abnehmen' | 'halten' | 'zunehmen';
export type Meal = 'fruehstueck' | 'mittag' | 'abend' | 'snack';

export interface Macros {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
}

export interface Profile {
  id: 1;
  birthYear: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  aim: Aim;
}

export interface Goal extends Macros {
  id?: number;
  validFrom: string; // YYYY-MM-DD
}

export interface Serving {
  label: string; // z. B. "1 Scheibe"
  grams: number;
}

export interface Food {
  id?: number;
  name: string;
  brand?: string;
  barcode?: string;
  blsCode?: string;
  unit: 'g' | 'ml';
  per100: Macros;
  servings: Serving[];
  source: 'eigen' | 'off' | 'bls';
  favorite: boolean;
  lastUsed?: number; // Zeitstempel
}

export interface Entry {
  id?: number;
  date: string; // YYYY-MM-DD
  meal: Meal;
  foodId?: number;
  recipeId?: number;
  name: string; // Kopie zum Zeitpunkt der Erfassung
  amount: number; // g, ml oder Portionen
  unit: 'g' | 'ml' | 'Portion';
  values: Macros; // Kopie, auf die Menge umgerechnet
  createdAt: number;
}

export interface RecipeIngredient {
  foodId: number;
  grams: number;
}

export interface Recipe {
  id?: number;
  name: string;
  portions: number;
  ingredients: RecipeIngredient[];
}

export interface Weight {
  id?: number;
  date: string;
  kg: number;
}

export const MEALS: { key: Meal; label: string }[] = [
  { key: 'fruehstueck', label: 'Frühstück' },
  { key: 'mittag', label: 'Mittagessen' },
  { key: 'abend', label: 'Abendessen' },
  { key: 'snack', label: 'Snacks' },
];
