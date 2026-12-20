export type ID = string
/** YYYY-MM-DD, no timezone conversion. */
export type LocalDate = string
/** ISO 8601 UTC timestamp. */
export type Instant = string
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export interface Entity {
  id: ID
  createdAt: Instant
  updatedAt: Instant
}

export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Optional details: a missing value means "unknown", never zero. Grams, except sodium in milligrams. */
  fiber?: number
  /** Total sugars, not the "free sugars" of the WHO guideline. */
  sugars?: number
  saturatedFat?: number
  sodiumMg?: number
}

export interface Patient extends Entity {
  name: string
  goals: string
  notes: string
  assignedDietId?: ID
  birthDate?: LocalDate
  heightCm?: number
  initialAssessment?: { date: LocalDate; weightKg: number; heightCm: number; waistCm?: number }
  anthropometryContext?: 'standard' | 'pregnancy' | 'altered-composition'
  sexForFormula?: 'female' | 'male'
  targetWeight?: { kg: number; method: 'manual' | 'devine' | 'robinson' | 'miller' | 'bmi'; confirmedAt: Instant }
  energyProfile?: {
    activityLevel?: 'low' | 'moderate' | 'active' | 'very-active'
    goal?: 'lose' | 'maintain' | 'gain'
    goalStrategy?: 'percentage' | 'fixed-kcal' | 'weekly-rate' | 'none'
    goalPercent?: number
    goalFixedKcal?: number
    goalWeeklyKg?: number
    calculationMethod?: 'mifflin' | 'harris-original' | 'harris-revised' | 'schofield' | 'owen' | 'cunningham' | 'katch-mcardle' | 'indirect-calorimetry' | 'kcal-per-kg'
    bodyFatPercent?: number
    measuredRestingKcal?: number
    kcalPerKg?: number
    adjustmentKcal?: number
    targetKcal?: number
    macroProfile?: 'general' | 'moderate-carb' | 'higher-protein' | 'higher-carb' | 'lower-carb' | 'custom'
    macroTargets?: { carbsPercent: number; proteinPercent: number; fatPercent: number }
  }
  intake?: {
    preferences: string
    exclusions: string
    allergies: string
    habits: string
    mealsAndSchedule?: string
    workAndActivity?: string
    cookingAndBudget?: string
    hydration?: string
    sleepAndStress?: string
    digestion?: string
    conditions?: string
    supplements?: string
    alcoholAndSmoking?: string
    dietHistory?: string
    preferredFoodIds: ID[]
    excludedFoodIds: ID[]
  }
  /** Missing means the default weekly frequencies. */
  varietyRules?: VarietyRules
  medications?: { id: ID; activeIngredient: string; product: string; notes: string; active: boolean }[]
}

export type FoodCategory = 'Cereali' | 'Proteine' | 'Latticini' | 'Legumi' | 'Verdura' | 'Frutta' | 'Grassi e frutta secca' | 'Altro'
/** What a food is for, so that the generator never depends on its name. Definitions are in food-kinds.ts. */
export type FoodKind = 'breakfast-cereal' | 'bread' | 'grain' | 'tuber' | 'milk' | 'yogurt' | 'fish' | 'preserved-fish' | 'cooked-legumes' | 'dry-legumes' | 'soy-protein' | 'plant-alternative' | 'eggs' | 'white-meat' | 'red-meat' | 'processed-meat' | 'fresh-cheese' | 'aged-cheese' | 'vegetable' | 'leafy-salad' | 'fruit' | 'dried-fruit' | 'nuts' | 'oil' | 'none'
/** Families with a weekly frequency. Labels are in variety.ts. */
export type FoodGroup = 'fish' | 'legumes' | 'white-meat' | 'red-meat' | 'eggs' | 'cheese' | 'plant-alternative' | 'processed-meat' | 'tubers'
/** Number of weekly meals per family, chosen by the professional. */
export interface VarietyRules { groups: Record<FoodGroup, { min: number; max: number }>; /** How many times the same main food may appear in a week. */ maxSameMain: number }
/** Practical portion in grams, in multiples of "step". */
export interface FoodServing { typical: number; min: number; max: number; step: number }
/** The fourteen groups of Regulation (EU) 1169/2011, Annex II. */
export type AllergenId = 'gluten' | 'crustaceans' | 'eggs' | 'fish' | 'peanuts' | 'soy' | 'milk' | 'nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs'
export interface Food extends Entity {
  name: string
  category: FoodCategory
  per100g: Nutrients
  /** E.g. "crudo", "cotto e scolato", "parte edibile". */
  preparation: string
  source: string
  isCustom: boolean
  /** Missing in older personal foods: the generator ignores them until the professional chooses a kind. */
  kind?: FoodKind
  /** Overrides the standard portion of the kind. */
  serving?: FoodServing
  /** Allergens of the ingredient itself; missing means "not recorded", not "none". */
  allergens?: AllergenId[]
  /** The recipe changes between products: the label must be read. */
  allergensToCheck?: boolean
  /** Chosen by the generator only when preferred, or when the usual choices are missing or already used. */
  fallback?: boolean
  /** When the values were recorded or last checked against the source. */
  sourceDate?: LocalDate
  status?: 'verified' | 'indicative'
}

export interface FoodPortion {
  id: ID
  foodId: ID
  grams: number
  /** Immutable nutritional snapshot at insertion time. */
  foodSnapshot: Pick<Food, 'name' | 'per100g' | 'preparation' | 'category' | 'source'>
}
export interface Portion extends FoodPortion { alternatives?: FoodPortion[] }

export interface Meal {
  id: ID
  name: string
  time?: string
  portions: Portion[]
  /** Why the generator proposed this meal. Removed as soon as the foods or portions are edited. */
  reason?: string
}

export interface DayVariant {
  id: ID
  name: string
  meals: Meal[]
}

export interface DietDay {
  id: ID
  weekday: Weekday
  defaultVariantId: ID
  variants: DayVariant[]
}

export interface Diet extends Entity {
  schemaVersion: 1
  revision: number
  name: string
  patientId?: ID
  status: 'draft' | 'assigned'
  startsOn: LocalDate
  endsOn?: LocalDate
  notes: string
  days: DietDay[]
  patientVisible?: boolean
  assignedAt?: Instant
}

export interface Measurement extends Entity {
  patientId: ID
  date: LocalDate
  weightKg?: number
  heightCm?: number
  circumferencesCm: {
    waist?: number
    hips?: number
    chest?: number
    arm?: number
    thigh?: number
  }
  notes: string
  enteredBy: 'nutritionist' | 'patient'
}

export interface Appointment extends Entity {
  patientId: ID
  title: string
  startsAt: Instant
  durationMinutes: number
  timeZone: string
  location: string
  notes: string
  status: 'scheduled' | 'completed' | 'cancelled'
  reminderMinutesBefore: number
  reminderAcknowledgedAt?: Instant
}

export interface ShoppingList extends Entity {
  /** Changes on regeneration, allowing checkbox updates to reject stale lists. */
  generationId: ID
  dietId: ID
  dietRevision: number
  patientId?: ID
  from: LocalDate
  to: LocalDate
  /** One selected alternative for each calendar date. */
  variantByDate: Record<LocalDate, ID>
  checkedFoodIds: ID[]
  portionChoices?: Record<LocalDate, Record<ID, ID>>
}

export interface Backup {
  format: 'gelatonutriente'
  schemaVersion: 1
  exportedAt: Instant
  patients: Patient[]
  diets: Diet[]
  foods: Food[]
  measurements: Measurement[]
  appointments: Appointment[]
  shoppingLists: ShoppingList[]
  studio?: StudioProfile
}

export interface StudioProfile {
  id: 'studio'
  name: string
  professional: string
  address: string
  contact: string
  footer: string
  logoDataUrl?: string
}
