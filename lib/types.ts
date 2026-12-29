export const HORIZONS = ["Day", "Week", "Month", "Year"] as const;
export const OWNERS = ["Eddie", "Estefany", "Both"] as const;
export const STATUSES = ["Open", "In Progress", "Waiting", "Done"] as const;
export const PRIORITIES = ["P1", "P2", "P3"] as const;
export const STORE_BUCKETS = ["Grocery", "General Store", "Specialty"] as const;
export const COLLECTION_IDS = ["the-well", "restaurants", "destinations"] as const;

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
  "Work/Projects",
] as const;

export const DEFAULT_CATEGORIES = [...BUSINESS_CATEGORIES, ...LIFE_CATEGORIES] as const;

export type Horizon = (typeof HORIZONS)[number];
export type Owner = (typeof OWNERS)[number];
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type StoreBucket = (typeof STORE_BUCKETS)[number];
export type CollectionId = (typeof COLLECTION_IDS)[number];
export type BoardScope = "production" | "preview";
export type Space = "Us" | "Eddie" | "Estefany";

export type TaskStep = {
  id: string;
  text: string;
  done: boolean;
  owner?: string;
  botPrompt?: string;
  cleared?: boolean;
};

export type Task = {
  id: string;
  title: string;
  notes: string;
  link: string;
  horizon: Horizon;
  owner: Owner;
  space: Space;
  category: string;
  status: Status;
  priority: Priority;
  dueDate: string;
  dueLabel: string;
  topFocus: boolean;
  nextMove: string;
  prep: string;
  delegatedTo: string;
  enrichment: Record<string, unknown>;
  steps: TaskStep[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  createdBy: string;
  completedBy: string;
};

export type StoreItem = {
  id: string;
  name: string;
  bucket: StoreBucket;
  checked: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type Place = {
  name: string;
  address?: string;
  hours?: string;
  phone?: string;
  website?: string;
  lat?: number;
  lng?: number;
  photo?: string;
  note?: string;
};

export type CollectionItem = {
  id: string;
  collectionId: string;
  title: string;
  addedBy: string;
  tag: string;
  status: "Open" | "Visited";
  notes: string;
  places: Place[];
  enrichment: Record<string, unknown>;
  crossListedFrom: string;
  createdAt: string;
  updatedAt: string;
};

export type Collection = {
  id: string;
  name: string;
  description: string;
  items: CollectionItem[];
};

export type CalendarEvent = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  notes: string;
  taskId: string;
  createdAt: string;
  updatedAt: string;
};

export type Viewer = {
  name: string;
  defaultOwner: Owner;
  signedIn: boolean;
};

export type BoardState = {
  tasks: Task[];
  categories: string[];
  storeList: StoreItem[];
  collections: Collection[];
  calendar: CalendarEvent[];
  viewer: Viewer;
  syncedAt: string;
};

export type TaskInput = {
  title: string;
  notes: string;
  link: string;
  horizon: Horizon;
  owner: Owner;
  category: string;
  status: Status;
  priority: Priority;
  dueDate: string;
  dueLabel: string;
  topFocus: boolean;
  nextMove: string;
  prep: string;
  delegatedTo: string;
  steps: TaskStep[];
  enrichment?: Record<string, unknown>;
};
