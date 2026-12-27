export const HORIZONS = ["Day", "Week", "Month", "Year"] as const;
export const OWNERS = ["Eddie", "Estefany", "Both"] as const;
export const STATUSES = ["Open", "In Progress", "Waiting", "Done"] as const;
export const BUSINESS_CATEGORIES = [
  "Stop Scrolling",
  "BelaCruz",
  "Resonance 88",
  "The Astrologers Ephemeris",
  "Id8Labs",
  "Wealth Codes",
] as const;

export const LIFE_CATEGORIES = [
  "Home",
  "Money/Bills",
  "Errands",
  "Health",
  "Personal/Us",
] as const;

export const DEFAULT_CATEGORIES = [...BUSINESS_CATEGORIES, ...LIFE_CATEGORIES] as const;

export const RETIRED_CATEGORIES = ["Work/Projects"] as const;

export type Horizon = (typeof HORIZONS)[number];
export type Owner = (typeof OWNERS)[number];
export type Status = (typeof STATUSES)[number];
export type BoardScope = "production" | "preview";

export type Task = {
  id: string;
  title: string;
  notes: string;
  link: string;
  horizon: Horizon;
  owner: Owner;
  category: string;
  status: Status;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  createdBy: string;
  completedBy: string;
};

export type Viewer = {
  name: string;
  defaultOwner: Owner;
  signedIn: boolean;
};

export type TaskInput = {
  title: string;
  notes: string;
  link: string;
  horizon: Horizon;
  owner: Owner;
  category: string;
  status: Status;
};
