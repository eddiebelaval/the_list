"use client";

import {
  Image,
  Input,
  MonthView,
  Page,
  Rows,
  Segmented,
  Select,
  Status,
  WeekView,
  useGrokTheme,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "./canvas";
import type { BoardState, CalendarEvent, CollectionItem as DbSpot, StoreItem, Task } from "../lib/types";

type Owner = "Eddie" | "Estefany" | "Both";
type Horizon = "Day" | "Week" | "Month" | "Year";
type TaskStatus = "Open" | "In Progress" | "Waiting" | "Done";
type Priority = "P1" | "P2" | "P3";
type PriorityFilter = "All" | Priority;
type Readiness = "time-locked" | "ready" | "needs-input";
type ViewTab = "Tasks" | "Store" | "The Well" | "Restaurants" | "Destinations";
type TimeViewMode = "Strip" | "Week" | "Month";
type MonthChoice = "Dec 2026" | "Jan 2027";
type OwnerFilter = "All" | "Eddie" | "Estefany";

interface TaskItem {
  id: string;
  title: string;
  owner: Owner;
  horizon: Horizon;
  priority: Priority;
  dueLabel?: string;
  category: string;
  status: TaskStatus;
  readiness: Readiness;
  topFocus?: boolean;
  delegatedTo?: string;
  nextMove: string;
  prep: string;
}

interface CollectionItem {
  id: string;
  title: string;
  addedBy: Owner;
  tag: string;
  notes: string;
}

let UPDATED_AT = "Synced";
let LIVE_TODAY = "2026-12-29";
let LIVE_WEEK_START = "2026-12-27";
let LIVE_BLUF = "Tue Dec 29: Toyota service 10:00 AM–12:00 PM ET";

function useViewport(): number {
  const [width, setWidth] = useState<number>(1200);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return width;
}

type StoreBucket = "Grocery" | "General Store" | "Specialty";

interface GroceryItem {
  id: string;
  label: string;
  bucket: StoreBucket;
  done: boolean;
}

const STORE_BUCKETS: Array<{ id: StoreBucket; short: string; hint: string }> = [
  { id: "Grocery", short: "Grocery", hint: "Market, produce, pantry" },
  { id: "General Store", short: "General", hint: "CVS, Walgreens, Target" },
  { id: "Specialty", short: "Specialty", hint: "Garden, hardware, etc." },
];

const INITIAL_GROCERY_ITEMS: GroceryItem[] = [];

function copyToClipboard(text: string): Promise<boolean> {
  const fallback = () => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallback());
  }
  return Promise.resolve(fallback());
}

type ActionKind = "link" | "tel" | "copy" | "maps";

interface CardAction {
  kind: ActionKind;
  label: string;
  href?: string;
  copy?: string;
}

interface FactChip {
  label: string;
  value: string;
}

interface PlaceSpot {
  name: string;
  address?: string;
  hours?: string;
  phone?: string;
  tel?: string;
  website?: string;
  maps: string;
  photo?: string;
  photoAlt?: string;
  photoRatio?: string;
}

function bareId(id: string): string {
  return id.startsWith("preview:") ? id.slice("preview:".length) : id;
}
function actionsFor(id: string): CardAction[] {
  return TASK_ACTIONS[id] ?? TASK_ACTIONS[bareId(id)] ?? [];
}
function factsFor(id: string): FactChip[] {
  return TASK_FACTS[id] ?? TASK_FACTS[bareId(id)] ?? [];
}
function stepsFor(id: string): PlaybookStep[] {
  return TASK_STEPS[id] ?? TASK_STEPS[bareId(id)] ?? [];
}
function helpFor(id: string): string | undefined {
  return TASK_HELP[id] ?? TASK_HELP[bareId(id)];
}

const TASK_ACTIONS: Record<string, CardAction[]> = {
  "item-001": [
    { kind: "copy", label: "Copy agenda", copy: "Keystone / Shah FaceTime agenda: 1) Datatech workflow: #60 order entry vs #57-59 RFQ/quote assembly. 2) Align on baseline metric. 3) Hold commercial pricing until settled with Jose." },
  ],
  "item-013": [
    { kind: "maps", label: "Nearest Publix", href: "https://www.google.com/maps/search/?api=1&query=Publix+near+680+NE+64th+St+Miami+FL" },
    { kind: "copy", label: "Copy Publix list", copy: "Publix: Milk, Eggs, Eggnog, Butter, Red sazón" },
  ],
  "item-003": [
    { kind: "link", label: "Open Nav", href: "https://www.nav.com" },
    { kind: "link", label: "Free D&B DUNS", href: "https://www.dnb.com/en-us/smb/duns/get-a-duns.html" },
    { kind: "copy", label: "Copy DUNS checklist", copy: "DUNS request: legal LLC name, FL address, founding year 2026, phone. Skip the $229 rush. Free request takes up to 30 business days." },
  ],
  "item-012": [
    { kind: "link", label: "Chase Business Complete", href: "https://www.chase.com/business/banking/checking/business-complete-banking" },
    { kind: "link", label: "Wells Fargo Initiate", href: "https://www.wellsfargo.com/biz/checking/initiate/" },
    { kind: "link", label: "Relay", href: "https://relayfi.com" },
    { kind: "link", label: "Mercury", href: "https://mercury.com" },
    { kind: "link", label: "U.S. Bank Essentials", href: "https://www.usbank.com/business-banking/banking-products/business-bank-accounts/business-checking-account/business-essentials.html" },
    { kind: "copy", label: "Copy docs list", copy: "Bank docs: FL LLC Articles, EIN letter (CP 575), Operating Agreement, ID." },
  ],
  "item-002": [
    { kind: "copy", label: "Copy VIN 2T3BFREV7HW638849", copy: "2T3BFREV7HW638849" },
    { kind: "copy", label: "Copy plate 6LFA485", copy: "6LFA485" },
    { kind: "maps", label: "Directions · 680 NE 64th St", href: "https://www.google.com/maps/search/?api=1&query=680+NE+64th+St+Miami+FL" },
    { kind: "copy", label: "Copy car details", copy: "2017 Toyota RAV4 · VIN 2T3BFREV7HW638849 · MS plate 6LFA485 · Progressive $139.16 due Dec 30 · Miami 680 NE 64th St" },
  ],
  "item-011": [
    { kind: "link", label: "Tesla Demo Drive", href: "https://www.tesla.com/drive" },
    { kind: "tel", label: "Call Design District (305) 459-8658", href: "tel:+13054598658" },
    { kind: "maps", label: "Directions · 4039 NE 1st Ave", href: "https://www.google.com/maps/search/?api=1&query=Tesla+4039+NE+1st+Ave+Miami+FL+33137" },
    { kind: "copy", label: "Copy address", copy: "Tesla Miami Design District, 4039 NE 1st Ave, Miami, FL 33137" },
    { kind: "tel", label: "Coral Gables (786) 804-6926", href: "tel:+17868046926" },
    { kind: "tel", label: "Aventura (305) 914-3072", href: "tel:+13059143072" },
  ],
  "item-004": [
    { kind: "link", label: "File on Sunbiz · $125", href: "https://dos.fl.gov/sunbiz/start-business/efile/fl-llc/" },
    { kind: "copy", label: "Copy checklist", copy: "Sunbiz LLC checklist: 1) Check name availability. 2) Principal + mailing address. 3) FL registered agent name/address. 4) Manager/member names. Fee $125." },
  ],
  "item-005": [
    { kind: "link", label: "IRS EIN Online · $0", href: "https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number" },
    { kind: "copy", label: "Copy EIN checklist", copy: "EIN: approved legal LLC name, responsible party SSN/ITIN, FL business address. Online Mon-Fri 7 AM-10 PM ET. Free." },
  ],
  "item-006": [
    { kind: "copy", label: "Copy bill note template", copy: "Personal payments: bill / amount / due date / paid?" },
  ],
  "item-007": [
    { kind: "link", label: "USPS PO Boxes", href: "https://www.usps.com/manage/po-boxes.htm" },
  ],
  "item-008": [
    { kind: "link", label: "Sunbiz", href: "https://dos.fl.gov/sunbiz/start-business/efile/fl-llc/" },
    { kind: "link", label: "IRS EIN", href: "https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number" },
    { kind: "copy", label: "Copy setup steps", copy: "Set up the business: 1) FL LLC filed. 2) EIN issued. 3) Open business checking. 4) Payment + bookkeeping stack. Confirm which of the 6 business buckets." },
  ],
  "item-009": [
    { kind: "maps", label: "Find Miami cleaners", href: "https://www.google.com/maps/search/?api=1&query=house+cleaning+Miami+FL" },
    { kind: "copy", label: "Copy reset checklist", copy: "Priority room reset: kitchen, dishes, laundry, floors, trash, surfaces." },
  ],
  "item-010": [
    { kind: "maps", label: "Find salons nearby", href: "https://www.google.com/maps/search/?api=1&query=hair+salon+Miami+FL" },
    { kind: "copy", label: "Copy booking text", copy: "Hi! I'd like to book a hair appointment. Do you have availability on ___ around ___?" },
  ],
  "item-015": [
    { kind: "copy", label: "Copy meeting note", copy: "Meeting with Jose: 2027 roadmap · Due Tue Dec 29 · P1 · Time and place not on calendar. No 2027 roadmap email from Jose found in Gmail." },
  ],
  "item-016": [
    { kind: "link", label: "Shortlist page", href: "https://cursor.com/canvas/store-f62474a9-de0e-4c2f-b6aa-643ff4d780df/3a22008f-584a-410a-ba37-104dad1ff9b6" },
    { kind: "tel", label: "#1 Hollywood · 772-607-8806", href: "tel:+17726078806" },
    { kind: "tel", label: "#2 Lauderhill · 954-228-8311", href: "tel:+19542288311" },
    { kind: "tel", label: "#3 Deerfield · (833) 774-7377", href: "tel:+18337747377" },
    { kind: "tel", label: "#3 Deerfield · (754) 334-0175", href: "tel:+17543340175" },
    { kind: "tel", label: "Cutler Bay backup · 305-244-8028", href: "tel:+13052448028" },
    { kind: "link", label: "#1 Listing · 2431 N 59th Ter", href: "https://www.rent.com/r/2431-n-59th-terrace-hollywood-fl-41882396" },
    { kind: "link", label: "#2 Listing · 1287 NW 31st Way", href: "https://www.coldwellbankerhomes.com/fl/lauderhill/1287-nw-31st-way/pid_75179900/" },
    { kind: "link", label: "#3 Listing · 1212 SW 46th Ter", href: "https://rentprogress.com/property-details/1212-sw-46th-ter/deerfield-beach/fl/33442/71630" },
    { kind: "link", label: "Cutler Bay · 10454 SW 210th Ter", href: "https://www.coldwellbankerhomes.com/fl/cutler-bay/10454-sw-210th-terrace/pid_75064858/" },
    { kind: "copy", label: "Copy follow-up sheet", copy: "Rental follow-up (as of Mon Dec 28, 2026). Waiting on replies. Call if no reply by Tue Dec 29 noon.\n#1 2431 N 59th Terrace, Hollywood FL 33021 · $2,199/mo · 3bd/2ba · water included · all dog sizes OK · Rent.com viewing inquiry and TurboTenant pre-screener sent Dec 28 · waiting on Chayeshka Rodriguez 772-607-8806\n#2 1287 NW 31st Way, Lauderhill FL 33311 · $2,500/mo · 2bd/1ba · 1,377 sq ft · electric & water included · 1 pet under 30 lb · Coldwell Banker in-person showing request sent Dec 28 for Tue Dec 29 or Wed Dec 30 afternoon · waiting on Iconic Realty / Toniqua Ballinger Bien-Aime 954-228-8311\n#3 1212 SW 46th Terrace, Deerfield Beach FL 33442 · $2,719.98/mo required total · 3bd/2ba · 1,406 sq ft · gated · 1-car garage · fenced yard · Coming Soon, lease after Jan 11, 2027 · Find Out More inquiry sent Dec 28 · Progress Residential (833) 774-7377 / (754) 334-0175\nOff-market: 1270 SW 7th Ave, Deerfield Beach is unavailable.\nBackup: 10454 SW 210th Terrace, Cutler Bay FL 33189 · $2,800/mo · Daylin Gomez Fernandez 305-244-8028\nScam warning: 22776 SW 92nd Pl, Cutler Bay." },
  ],
  "item-017": [
    { kind: "link", label: "Sam's Club · Michelin Defender2", href: "https://www.samsclub.com/ip/13583774595" },
    { kind: "link", label: "BJ's · Cooper Endeavor Plus", href: "https://tires.bjs.com/tires/view/285431/cooper-endeavor-plus-225-65r17/" },
    { kind: "link", label: "Discount Tire", href: "https://www.discounttire.com/fitmentresult/tires/size/225-65-17" },
    { kind: "link", label: "Walmart · Douglas Touring A/S", href: "https://www.walmart.com/ip/1830729615" },
    { kind: "link", label: "Sam's Club · BFGoodrich Advantage Control", href: "https://www.samsclub.com/ip/13817614802" },
    { kind: "link", label: "Sam's Club Doral tires", href: "https://www.samsclub.com/club/6217-miami-fl/tires" },
    { kind: "tel", label: "Call Sam's Club Doral (305-463-9384)", href: "tel:+13054639384" },
    { kind: "link", label: "Walmart · Goodyear", href: "https://www.walmart.com/ip/738972085" },
    { kind: "link", label: "Costco · Michelin Defender2", href: "https://tires.costco.com/Product?ItemNo=1662982&lang=en-us&whs=1332" },
    { kind: "link", label: "Tire Rack · Michelin Defender2", href: "https://www.tirerack.com/tires/tires.jsp?tireMake=Michelin&tireModel=Defender2&partnum=265HR7DEF2" },
    { kind: "copy", label: "Copy factory tire size", copy: "225/65R17 102H" },
  ],
};

const TASK_FACTS: Record<string, FactChip[]> = {
  "item-001": [
    { label: "Original call", value: "Mon Dec 28, 11:00–11:30 AM ET; no new time scheduled" },
    { label: "Workflow", value: "#60 order entry vs #57–59 RFQ/quote assembly" },
    { label: "Align", value: "Baseline metric" },
    { label: "Hold", value: "Pricing until Jose alignment" },
  ],
  "item-003": [
    { label: "LLC", value: "Formed Jan 21, 2026" },
    { label: "Skip", value: "$229 rush" },
    { label: "Timing", value: "Up to 30 biz days" },
  ],
  "item-012": [
    { label: "Bonus", value: "U.S. Bank $400 thru Jan 13, 2027" },
    { label: "Bring", value: "FL LLC Articles · EIN CP 575 · Operating Agreement · ID" },
  ],
  "item-013": [
    { label: "Store", value: "Publix" },
    { label: "List", value: "Milk · Eggs · Eggnog · Butter · Red sazón" },
  ],
  "item-002": [
    { label: "Car", value: "2017 Toyota RAV4" },
    { label: "VIN", value: "2T3BFREV7HW638849" },
    { label: "Plate", value: "MS 6LFA485" },
    { label: "Insurance", value: "Progressive $139.16 · Dec 30" },
    { label: "Near", value: "Miami 680 NE 64th St" },
  ],
  "item-011": [
    { label: "Where", value: "4039 NE 1st Ave, Miami, FL 33137" },
    { label: "Hours", value: "Mon–Sat 11 AM–8 PM · Sun 12–6 PM" },
    { label: "Backup", value: "Coral Gables 3851 Bird Rd · Aventura 19565 Biscayne Blvd" },
  ],
  "item-004": [
    { label: "Fee", value: "$125" },
    { label: "Have ready", value: "Name · addresses · registered agent · managers/members" },
  ],
  "item-005": [
    { label: "Cost", value: "$0 Free" },
    { label: "Hours", value: "Mon–Fri 7 AM–10 PM ET" },
  ],
  "item-006": [
    { label: "Tip", value: "Jot each bill, amount, and due date in the note" },
  ],
  "item-007": [
    { label: "Confirm", value: "Wording from the voice call first" },
  ],
  "item-008": [
    { label: "After", value: "FL LLC + EIN" },
  ],
  "item-009": [
    { label: "Decide", value: "Cleaner or quick room reset" },
  ],
  "item-010": [
    { label: "Need", value: "Day/time window + salon" },
  ],
  "item-015": [
    { label: "Calendar", value: "No time set for Tue Dec 29; confirm with Jose" },
    { label: "Gmail", value: "No 2027 roadmap email from Jose found" },
    { label: "Carried over", value: "From Mon Dec 28; the Shah FaceTime that day was 11:00–11:30 AM ET" },
  ],
  "item-016": [
    { label: "Status", value: "Waiting · inquiries sent Dec 28 · call if no reply by Tue Dec 29 noon" },
    { label: "#1", value: "2431 N 59th Ter, Hollywood · $2,199/mo · viewing inquiry + pre-screener sent · waiting on Chayeshka Rodriguez" },
    { label: "#2", value: "1287 NW 31st Way, Lauderhill · $2,500/mo · in-person showing request sent · waiting on Iconic Realty" },
    { label: "#3", value: "1212 SW 46th Ter, Deerfield Beach · $2,719.98/mo · Coming Soon · Find Out More inquiry sent" },
    { label: "Off-market", value: "1270 SW 7th Ave, Deerfield Beach · unavailable · replaced by 1212" },
    { label: "Backup", value: "10454 SW 210th Ter, Cutler Bay · $2,800/mo · 305-244-8028" },
  ],
  "item-017": [
    { label: "Car", value: "2017 Toyota RAV4 LE AWD · 17-inch wheels" },
    { label: "Factory size", value: "225/65R17 102H · verify driver's door sticker or sidewall before buying" },
    { label: "Budget", value: "Walmart Douglas Touring A/S · $86.48 each · $417.92 for 4 with installation" },
    { label: "Value", value: "BJ's Cooper Endeavor Plus · $543.37 installed · 35% off + free installation through Dec 31; confirm locally" },
    { label: "Sam's Club", value: "BFGoodrich Advantage Control $727.96 installed ($647.96 with Plus free installation)" },
    { label: "Sam's Club premium", value: "Michelin Defender2 $823.96 installed after $80 four-tire savings ($743.96 with Plus free installation)" },
    { label: "Costco", value: "BFGoodrich Advantage Control $587.96 and Michelin Defender2 $743.96, installed; temporarily out of stock online at clubs checked" },
    { label: "Discount Tire", value: "Michelin Defender 2 $195 each; promises to beat competitors' installed prices" },
    { label: "Installation", value: "Sam's Club $20/tire, Plus free on 4; Walmart starts at $18/tire" },
    { label: "Pricing", value: "Checked Tue Dec 29 · 4-tire totals exclude sales tax and separate disposal/state fees" },
    { label: "Deal ends", value: "BJ's year-end tire deals · Thu Dec 31, 2026" },
    { label: "Related", value: "Toyota service: RAV4 oil change & tires" },
    { label: "Purchase", value: "No purchase or appointment made" },
  ],
};

const WELL_SPOTS: Record<string, PlaceSpot[]> = {
  "well-001": [
    {
      name: "Fairchild Tropical Botanic Garden",
      address: "10901 Old Cutler Rd, Miami, FL 33156",
      hours: "Daily 10 AM–5 PM",
      phone: "305-667-1651",
      tel: "tel:+13056671651",
      website: "https://fairchildgarden.org/visit/",
      maps: "https://www.google.com/maps/search/?api=1&query=Fairchild+Tropical+Botanic+Garden+10901+Old+Cutler+Rd+Miami+FL",
      photo: "asset:fairchild.jpg",
      photoAlt: "Palms, ferns, and tropical plants along a path at Fairchild Tropical Botanic Garden",
      photoRatio: "1280/960",
    },
    {
      name: "Miami Beach Botanical Garden",
      address: "2000 Convention Center Dr, Miami Beach, FL 33139",
      hours: "Tue–Sun 9 AM–5 PM · Free",
      phone: "305-673-7256",
      tel: "tel:+13056737256",
      website: "https://www.mbgarden.org/visit",
      maps: "https://www.google.com/maps/search/?api=1&query=Miami+Beach+Botanical+Garden+2000+Convention+Center+Dr",
      photo: "asset:mbbg.jpg",
      photoAlt: "Palms, lawn, and a paved path at Miami Beach Botanical Garden",
      photoRatio: "1280/960",
    },
  ],
  "well-002": [
    {
      name: "Zoo Miami",
      address: "12400 SW 152 St, Miami, FL 33177",
      hours: "Daily 10 AM–5 PM · last ticket 4 PM",
      phone: "305-251-0400",
      tel: "tel:+13052510400",
      website: "https://www.zoomiami.org/tickets",
      maps: "https://www.google.com/maps/search/?api=1&query=Zoo+Miami+12400+SW+152+St+Miami+FL",
      photo: "asset:zoomiami.jpg",
      photoAlt: "Entrance arch to the Amazon and Beyond exhibit at Zoo Miami",
      photoRatio: "1280/960",
    },
  ],
  "well-008": [
    {
      name: "Oleta River State Park",
      address: "3400 NE 163rd St, North Miami Beach, FL 33160",
      hours: "8 AM to sunset",
      phone: "786-756-2327",
      tel: "tel:+17867562327",
      website: "https://www.floridastateparks.org/parks-and-trails/oleta-river-state-park",
      maps: "https://www.google.com/maps/search/?api=1&query=Oleta+River+State+Park+3400+NE+163rd+St",
      photo: "asset:oleta.jpg",
      photoAlt: "Sandy beach and calm water at Oleta River State Park",
      photoRatio: "1280/960",
    },
    {
      name: "Bill Baggs Cape Florida State Park",
      address: "1200 S Crandon Blvd, Key Biscayne, FL 33149",
      hours: "8 AM to sunset",
      phone: "786-582-2673",
      tel: "tel:+17865822673",
      website: "https://www.floridastateparks.org/parks-and-trails/bill-baggs-cape-florida-state-park",
      maps: "https://www.google.com/maps/search/?api=1&query=Bill+Baggs+Cape+Florida+State+Park+1200+S+Crandon+Blvd",
      photo: "asset:billbaggs.jpg",
      photoAlt: "Palm trees and a fishing pier at Bill Baggs Cape Florida State Park",
      photoRatio: "1280/853",
    },
  ],
  "well-010": [
    {
      name: "Morikami Museum & Japanese Gardens",
      address: "4000 Morikami Park Rd, Delray Beach, FL 33446",
      hours: "Tue–Sun 10 AM–5 PM · closed Mondays",
      phone: "561-495-0233",
      tel: "tel:+15614950233",
      website: "https://morikami.org/visit/",
      maps: "https://www.google.com/maps/search/?api=1&query=Morikami+Museum+and+Japanese+Gardens+4000+Morikami+Park+Rd",
      photo: "asset:morikami.jpg",
      photoAlt: "Japanese-style house across a lake at Morikami Museum and Japanese Gardens",
      photoRatio: "1280/960",
    },
  ],
  "well-016": [
    {
      name: "Butterfly World",
      address: "3600 W Sample Rd, Coconut Creek, FL 33073",
      hours: "Mon–Sat 9 AM–5 PM · Sun 11 AM–5 PM",
      phone: "954-977-4434",
      tel: "tel:+19549774434",
      website: "https://www.butterflyworld.com/",
      maps: "https://www.google.com/maps/search/?api=1&query=Butterfly+World+3600+W+Sample+Rd+Coconut+Creek+FL",
      photo: "asset:butterflyworld.jpg",
      photoAlt: "Blue morpho butterflies resting on ferns at Butterfly World",
      photoRatio: "3264/2448",
    },
  ],
  "well-019": [
    {
      name: "Rickenbacker Causeway",
      address: "Rickenbacker Causeway, Miami to Key Biscayne",
      maps: "https://www.google.com/maps/search/?api=1&query=Rickenbacker+Causeway+Miami+FL",
      photo: "asset:rickenbacker.jpg",
      photoAlt: "Aerial view of the Rickenbacker Causeway crossing Biscayne Bay toward Key Biscayne",
      photoRatio: "1280/943",
    },
  ],
};

const WELL_SEARCH: Record<string, string> = {
  "well-003": "https://www.google.com/maps/search/?api=1&query=hackathon+Miami+FL",
  "well-004": "https://www.google.com/maps/search/?api=1&query=rooftop+bar+Miami+FL",
  "well-005": "https://www.google.com/maps/search/?api=1&query=fishing+pier+Miami+FL",
  "well-006": "https://www.google.com/maps/search/?api=1&query=open+houses+Miami+FL",
  "well-009": "https://www.google.com/maps/search/?api=1&query=crystal+shop+Miami+FL",
  "well-011": "https://www.google.com/maps/search/?api=1&query=unique+airbnb+Miami+FL",
  "well-012": "https://www.google.com/maps/search/?api=1&query=Nassau+Bahamas",
  "well-013": "https://www.google.com/maps/search/?api=1&query=Ichetucknee+Springs+State+Park",
  "well-014": "https://www.google.com/maps/search/?api=1&query=Islamorada+Florida+Keys",
  "well-015": "https://www.google.com/maps/search/?api=1&query=marina+Miami+FL",
};

interface DestMeta {
  travel: string;
  season: string;
  maps: string;
  lat: number;
  lng: number;
  pin: string;
}

const DEST_META: Record<string, DestMeta> = {
  "dest-001": { travel: "Flight ~8.5–9 hrs nonstop from MIA", season: "Best Apr–Jun or Sep–Oct", maps: "https://www.google.com/maps/search/?api=1&query=Paris+France", lat: 48.8566, lng: 2.3522, pin: "Paris" },
  "dest-002": { travel: "Flight ~3 hrs nonstop from MIA/FLL", season: "Dry season Dec–Apr", maps: "https://www.google.com/maps/search/?api=1&query=San+Jose+Costa+Rica", lat: 9.9281, lng: -84.0907, pin: "Costa Rica" },
  "dest-003": { travel: "Flight ~2.5 hrs nonstop from MIA/FLL", season: "No passport needed", maps: "https://www.google.com/maps/search/?api=1&query=San+Juan+Puerto+Rico", lat: 18.4655, lng: -66.1057, pin: "Puerto Rico · San Juan" },
  "dest-004": { travel: "Flight ~2.5 hrs nonstop from MIA/FLL", season: "Blue Ridge, Shenandoah, Charlottesville", maps: "https://www.google.com/maps/search/?api=1&query=Shenandoah+National+Park+Virginia", lat: 38.0293, lng: -78.4767, pin: "Virginia · Shenandoah" },
  "dest-005": { travel: "Local · no flight", season: "Miami Beach or Key Biscayne", maps: "https://www.google.com/maps/search/?api=1&query=Miami+Beach+FL", lat: 25.7907, lng: -80.13, pin: "Staycation · Miami Beach" },
  "dest-006": { travel: "Flight ~55 min from MIA/FLL", season: "Nassau, Bimini, or Exuma", maps: "https://www.google.com/maps/search/?api=1&query=Nassau+Bahamas", lat: 25.0343, lng: -77.3963, pin: "Bahamas · Nassau" },
  "dest-007": { travel: "Drive ~1.5–3.5 hrs south", season: "Key Largo to Key West", maps: "https://www.google.com/maps/search/?api=1&query=Islamorada+Florida+Keys", lat: 24.9243, lng: -80.6278, pin: "Florida Keys · Islamorada" },
  "dest-008": { travel: "Drive to North FL springs", season: "Springs stay about 72°F", maps: "https://www.google.com/maps/search/?api=1&query=Ichetucknee+Springs+State+Park", lat: 29.9841, lng: -82.7618, pin: "Florida Springs · Ichetucknee" },
  "dest-009": { travel: "South Florida stay", season: "Weekend getaway", maps: "https://www.google.com/maps/search/?api=1&query=unique+stays+Miami+FL", lat: 25.7617, lng: -80.1918, pin: "Unique Airbnbs · South FL" },
};

const WELL_PINS = [
  { id: "fairchild", lat: 25.6785055, lng: -80.2743359, label: "Fairchild Tropical Botanic Garden", detail: "Daily 10 AM–5 PM", category: "Gardens" },
  { id: "mbbg", lat: 25.7956657, lng: -80.1355213, label: "Miami Beach Botanical Garden", detail: "Tue–Sun 9 AM–5 PM · Free", category: "Gardens" },
  { id: "zoo", lat: 25.6133741, lng: -80.3999195, label: "Zoo Miami", detail: "Daily 10 AM–5 PM", category: "Wildlife" },
  { id: "morikami", lat: 26.427788, lng: -80.1558002, label: "Morikami Museum & Japanese Gardens", detail: "Tue–Sun 10 AM–5 PM", category: "Gardens" },
  { id: "oleta", lat: 25.917654, lng: -80.1374326, label: "Oleta River State Park", detail: "8 AM to sunset", category: "Parks & water" },
  { id: "billbaggs", lat: 25.6742535, lng: -80.1579624, label: "Bill Baggs Cape Florida State Park", detail: "8 AM to sunset", category: "Parks & water" },
  { id: "butterfly", lat: 26.2686518, lng: -80.1715896, label: "Butterfly World", detail: "Mon–Sat 9–5 · Sun 11–5", category: "Wildlife" },
  { id: "rickenbacker", lat: 25.7463985, lng: -80.1844218, label: "Rickenbacker Causeway", detail: "Drive to Key Biscayne", category: "Parks & water" },
];

const FARINA_CANDIDATES: PlaceSpot[] = [
  {
    name: "Farina E Cuore (candidate)",
    address: "7702 N Kendall Dr, Miami, FL 33156",
    phone: "(786) 657-5260",
    tel: "tel:+17866575260",
    hours: "Listed under Breakfast · hours not confirmed",
    maps: "https://www.google.com/maps/search/?api=1&query=Farina+E+Cuore+7702+N+Kendall+Dr+Miami+FL",
  },
  {
    name: "Farina, Doral (candidate)",
    address: "7901 NW 36th St, Ste 108, Doral, FL 33166",
    hours: "Italian restaurant · breakfast not confirmed",
    maps: "https://www.google.com/maps/search/?api=1&query=Farina+7901+NW+36th+St+Doral+FL",
  },
];


const STATUS_CYCLE: TaskStatus[] = ["Open", "In Progress", "Waiting", "Done"];
const PRIORITY_CYCLE: Priority[] = ["P1", "P2", "P3"];
const PRIORITY_RANK: Record<Priority, number> = { P1: 0, P2: 1, P3: 2 };

function priorityMeta(p: Priority) {
  if (p === "P1") return { short: "P1 · High", label: "P1 High" };
  if (p === "P2") return { short: "P2 · Med", label: "P2 Med" };
  return { short: "P3 · Low", label: "P3 Low" };
}

function statusTone(status: TaskStatus): "neutral" | "accent" | "warning" | "success" {
  if (status === "Done") return "success";
  if (status === "In Progress") return "accent";
  if (status === "Waiting") return "warning";
  return "neutral";
}

const SHARED_BUSINESS_LIST = [
  "Stop Scrolling",
  "BelaCruz",
  "Resonance 88",
  "The Astrologers Ephemeris",
  "Id8Labs",
  "Wealth Codes",
];

const SHARED_BUSINESSES = new Set(SHARED_BUSINESS_LIST);

let TASKS: TaskItem[] = [
  {
    id: "item-001",
    title: "Keystone: Shah FaceTime follow-up",
    owner: "Eddie",
    horizon: "Day",
    priority: "P1",
    dueLabel: "Due Tue Dec 29",
    category: "Id8Labs",
    status: "Open",
    readiness: "ready",
    topFocus: true,
    nextMove: "Confirm whether the Mon Dec 28 FaceTime happened; if not, reschedule with Jose.",
    prep: "Lock Datatech workflow choice (#60 order entry vs #57–59 RFQ/quote assembly), align on baseline metric, and hold commercial pricing until settled with Jose.",
  },
  {
    id: "item-015",
    title: "Meeting with Jose: 2027 roadmap",
    owner: "Eddie",
    horizon: "Day",
    priority: "P1",
    dueLabel: "Due Tue Dec 29",
    category: "Id8Labs",
    status: "Open",
    readiness: "needs-input",
    topFocus: true,
    nextMove: "Meet Jose on Tue Dec 29 to go over the 2027 roadmap. No time or place is on your calendar, so confirm the time and how you're meeting.",
    prep: "Calendar checked for Mon Dec 28: no Jose or 2027 roadmap event was found; the only event that day was Keystone: Shah FaceTime, 11:00–11:30 AM ET. Gmail: no 2027 roadmap email with Jose, so no agenda points were found. Related board note: Shah/Keystone prep says hold commercial pricing until settled with Jose.",
  },
  {
    id: "item-013",
    title: "Publix run: milk, eggs, eggnog, butter, red sazón",
    owner: "Eddie",
    horizon: "Day",
    priority: "P2",
    dueLabel: "Due Tue Dec 29",
    category: "Errands",
    status: "Done",
    readiness: "ready",
    topFocus: true,
    nextMove: "Stop by Publix and pick up milk, eggs, eggnog, butter, and red sazón.",
    prep: "All 5 items are in your Store List under Grocery with checkboxes ready for the aisle.",
  },
  {
    id: "item-003",
    title: "DUNS number and Nav account",
    owner: "Eddie",
    horizon: "Week",
    priority: "P1",
    dueLabel: "Due Tue Dec 29",
    category: "Id8Labs",
    status: "Open",
    readiness: "ready",
    delegatedTo: "Studio Ops Desk",
    nextMove: "Check Nav for an existing DUNS; if missing, submit the free 5-min request on dnb.com (skip the $229 rush upsell).",
    prep: "Nav is already active (Nov 2026). Free D&B request takes up to 30 business days; have legal LLC name, FL address, founding year (2026), and phone handy.",
  },
  {
    id: "item-012",
    title: "Speak to banks & open business accounts",
    owner: "Eddie",
    horizon: "Week",
    priority: "P2",
    dueLabel: "Due Wed Dec 30",
    category: "Id8Labs",
    status: "Open",
    readiness: "ready",
    delegatedTo: "Studio Ops Desk",
    nextMove: "Pair 1 branch bank w/ Zelle (Chase or Wells Fargo, $15/mo waived at $2K) + 1 free online hub (Relay for 20 sub-accts, or Mercury for free wires).",
    prep: "U.S. Bank Business Essentials also has $0/mo + $400 bonus thru Jan 13, 2027 ($5K for 60 days). Bring FL LLC Articles, EIN letter (CP 575), Operating Agreement, and ID.",
  },
  {
    id: "item-002",
    title: "Toyota service: RAV4 oil change & tires",
    owner: "Both",
    horizon: "Week",
    priority: "P2",
    dueLabel: "Tue Dec 29 · 10:00 AM–12:00 PM ET",
    category: "Errands",
    status: "In Progress",
    readiness: "time-locked",
    delegatedTo: "Handyman",
    nextMove: "The RAV4 is at the shop today, Dec 29. Pick it up once the service is finished.",
    prep: "VIN on file: 2T3BFREV7HW638849 (gray 4-cyl gas). Ready to pull 3 Miami (680 NE 64th St) quotes and log with Handyman.",
  },
  {
    id: "item-011",
    title: "Test drive a Cybertruck",
    owner: "Eddie",
    horizon: "Week",
    priority: "P3",
    dueLabel: "Due Sat Jan 2",
    category: "Personal/Us",
    status: "Open",
    readiness: "ready",
    nextMove: "Book a 30-min demo drive at Tesla Miami Design District (4039 NE 1st Ave, Mon–Sat 11 AM–8 PM, 305-459-8658).",
    prep: "Backups: Coral Gables (3851 Bird Rd, 786-804-6926) and Aventura Mall (19565 Biscayne Blvd, 305-914-3072). Bring driver's license (21+), arrive 10 min early.",
  },
  {
    id: "item-004",
    title: "Florida LLC",
    owner: "Estefany",
    horizon: "Day",
    priority: "P1",
    dueLabel: "Due Tue Dec 29",
    category: "Work/Projects",
    status: "Open",
    readiness: "ready",
    topFocus: true,
    nextMove: "Pick LLC name + FL registered agent, confirm business bucket, and file on Sunbiz ($125).",
    prep: "Sunbiz checklist: name search, principal/mailing address, FL registered agent, and manager/member names.",
  },
  {
    id: "item-005",
    title: "Get a new EIN",
    owner: "Estefany",
    horizon: "Day",
    priority: "P1",
    dueLabel: "Due Tue Dec 29",
    category: "Work/Projects",
    status: "Open",
    readiness: "ready",
    topFocus: true,
    nextMove: "Apply free online at irs.gov right after FL LLC approval (Mon–Fri 7 AM–10 PM ET, ~10 min, instant PDF).",
    prep: "Needs approved legal LLC name, responsible party SSN/ITIN, and FL business address. Never pay a third-party EIN fee.",
  },
  {
    id: "item-006",
    title: "Personal payments",
    owner: "Estefany",
    horizon: "Day",
    priority: "P1",
    dueLabel: "Due Tue Dec 29",
    category: "Money/Bills",
    status: "Open",
    readiness: "ready",
    topFocus: true,
    nextMove: "Review and clear tomorrow morning's personal bills and payments.",
    prep: "Drop specific bills in chat anytime to track due dates.",
  },
  {
    id: "item-007",
    title: "Free text / PO box",
    owner: "Estefany",
    horizon: "Day",
    priority: "P2",
    dueLabel: "Due Tue Dec 29",
    category: "Errands",
    status: "Open",
    readiness: "needs-input",
    topFocus: true,
    nextMove: "Confirm exact wording from voice call ('free text, peel box' → PO box?), then check nearest USPS sizes and rates.",
    prep: "Ready to pull nearest USPS locations, available box sizes, and 6/12-month pricing once confirmed.",
  },
  {
    id: "item-008",
    title: "Set up the business",
    owner: "Estefany",
    horizon: "Week",
    priority: "P2",
    dueLabel: "Target Thu Dec 31",
    category: "Work/Projects",
    status: "Open",
    topFocus: false,
    readiness: "ready",
    nextMove: "Once FL LLC + EIN are approved, open business checking and set up payment/bookkeeping stack.",
    prep: "Follows directly after Florida LLC + EIN; confirm which of the 6 business buckets it belongs to.",
  },
  {
    id: "item-009",
    title: "Housekeeping",
    owner: "Estefany",
    horizon: "Week",
    priority: "P3",
    dueLabel: "Target Thu Dec 31",
    category: "Home",
    status: "Open",
    topFocus: false,
    readiness: "needs-input",
    nextMove: "Decide whether to schedule a cleaner or run a priority room reset by Thu Dec 31.",
    prep: "Can pull local Miami cleaner options or draft a quick room-by-room reset checklist on request.",
  },
  {
    id: "item-010",
    title: "Hair appointment",
    owner: "Estefany",
    horizon: "Week",
    priority: "P3",
    dueLabel: "Target Thu Dec 31",
    category: "Personal/Us",
    status: "Open",
    topFocus: false,
    readiness: "needs-input",
    nextMove: "Pick target day/time window and stylist or salon to book.",
    prep: "Share the salon name or preferred window to check hours or draft the booking text.",
  },
  {
    id: "item-016",
    title: "House hunting: follow up on 3 rental viewings",
    owner: "Both",
    horizon: "Week",
    priority: "P2",
    dueLabel: "Target Sun Jan 3 · no deadline set",
    category: "Home",
    status: "Waiting",
    readiness: "ready",
    delegatedTo: "E2 Relator",
    nextMove: "Wait for callbacks/emails on 2431 Hollywood, 1287 Lauderhill, and 1212 Deerfield Beach; call if no reply by Tue Dec 29 noon.",
    prep: "As of Mon Dec 28, 2026. #1 2431 N 59th Terrace, Hollywood, FL 33021, $2,199/mo, 3bd/2ba, water included, all dog sizes OK. Rent.com viewing inquiry sent and TurboTenant pre-screener submitted Dec 28 (full-time, $125k/yr, credit 600–649, flexible Jan/Feb 2027, 2 people, Maddie under 30 lb, no smoking, in-person showing). Waiting on Chayeshka Rodriguez, 772-607-8806. #2 1287 NW 31st Way, Lauderhill, FL 33311, $2,500/mo, 2bd/1ba, 1,377 sq ft, electric and water included, strict 1 pet under 30 lb. Coldwell Banker in-person showing request sent Dec 28 for Tue Dec 29 or Wed Dec 30 afternoon. Waiting on Iconic Realty / Toniqua Ballinger Bien-Aime, 954-228-8311. #3 1212 SW 46th Terrace, Deerfield Beach, FL 33442 replaces off-market 1270 SW 7th Ave. Progress Residential, 3bd/2ba, 1,406 sq ft, gated community, 1-car garage, fenced yard, pet-friendly. $2,719.98/mo required total ($2,690 base + $19.99 Smart Home + $9.99 utility service; pet fees and usage utilities separate). Coming Soon, lease start after Jan 11, 2027; currently occupied, no tour scheduler yet. Free Find Out More inquiry submitted Dec 28 asking for earliest viewing date, Feb 1 move-in, pet fees, and HOA application requirements and fees. Progress confirmed the request was received. Phone (833) 774-7377 / (754) 334-0175. 1270 SW 7th Ave, Deerfield Beach is off-market/unavailable. Backup: 10454 SW 210th Terrace, Cutler Bay, $2,800/mo, 305-244-8028. Scam warning: 22776 SW 92nd Pl, Cutler Bay, $1,850/mo, not on MLS, out-of-state 213 number.",
  },
  {
    id: "item-017",
    title: "RAV4: Shop & buy 4 new tires",
    owner: "Both",
    horizon: "Week",
    priority: "P1",
    dueLabel: "Target Thu Dec 31 · BJ's tire deals end Dec 31",
    category: "Errands",
    status: "Open",
    topFocus: false,
    readiness: "needs-input",
    nextMove: "Check the tire size on the driver's door-jamb sticker and current sidewalls; if it matches 225/65R17, ask Sam's Club Doral (305-463-9384) for an out-the-door quote on 4 Michelin Defender2 and compare with BJ's Cooper Endeavor Plus before BJ's deals end Thu Dec 31.",
    prep: "Prices checked Tue Dec 29, 2026; totals below are for 4 tires plus installation, before sales tax and any separate disposal/state fees. VIN decodes to a 2017 Toyota RAV4 LE AWD on 17-inch wheels; factory size is 225/65R17 (102H). Verify the door sticker or sidewall before ordering. Budget: Walmart Douglas Touring A/S $86.48 each, $417.92 with $72 installation. Value: BJ's Cooper Endeavor Plus $543.37 installed (35% off + free installation through Dec 31; quote shown for a Connecticut club, confirm locally); Costco BFGoodrich Advantage Control $587.96 including installation, but online showed temporarily out of stock at North Miami. Sam's Club: BFGoodrich Advantage Control $161.99 each, $727.96 installed ($647.96 if Plus free installation applies); Michelin Defender2 $205.99 each, $823.96 after the $80 four-tire savings ($743.96 with Plus free installation). Costco Michelin Defender2 $743.96 including installation, but temporarily out of stock online at both Miami clubs checked. Discount Tire Michelin Defender 2 $195 each; Discount Tire promises to beat competitors' installed prices. Nothing ordered.",
  },
];

let THE_WELL: CollectionItem[] = [
  { id: "well-001", title: "Botanical garden", addedBy: "Estefany", tag: "Nature", notes: "Fairchild Tropical Botanic Garden or Miami Beach Botanical Garden" },
  { id: "well-002", title: "Zoo", addedBy: "Estefany", tag: "Nature", notes: "Zoo Miami" },
  { id: "well-003", title: "Hackathon", addedBy: "Estefany", tag: "Creative / Tech", notes: "Local Miami tech/AI hackathon or build day" },
  { id: "well-004", title: "Rooftop experience", addedBy: "Estefany", tag: "Vibe / City", notes: "Sunset rooftop lounge or dining experience" },
  { id: "well-005", title: "Fishing", addedBy: "Estefany", tag: "Outdoors / Water", notes: "Pier, bay, or charter fishing" },
  { id: "well-006", title: "House hunting", addedBy: "Estefany", tag: "Inspiration", notes: "Open houses and neighborhood scouting" },
  { id: "well-007", title: "Rainbow hunting", addedBy: "Estefany", tag: "Adventure", notes: "Post-rain golden-hour chase" },
  { id: "well-008", title: "State Park", addedBy: "Estefany", tag: "Nature", notes: "Oleta River, Bill Baggs Cape Florida, or Everglades" },
  { id: "well-009", title: "Crystal shop / Holistic", addedBy: "Estefany", tag: "Wellness", notes: "Local crystal shop or holistic wellness spot" },
  { id: "well-010", title: "Japanese Garden", addedBy: "Estefany", tag: "Nature", notes: "Ichimura Miami-Japan Garden or Morikami Museum & Japanese Gardens" },
  { id: "well-011", title: "Airbnbs", addedBy: "Estefany", tag: "Getaway", notes: "Unique design stays and weekend Airbnbs" },
  { id: "well-012", title: "Bahamas", addedBy: "Estefany", tag: "Getaway", notes: "Quick island trip from Miami" },
  { id: "well-013", title: "Springs", addedBy: "Estefany", tag: "Nature", notes: "Florida natural freshwater springs trip" },
  { id: "well-014", title: "Keys", addedBy: "Estefany", tag: "Getaway", notes: "Florida Keys road trip" },
  { id: "well-015", title: "Marina", addedBy: "Estefany", tag: "Outdoors / Water", notes: "Waterfront stroll, boats, or bayfront hangout" },
  { id: "well-016", title: "Butterflies", addedBy: "Estefany", tag: "Nature", notes: "Butterfly World (Coconut Creek) or Fairchild Wings of the Tropics" },
  { id: "well-017", title: "Rainbow Mushroom", addedBy: "Estefany", tag: "Art / Experience", notes: "Added from Estefany's Well list" },
  { id: "well-018", title: "Farina Breakfast", addedBy: "Estefany", tag: "Food", notes: "Breakfast spot (also in Restaurants)" },
  { id: "well-019", title: "Rickenbacker", addedBy: "Estefany", tag: "Outdoors / Water", notes: "Rickenbacker Causeway / Key Biscayne drive, sunset, or beach" },
];

let RESTAURANTS: CollectionItem[] = [
  { id: "rest-001", title: "Farina Breakfast", addedBy: "Estefany", tag: "Breakfast", notes: "Breakfast spot from Estefany's list — drop date-night spots, cafes, or bars in chat anytime to build this out." },
];

let DESTINATIONS: CollectionItem[] = [
  { id: "dest-001", title: "Paris", addedBy: "Eddie", tag: "International", notes: "Nonstop from MIA (~8.5–9 hrs); best spring (Apr–Jun) or early fall (Sep–Oct)." },
  { id: "dest-002", title: "Costa Rica", addedBy: "Eddie", tag: "Nature", notes: "Nonstop from MIA/FLL to SJO or LIR (~3 hrs); dry season runs Dec–Apr." },
  { id: "dest-003", title: "Puerto Rico", addedBy: "Eddie", tag: "Island", notes: "Nonstop from MIA/FLL to SJU (~2.5 hrs); no passport — Old San Juan, Rincon, or Vieques." },
  { id: "dest-004", title: "Virginia", addedBy: "Eddie", tag: "Domestic", notes: "Nonstop from MIA/FLL (~2.5 hrs); Blue Ridge Mountains, Shenandoah, or Charlottesville." },
  { id: "dest-005", title: "Staycation — Beach Resorts", addedBy: "Eddie", tag: "Staycation", notes: "Zero-flight reset: Miami Beach, Key Biscayne, Sunny Isles, Fort Lauderdale, or Palm Beach." },
  { id: "dest-006", title: "Bahamas", addedBy: "Estefany", tag: "Island", notes: "55-min flight from MIA/FLL to Nassau, Bimini, or Exuma (also in The Well)." },
  { id: "dest-007", title: "Florida Keys", addedBy: "Estefany", tag: "Road Trip", notes: "1.5–3.5 hr drive south — Key Largo, Islamorada, Marathon, or Key West (also in The Well)." },
  { id: "dest-008", title: "Florida Springs", addedBy: "Estefany", tag: "Road Trip", notes: "Central/North FL 72°F freshwater springs — Weeki Wachee, Ichetucknee, or Devil's Den." },
  { id: "dest-009", title: "Unique Airbnbs", addedBy: "Estefany", tag: "Staycation", notes: "Design-forward weekend stays and unique retreats nearby (also in The Well)." },
];

let CALENDAR_WEEK_EVENTS = [
  { date: "2026-12-29", start: 10, end: 12, title: "Both: Toyota service · RAV4 oil change & tires", selected: true },
  { date: "2026-12-29", start: 13, end: 13.75, title: "Deadline · DUNS & Nav check (Eddie)" },
  { date: "2026-12-30", start: 9, end: 9.5, title: "Progressive auto payment ($139.16)" },
  { date: "2026-12-30", start: 10.5, end: 11.5, title: "Deadline · Business bank accounts (Eddie)" },
  { date: "2027-01-01", start: 15, end: 15.25, title: "id8Labs · weekly money check-in" },
  { date: "2027-01-02", start: 11.5, end: 12.5, title: "Deadline · Cybertruck test drive (Eddie)" },
];

let CALENDAR_MONTH_EVENTS = [
  { date: "2026-12-29", title: "10 AM–12 PM · Toyota service: RAV4 oil change & tires (Both)" },
  { date: "2026-12-29", title: "Deadline · DUNS & Nav check (Eddie)" },
  { date: "2026-12-29", title: "Due · Keystone: Shah FaceTime follow-up (Eddie)" },
  { date: "2026-12-29", title: "Due · Meeting with Jose: 2027 roadmap (Eddie)" },
  { date: "2026-12-29", title: "Done · Publix run (Eddie)" },
  { date: "2026-12-29", title: "Due · Florida LLC & Free EIN (Estefany)" },
  { date: "2026-12-29", title: "Due · Personal payments & PO box (Estefany)" },
  { date: "2026-12-31", title: "Target · Set up the business (Estefany)" },
  { date: "2026-12-31", title: "Target · Housekeeping (Estefany)" },
  { date: "2026-12-31", title: "Target · Hair appointment (Estefany)" },
  { date: "2026-12-30", title: "Progressive auto payment ($139.16)" },
  { date: "2026-12-30", title: "Deadline · Business bank accounts (Eddie)" },
  { date: "2027-01-01", title: "3 PM · id8Labs weekly money check-in" },
  { date: "2027-01-02", title: "Deadline · Cybertruck test drive (Eddie)" },
  { date: "2027-01-08", title: "3 PM · id8Labs weekly money check-in" },
  { date: "2027-01-13", title: "Deadline · U.S. Bank $400 bonus promo ends" },
  { date: "2027-01-15", title: "3 PM · id8Labs weekly money check-in" },
  { date: "2027-01-22", title: "3 PM · id8Labs weekly money check-in" },
  { date: "2027-01-29", title: "3 PM · id8Labs weekly money check-in" },
];

let KEY_DEADLINE_ROWS = [
  {
    lead: "Tue Dec 29 · 10:00 AM–12:00 PM",
    title: "Toyota service: RAV4 oil change & tires",
    detail: "Both · The RAV4 is at the shop today, Dec 29.",
    meta: "In Progress",
  },
  {
    lead: "Tue Dec 29",
    title: "DUNS number & Nav check",
    detail: "Eddie · Free 5-min D&B request if Nav has none (skip $229 upsell).",
    meta: "Target",
  },
  {
    lead: "Due Tue Dec 29",
    title: "Keystone: Shah FaceTime follow-up",
    detail: "Eddie · Original call: Mon Dec 28, 11:00–11:30 AM ET. Confirm whether it happened; if not, reschedule with Jose.",
    meta: "Due",
  },
  {
    lead: "Due Tue Dec 29",
    title: "Meeting with Jose: 2027 roadmap",
    detail: "Eddie · No time set; confirm the time and how you're meeting.",
    meta: "Due",
  },
  {
    lead: "Tue Dec 29",
    title: "Publix run",
    detail: "Eddie · Groceries picked up Mon Dec 28; Store List cleared.",
    meta: "Done",
  },
  {
    lead: "Due Tue Dec 29",
    title: "Florida LLC ($125 Sunbiz) → Free EIN",
    detail: "Estefany · File the Florida LLC, then apply for the free EIN.",
    meta: "Due",
  },
  {
    lead: "Due Tue Dec 29",
    title: "Personal payments & free text / PO box",
    detail: "Estefany · Clear personal payments and confirm the wording before checking PO boxes.",
    meta: "Due",
  },
  {
    lead: "Wed Dec 30",
    title: "Business bank accounts + Progressive ($139.16)",
    detail: "Eddie · Pick branch w/ Zelle + free online hub; autopay runs same day.",
    meta: "Target",
  },
  {
    lead: "Target Thu Dec 31",
    title: "Set up the business, housekeeping & hair appointment",
    detail: "Estefany · Week tasks: set up the business, housekeeping, and booking a hair appointment.",
    meta: "Week",
  },
  {
    lead: "Fri Jan 1 · 3:00 PM",
    title: "id8Labs · weekly money check-in",
    detail: "Eddie · Recurring Fridays at 3:00 PM ET (Jan 1, 8, 15, 22, 29).",
    meta: "Recurring",
  },
  {
    lead: "Sat Jan 2",
    title: "Test drive a Cybertruck",
    detail: "Eddie · Tesla Miami Design District (30-min demo drive).",
    meta: "Target",
  },
  {
    lead: "Wed Jan 13",
    title: "U.S. Bank Business Essentials $400 bonus deadline",
    detail: "Eddie · Promo window closes Jan 13, 2027 ($5K for 60 days + 6 txns).",
    meta: "Deadline",
  },
];

const SPECIALIST_LANES = [
  { name: "Handyman", lane: "Home & RAV4" },
  { name: "Bill", lane: "Bills & Due Dates" },
  { name: "Studio Ops Desk", lane: "LLC, Banks & DUNS" },
  { name: "Stop Scrolling", lane: "Campaign Ops" },
  { name: "House Hunter", lane: "South FL Homes" },
];

let WEEK_DAYS = [
  {
    id: "sun",
    dow: "Sun",
    date: "27",
    isToday: false,
    dots: [] as Owner[],
    summary: "Sun Dec 27 · Prep day for Monday.",
  },
  {
    id: "mon",
    dow: "Mon",
    date: "28",
    isToday: true,
    dots: [] as Owner[],
    summary: "Today (Mon Dec 28) · Evening wrap-up: unfinished tasks carried forward to Tue Dec 29 and Thu Dec 31.",
  },
  {
    id: "tue",
    dow: "Tue",
    date: "29",
    isToday: false,
    dots: ["Both", "Eddie", "Estefany"] as Owner[],
    summary: "Tue Dec 29 · 10:00 AM–12:00 PM ET Toyota service: RAV4 oil change & tires (Both) · Due, no set time (Eddie): Keystone: Shah FaceTime follow-up, meeting with Jose (2027 roadmap) · Done (Eddie): Publix run · Due, no set time (Estefany): Florida LLC, Free EIN, personal payments, free text / PO box · Target deadline (Eddie): DUNS & Nav check.",
  },
  {
    id: "wed",
    dow: "Wed",
    date: "30",
    isToday: false,
    dots: ["Eddie", "Eddie"] as Owner[],
    summary: "Wed Dec 30 · Target deadline (Eddie): Business bank accounts · Progressive auto ($139.16).",
  },
  {
    id: "thu",
    dow: "Thu",
    date: "31",
    isToday: false,
    dots: ["Estefany"] as Owner[],
    summary: "Thu Dec 31 · Target (Estefany): Set up the business, housekeeping, hair appointment.",
  },
  {
    id: "fri",
    dow: "Fri",
    date: "1",
    isToday: false,
    dots: ["Eddie"] as Owner[],
    summary: "Fri Jan 1 · 3:00 PM ET id8Labs weekly money check-in · New Year's Day.",
  },
  {
    id: "sat",
    dow: "Sat",
    date: "2",
    isToday: false,
    dots: ["Eddie"] as Owner[],
    summary: "Sat Jan 2 · Target deadline (Eddie): Cybertruck demo drive (Tesla Design District).",
  },
];

function ownerColor(owner: Owner, theme: ReturnType<typeof useGrokTheme>) {
  if (owner === "Estefany") return theme.dataviz.categorical[1];
  if (owner === "Eddie") return theme.dataviz.categorical[0];
  return theme.dataviz.categorical[2];
}

function ownerSurface(owner: Owner, theme: ReturnType<typeof useGrokTheme>) {
  const dark = theme.kind === "dark";
  if (owner === "Estefany") {
    return {
      columnBg: dark ? "rgba(34, 160, 107, 0.065)" : "rgba(34, 160, 107, 0.045)",
      columnBorder: dark ? "rgba(34, 160, 107, 0.20)" : "rgba(34, 160, 107, 0.16)",
      cardBg: dark ? "rgba(34, 160, 107, 0.10)" : "rgba(34, 160, 107, 0.065)",
      cardBorder: dark ? "rgba(34, 160, 107, 0.28)" : "rgba(34, 160, 107, 0.22)",
      softBorder: dark ? "rgba(34, 160, 107, 0.18)" : "rgba(34, 160, 107, 0.14)",
    };
  }
  return {
    columnBg: dark ? "rgba(255, 107, 53, 0.065)" : "rgba(255, 107, 53, 0.045)",
    columnBorder: dark ? "rgba(255, 107, 53, 0.20)" : "rgba(255, 107, 53, 0.16)",
    cardBg: dark ? "rgba(255, 107, 53, 0.10)" : "rgba(255, 107, 53, 0.065)",
    cardBorder: dark ? "rgba(255, 107, 53, 0.28)" : "rgba(255, 107, 53, 0.22)",
    softBorder: dark ? "rgba(255, 107, 53, 0.18)" : "rgba(255, 107, 53, 0.14)",
  };
}

function readinessStyle(readiness: Readiness, theme: ReturnType<typeof useGrokTheme>) {
  if (readiness === "time-locked") {
    return { color: theme.dataviz.categorical[0], label: "Time-locked" };
  }
  if (readiness === "ready") {
    return { color: theme.dataviz.categorical[1], label: "Ready" };
  }
  return { color: theme.dataviz.categorical[2], label: "Input" };
}

function FocusRing({
  label,
  filled,
  total,
  sublabel,
  color,
}: {
  label: string;
  filled: number;
  total: number;
  sublabel: string;
  color: string;
}) {
  const theme = useGrokTheme();
  const size = 46;
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(1, filled / Math.max(1, total));
  const offset = circ * (1 - pct);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={theme.fill.secondary}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="53%"
          textAnchor="middle"
          dominantBaseline="middle"
          fill={theme.text.primary}
          style={{
            fontFamily: theme.font.mono,
            fontSize: 11.5,
            fontWeight: 600,
          }}
        >
          {filled}/{total}
        </text>
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
        <span style={{ fontSize: 13, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
          {label}
        </span>
        <span style={{ fontSize: 11, color: theme.text.tertiary }}>{sublabel}</span>
      </div>
    </div>
  );
}

function StackedBar({
  title,
  segments,
}: {
  title: string;
  segments: Array<{ label: string; count: number; color: string }>;
}) {
  const theme = useGrokTheme();
  const total = segments.reduce((sum, s) => sum + s.count, 0) || 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, width: "100%", minWidth: 0 }}>
      <span
        style={{
          fontSize: 10,
          fontWeight: theme.weight.semibold,
          letterSpacing: "0.07em",
          textTransform: "uppercase",
          color: theme.text.tertiary,
        }}
      >
        {title}
      </span>
      <div
        style={{
          display: "flex",
          width: "100%",
          height: 8,
          borderRadius: theme.radius.full,
          overflow: "hidden",
          background: theme.fill.secondary,
          gap: 2,
        }}
      >
        {segments
          .filter((s) => s.count > 0)
          .map((s) => (
            <div
              key={s.label}
              style={{
                width: `${(s.count / total) * 100}%`,
                height: "100%",
                background: s.color,
              }}
            />
          ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px" }}>
        {segments
          .filter((s) => s.count > 0)
          .map((s) => (
            <span
              key={s.label}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 11,
                color: theme.text.secondary,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: theme.radius.full,
                  background: s.color,
                  flexShrink: 0,
                }}
              />
              <span>{s.label}</span>
              <span style={{ fontFamily: theme.font.mono, color: theme.text.primary }}>
                {s.count}
              </span>
            </span>
          ))}
      </div>
    </div>
  );
}

function HeaderBar({
  search,
  onSearch,
  ownerFilter,
  onOwnerFilter,
  priorityFilter,
  onPriorityFilter,
  isTasksTab,
  compact,
}: {
  search: string;
  onSearch: (v: string) => void;
  ownerFilter: OwnerFilter;
  onOwnerFilter: (v: OwnerFilter) => void;
  priorityFilter: PriorityFilter;
  onPriorityFilter: (v: PriorityFilter) => void;
  isTasksTab: boolean;
  compact?: boolean;
}) {
  const theme = useGrokTheme();
  const accent = theme.dataviz.categorical[0];

  if (compact) {
    return (
      <header
        style={{
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          background: theme.bg.elevated,
          border: `1px solid ${theme.border.default}`,
          borderRadius: theme.radius.lg,
          padding: "10px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          overflowX: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
              <span style={{ width: 8, height: 8, borderRadius: theme.radius.full, background: theme.dataviz.categorical[0] }} />
              Eddie
            </span>
            <span style={{ fontSize: 12, color: theme.text.tertiary }}>&</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
              <span style={{ width: 8, height: 8, borderRadius: theme.radius.full, background: theme.dataviz.categorical[1] }} />
              Estefany
            </span>
          </div>
          <span style={{ fontFamily: theme.font.mono, fontSize: 10.5, color: theme.text.tertiary, whiteSpace: "nowrap" }}>{UPDATED_AT}</span>
        </div>
        <div style={{ width: "100%", minWidth: 0 }}>
          <Input value={search} onChange={(v: string) => onSearch(v)} placeholder="Search tasks, spots, trips..." />
        </div>
        {isTasksTab && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 6,
              width: "100%",
              minWidth: 0,
              overflowX: "auto",
              WebkitOverflowScrolling: "touch",
            }}
          >
            <Segmented<PriorityFilter>
              value={priorityFilter}
              onChange={(v: PriorityFilter) => onPriorityFilter(v)}
              options={["All", "P1", "P2", "P3"]}
            />
            <Segmented<OwnerFilter>
              value={ownerFilter}
              onChange={(v: OwnerFilter) => onOwnerFilter(v)}
              options={["All", "Eddie", "Estefany"]}
            />
          </div>
        )}
      </header>
    );
  }

  return (
    <header
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        background: theme.bg.elevated,
        border: `1px solid ${theme.border.default}`,
        borderRadius: theme.radius.lg,
        padding: "12px 16px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flexWrap: "wrap" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
          <span style={{ width: 8, height: 8, borderRadius: theme.radius.full, background: theme.dataviz.categorical[0] }} />
          Eddie
        </span>
        <span style={{ fontSize: 12, color: theme.text.tertiary }}>&</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
          <span style={{ width: 8, height: 8, borderRadius: theme.radius.full, background: theme.dataviz.categorical[1] }} />
          Estefany
        </span>
        <span
          style={{
            fontFamily: theme.font.mono,
            fontSize: 11,
            color: theme.text.tertiary,
          }}
        >
          {UPDATED_AT}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 10,
          flex: "1 1 280px",
          justifyContent: "flex-end",
          minWidth: 0,
        }}
      >
        <div style={{ flex: "1 1 180px", maxWidth: 280, minWidth: 0 }}>
          <Input
            value={search}
            onChange={(v: string) => onSearch(v)}
            placeholder="Search tasks, spots, trips..."
          />
        </div>
        {isTasksTab && (
          <>
            <Segmented<PriorityFilter>
              value={priorityFilter}
              onChange={(v: PriorityFilter) => onPriorityFilter(v)}
              options={["All", "P1", "P2", "P3"]}
            />
            <Segmented<OwnerFilter>
              value={ownerFilter}
              onChange={(v: OwnerFilter) => onOwnerFilter(v)}
              options={["All", "Eddie", "Estefany"]}
            />
          </>
        )}
      </div>
    </header>
  );
}

function Sidebar({
  activeTab,
  onTabChange,
  statuses,
}: {
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  statuses: Record<string, TaskStatus>;
}) {
  const theme = useGrokTheme();
  const cOrange = theme.dataviz.categorical[0];
  const cGreen = theme.dataviz.categorical[1];
  const cAmber = theme.dataviz.categorical[2];
  const cGray = theme.dataviz.other;

  const statusOf = (t: TaskItem) => statuses[t.id] ?? t.status;
  const openTasks = TASKS.filter((t) => statusOf(t) !== "Done");
  const doneCount = TASKS.length - openTasks.length;

  const navItems: Array<{ id: ViewTab; label: string; count: number; caption: string }> = [
    { id: "Tasks", label: "Tasks", count: openTasks.length, caption: doneCount > 0 ? `${doneCount} done · ${openTasks.length} open` : "Focus, week & deadlines" },
    { id: "The Well", label: "The Well", count: THE_WELL.length, caption: "Creative well-filling" },
    { id: "Restaurants", label: "Restaurants", count: RESTAURANTS.length, caption: "Food, cafes & date night" },
    { id: "Destinations", label: "Destinations", count: DESTINATIONS.length, caption: "Trips & getaways" },
  ];

  const eddieFocus = openTasks.filter((t) => t.owner === "Eddie" && t.topFocus).length;
  const eddieWeek = openTasks.filter((t) => t.owner === "Eddie" && !t.topFocus).length;
  const estefanyFocus = openTasks.filter((t) => t.owner === "Estefany" && t.topFocus).length;
  const estefanyQueue = openTasks.filter((t) => t.owner === "Estefany" && !t.topFocus).length;

  const timeLocked = openTasks.filter((t) => t.readiness === "time-locked").length;
  const ready = openTasks.filter((t) => t.readiness === "ready").length;
  const needsInput = openTasks.filter((t) => t.readiness === "needs-input").length;

  const workCount = openTasks.filter(
    (t) => SHARED_BUSINESSES.has(t.category) || t.category === "Work/Projects"
  ).length;
  const lifeCount = openTasks.filter(
    (t) => t.category === "Errands" || t.category === "Home" || t.category === "Personal/Us"
  ).length;
  const moneyCount = openTasks.filter((t) => t.category === "Money/Bills").length;

  return (
    <aside
      style={{
        boxSizing: "border-box",
        flex: "1 1 240px",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <nav
        style={{
          boxSizing: "border-box",
          width: "100%",
          background: theme.bg.elevated,
          border: `1px solid ${theme.border.default}`,
          borderRadius: theme.radius.lg,
          padding: 10,
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        <div
          style={{
            padding: "4px 8px 6px",
            fontSize: 10.5,
            fontWeight: theme.weight.semibold,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: theme.text.tertiary,
          }}
        >
          Lists
        </div>
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              style={{
                appearance: "none",
                cursor: "pointer",
                width: "100%",
                textAlign: "left",
                padding: "9px 10px",
                borderRadius: theme.radius.md,
                border: `1px solid ${active ? cOrange : "transparent"}`,
                background: active ? theme.bg.base : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: active ? theme.weight.semibold : theme.weight.medium,
                    color: active ? cOrange : theme.text.primary,
                  }}
                >
                  {item.label}
                </span>
                <span style={{ fontSize: 11, color: theme.text.tertiary }}>{item.caption}</span>
              </div>
              <span
                style={{
                  fontFamily: theme.font.mono,
                  fontSize: 11.5,
                  fontWeight: theme.weight.semibold,
                  color: active ? cOrange : theme.text.secondary,
                  flexShrink: 0,
                }}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          background: theme.bg.elevated,
          border: `1px solid ${theme.border.default}`,
          borderRadius: theme.radius.lg,
          padding: "14px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 13,
        }}
      >
        <span
          style={{
            fontSize: 10.5,
            fontWeight: theme.weight.semibold,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: cOrange,
          }}
        >
          Heartbeat · {LIVE_TODAY}
        </span>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <FocusRing
            label="Eddie"
            filled={eddieFocus}
            total={5}
            sublabel={`Focus · +${eddieWeek} week`}
            color={cOrange}
          />
          <FocusRing
            label="Estefany"
            filled={estefanyFocus}
            total={5}
            sublabel={`Focus · +${estefanyQueue} queued`}
            color={cGreen}
          />
        </div>

        <StackedBar
          title="Readiness"
          segments={[
            { label: "Done", count: doneCount, color: cGreen },
            { label: "Time-locked", count: timeLocked, color: cOrange },
            { label: "Ready", count: ready, color: cGreen },
            { label: "Input", count: needsInput, color: cAmber },
          ]}
        />

        <StackedBar
          title="Energy split"
          segments={[
            { label: "Work", count: workCount, color: cOrange },
            { label: "Life", count: lifeCount, color: cGreen },
            { label: "Money", count: moneyCount, color: cGray },
          ]}
        />
      </div>
    </aside>
  );
}

function JoinedTimeBlock() {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;
  const [timeMode, setTimeMode] = useState<TimeViewMode>("Strip");
  const [monthChoice, setMonthChoice] = useState<MonthChoice>("Dec 2026");
  const todayId = WEEK_DAYS.find((d) => d.isToday)?.id ?? WEEK_DAYS[0]?.id ?? "tue";
  const [selectedDay, setSelectedDay] = useState<string>(todayId);
  const active = WEEK_DAYS.find((d) => d.id === selectedDay) ?? WEEK_DAYS.find((d) => d.isToday) ?? WEEK_DAYS[0];
  const accent = theme.dataviz.categorical[0];

  return (
    <div
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        background: theme.bg.elevated,
        border: `1px solid ${theme.border.default}`,
        borderRadius: theme.radius.lg,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: theme.weight.semibold,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: accent,
            }}
          >
            Together · Shared Timeline & BLUF
          </span>
          <span style={{ fontSize: 13, color: theme.text.secondary }}>
            {LIVE_BLUF}
          </span>
        </div>

        <Segmented<TimeViewMode>
          value={timeMode}
          onChange={(v: TimeViewMode) => setTimeMode(v)}
          options={["Strip", "Week", "Month"]}
        />
      </div>

      {timeMode === "Strip" && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: 6,
              width: "100%",
            }}
          >
            {WEEK_DAYS.map((day) => {
              const isSelected = day.id === selectedDay;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDay(day.id)}
                  style={{
                    appearance: "none",
                    cursor: "pointer",
                    boxSizing: "border-box",
                    minWidth: 0,
                    padding: "7px 2px",
                    borderRadius: theme.radius.md,
                    border: `1px solid ${
                      isSelected
                        ? accent
                        : day.isToday
                          ? theme.border.strong
                          : theme.border.default
                    }`,
                    background: isSelected ? theme.bg.base : "transparent",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: theme.weight.semibold,
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      color: isSelected ? accent : theme.text.tertiary,
                    }}
                  >
                    {day.dow}
                  </span>
                  <span
                    style={{
                      fontFamily: theme.font.mono,
                      fontSize: 13,
                      fontWeight: theme.weight.semibold,
                      color: theme.text.primary,
                    }}
                  >
                    {day.date}
                  </span>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "center",
                      gap: 2.5,
                      minHeight: 6,
                    }}
                  >
                    {day.dots.slice(0, 5).map((who, i) => (
                      <span
                        key={`${day.id}-${i}`}
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: theme.radius.full,
                          background: ownerColor(who, theme),
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div
            style={{
              fontSize: 12.5,
              lineHeight: "1.4",
              color: theme.text.secondary,
              overflowWrap: "anywhere",
            }}
          >
            {active.summary}
          </div>
        </>
      )}

      {timeMode === "Week" && (
        <>
          <div
            style={{
              width: "100%",
              minWidth: 0,
              overflowX: isMobile ? "auto" : "visible",
              WebkitOverflowScrolling: "touch",
            }}
          >
            <div style={{ minWidth: isMobile ? 560 : 0 }}>
              <WeekView
                week={LIVE_WEEK_START}
                start={8}
                end={17}
                today={LIVE_TODAY}
                events={CALENDAR_WEEK_EVENTS}
              />
            </div>
          </div>
          <Rows rows={KEY_DEADLINE_ROWS} />
        </>
      )}

      {timeMode === "Month" && (
        <>
          <Segmented<MonthChoice>
            value={monthChoice}
            onChange={(v: MonthChoice) => setMonthChoice(v)}
            options={["Dec 2026", "Jan 2027"]}
          />
          <div
            style={{
              width: "100%",
              minWidth: 0,
              overflowX: isMobile ? "auto" : "visible",
              WebkitOverflowScrolling: "touch",
            }}
          >
            <div style={{ minWidth: isMobile ? 560 : 0 }}>
              <MonthView
                month={monthChoice === "Dec 2026" ? "2026-12" : "2027-01"}
                today={LIVE_TODAY}
                events={CALENDAR_MONTH_EVENTS}
              />
            </div>
          </div>
          <Rows rows={KEY_DEADLINE_ROWS} />
        </>
      )}
      {timeMode !== "Strip" && <CalendarTools />}
    </div>
  );
}


function ActionChip({ action, color }: { action: CardAction; color: string }) {
  const theme = useGrokTheme();
  const [copied, setCopied] = useState<boolean>(false);

  const base: CSSProperties = {
    appearance: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "4px 9px",
    borderRadius: theme.radius.full,
    border: `1px solid ${theme.border.default}`,
    background: theme.bg.base,
    color: theme.text.primary,
    fontSize: 11.5,
    fontWeight: theme.weight.medium,
    lineHeight: 1.3,
    textDecoration: "none",
    cursor: "pointer",
    whiteSpace: "nowrap",
    maxWidth: "100%",
  };

  if (action.kind === "copy") {
    const onCopy = (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      const text = action.copy ?? "";
      copyToClipboard(text).then((ok) => {
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }
      });
    };
    return (
      <button type="button" onClick={onCopy} style={{ ...base, borderColor: copied ? color : theme.border.default }}>
        {copied ? "Copied ✓" : action.label}
      </button>
    );
  }

  const prefix = action.kind === "tel" ? "☎ " : action.kind === "maps" ? "↗ " : "";
  return (
    <a
      href={action.href}
      target={action.kind === "tel" ? undefined : "_blank"}
      rel="noopener noreferrer"
      onClick={(e: MouseEvent<HTMLAnchorElement>) => e.stopPropagation()}
      style={{ ...base, color: action.kind === "tel" ? color : theme.text.primary }}
    >
      {prefix}
      {action.label}
    </a>
  );
}

function FactRow({ facts }: { facts: FactChip[] }) {
  const theme = useGrokTheme();
  if (facts.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 6px", overflowWrap: "normal", wordBreak: "normal" }}>
      {facts.map((f) => (
        <span
          key={f.label + f.value}
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            gap: 5,
            maxWidth: "100%",
            padding: "2px 8px",
            borderRadius: theme.radius.sm,
            background: theme.fill.secondary,
            fontSize: 11.5,
            lineHeight: 1.4,
            color: theme.text.secondary,
            overflowWrap: "break-word",
            wordBreak: "normal",
          }}
        >
          <span style={{ fontWeight: theme.weight.semibold, color: theme.text.tertiary, flexShrink: 0 }}>{f.label}</span>
          <span style={{ fontFamily: theme.font.mono, color: theme.text.primary, minWidth: 0 }}>{f.value}</span>
        </span>
      ))}
    </div>
  );
}

function QuickNote({
  id,
  value,
  onNote,
  placeholder,
}: {
  id: string;
  value: string;
  onNote: (id: string, value: string) => void;
  placeholder: string;
}) {
  const theme = useGrokTheme();
  return (
    <div
      onClick={(e: MouseEvent<HTMLDivElement>) => e.stopPropagation()}
      style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 2 }}
    >
      <Input
        value={value}
        onChange={(v: string) => onNote(id, v)}
        placeholder={placeholder}
      />
      <span style={{ fontSize: 10, color: theme.text.tertiary }}>
        Saved for both phones
      </span>
    </div>
  );
}

function SpotBlock({ spot, color }: { spot: PlaceSpot; color: string }) {
  const theme = useGrokTheme();
  const actions: CardAction[] = [{ kind: "maps", label: "Directions", href: spot.maps }];
  if (spot.website) actions.push({ kind: "link", label: "Website", href: spot.website });
  if (spot.tel && spot.phone) actions.push({ kind: "tel", label: `Call ${spot.phone}`, href: spot.tel });
  if (spot.address) actions.push({ kind: "copy", label: "Copy address", copy: spot.address });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {spot.photo && (
        <div style={{ borderRadius: theme.radius.md, overflow: "hidden" }}>
          <Image src={spot.photo} alt={spot.photoAlt ?? spot.name} ratio={spot.photoRatio} fit="cover" height={140} />
        </div>
      )}
      <div style={{ fontSize: 13, fontWeight: theme.weight.semibold, color: theme.text.primary }}>{spot.name}</div>
      {spot.address && <div style={{ fontSize: 12, color: theme.text.secondary }}>{spot.address}</div>}
      {spot.hours && (
        <div style={{ fontSize: 11.5, color: theme.text.secondary }}>
          <span style={{ fontWeight: theme.weight.semibold, color: theme.text.tertiary }}>Hours </span>
          {spot.hours}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {actions.map((a) => (
          <ActionChip key={a.label} action={a} color={color} />
        ))}
      </div>
    </div>
  );
}

function PriorityPill({
  priority,
  ownerColor: oColor,
  onClick,
}: {
  priority: Priority;
  ownerColor: string;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const theme = useGrokTheme();
  const isP1 = priority === "P1";
  const isP2 = priority === "P2";
  const meta = priorityMeta(priority);

  return (
    <button
      type="button"
      onClick={onClick}
      title="Click to cycle priority (P1 High → P2 Med → P3 Low)"
      style={{
        appearance: "none",
        cursor: onClick ? "pointer" : "default",
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 7px",
        borderRadius: theme.radius.full,
        border: `1px solid ${isP1 ? oColor : isP2 ? `${oColor}77` : theme.border.default}`,
        background: isP1 ? oColor : isP2 ? `${oColor}18` : "transparent",
        color: isP1 ? "#ffffff" : isP2 ? oColor : theme.text.tertiary,
        fontFamily: theme.font.mono,
        fontSize: 10,
        fontWeight: isP1 ? theme.weight.semibold : theme.weight.medium,
        letterSpacing: "0.04em",
        lineHeight: 1.3,
        whiteSpace: "nowrap",
      }}
    >
      {meta.short}
    </button>
  );
}

function TaskCard({
  task,
  status,
  priority,
  prominent,
  isExpanded,
  onToggle,
  onToggleDone,
  onCycleStatus,
  onCyclePriority,
  note,
  onNote,
  leaving,
}: {
  task: TaskItem;
  status: TaskStatus;
  priority: Priority;
  prominent?: boolean;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  onToggleDone: (id: string) => void;
  onCycleStatus: (id: string) => void;
  onCyclePriority: (id: string) => void;
  note: string;
  onNote: (id: string, value: string) => void;
  leaving?: boolean;
}) {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;
  const oColor = ownerColor(task.owner, theme);
  const surface = ownerSurface(task.owner, theme);
  const isBiz = SHARED_BUSINESSES.has(task.category);
  const isDone = status === "Done";
  const isP1 = priority === "P1";
  const isP3 = priority === "P3";

  const handleCheck = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onToggleDone(task.id);
  };

  const handleStatus = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onCycleStatus(task.id);
  };

  const handlePriority = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onCyclePriority(task.id);
  };

  return (
    <div
      className={leaving ? "list-clear-out" : undefined}
      onClick={() => onToggle(task.id)}
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        background: isP1 || prominent ? surface.cardBg : theme.bg.base,
        border: `1px solid ${isP1 ? oColor : prominent ? surface.cardBorder : surface.softBorder}`,
        borderRadius: theme.radius.lg,
        padding: isP1 ? "14px 15px" : isP3 ? "10px 13px" : "12px 14px",
        display: "flex",
        flexDirection: "column",
        gap: isP3 ? 5 : 7,
        cursor: "pointer",
        overflowWrap: "anywhere",
        opacity: isDone ? 0.52 : isP3 ? 0.8 : 1,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, flexWrap: "wrap" }}>
          <PriorityPill priority={priority} ownerColor={oColor} onClick={handlePriority} />
          <span
            style={{
              fontSize: 10.5,
              fontWeight: theme.weight.semibold,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: isBiz ? oColor : theme.text.tertiary,
            }}
          >
            {task.category}
          </span>
          <button
            type="button"
            onClick={handleStatus}
            title="Click to cycle status (Open → In Progress → Waiting → Done)"
            style={{
              appearance: "none",
              background: "transparent",
              border: "none",
              padding: 0,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            <Status tone={statusTone(status)}>{status}</Status>
          </button>
        </div>

        <span
          style={{
            fontFamily: theme.font.mono,
            fontSize: 11,
            color: theme.text.tertiary,
          }}
        >
          {task.dueLabel
            ? `${task.dueLabel}${task.delegatedTo ? ` · → ${task.delegatedTo}` : ""}`
            : task.delegatedTo
              ? `→ ${task.delegatedTo}`
              : ""}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, minWidth: 0 }}>
        <button
          type="button"
          onClick={handleCheck}
          aria-label={isDone ? `Reopen ${task.title}` : `Mark ${task.title} done`}
          style={{
            appearance: "none",
            cursor: "pointer",
            width: isMobile ? 26 : 20,
            height: isMobile ? 26 : 20,
            marginTop: 1,
            flexShrink: 0,
            borderRadius: theme.radius.full,
            border: `2px solid ${oColor}`,
            background: isDone ? oColor : "transparent",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 0,
          }}
        >
          {isDone && (
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
              <path
                d="M2.5 6.2L5 8.7L9.5 3.5"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>

        <div
          style={{
            fontSize: prominent ? 16 : 14.5,
            lineHeight: "1.3",
            fontWeight: theme.weight.semibold,
            color: theme.text.primary,
            textDecoration: isDone ? "line-through" : "none",
          }}
        >
          {task.title}
        </div>
      </div>

      <div style={{ fontSize: 13, lineHeight: "1.42", color: theme.text.secondary, paddingLeft: 30 }}>
        {prominent && !isDone && (
          <span
            style={{
              fontSize: 10.5,
              fontWeight: theme.weight.semibold,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              color: oColor,
              marginRight: 6,
            }}
          >
            Next
          </span>
        )}
        {task.nextMove}
      </div>

      {factsFor(task.id).length > 0 && (
        <div style={{ paddingLeft: 30 }}>
          <FactRow facts={factsFor(task.id).slice(0, 3)} />
        </div>
      )}

      {(actionsFor(task.id) ?? []).length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingLeft: 30 }}>
          {(actionsFor(task.id) ?? []).slice(0, 2).map((a) => (
            <ActionChip key={a.label} action={a} color={oColor} />
          ))}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, paddingLeft: 30, fontSize: 11, color: theme.text.tertiary }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {note.trim().length > 0 ? `Note: ${note}` : ""}
        </span>
        <span style={{ whiteSpace: "nowrap", color: oColor, fontWeight: theme.weight.medium }}>Open workspace →</span>
      </div>
    </div>
  );
}

function PersonColumn({
  name,
  owner,
  subtitle,
  focusItems,
  secondaryHeading,
  secondaryItems,
  statuses,
  priorities,
  expanded,
  onToggle,
  onToggleDone,
  onCycleStatus,
  onCyclePriority,
  notes,
  onNote,
  leavingIds,
}: {
  name: string;
  owner: Owner;
  subtitle: string;
  focusItems: TaskItem[];
  secondaryHeading: string;
  secondaryItems: TaskItem[];
  statuses: Record<string, TaskStatus>;
  priorities: Record<string, Priority>;
  expanded: Record<string, boolean>;
  onToggle: (id: string) => void;
  onToggleDone: (id: string) => void;
  onCycleStatus: (id: string) => void;
  onCyclePriority: (id: string) => void;
  notes: Record<string, string>;
  onNote: (id: string, value: string) => void;
  leavingIds: Record<string, boolean>;
}) {
  const theme = useGrokTheme();
  const color = ownerColor(owner, theme);
  const surface = ownerSurface(owner, theme);

  return (
    <div
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        background: surface.columnBg,
        border: `1px solid ${surface.columnBorder}`,
        borderRadius: theme.radius.lg,
        padding: 14,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          paddingBottom: 8,
          borderBottom: `1px solid ${surface.columnBorder}`,
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            fontSize: 14,
            fontWeight: theme.weight.semibold,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            color: theme.text.primary,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: theme.radius.full,
              background: color,
              flexShrink: 0,
            }}
          />
          {name}
        </span>
        <span
          style={{
            fontFamily: theme.font.mono,
            fontSize: 11,
            color: theme.text.tertiary,
          }}
        >
          {subtitle}
        </span>
      </div>

      {focusItems.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          status={statuses[task.id] ?? task.status}
          priority={priorities[task.id] ?? task.priority}
          prominent
          isExpanded={Boolean(expanded[task.id])}
          onToggle={onToggle}
          onToggleDone={onToggleDone}
          onCycleStatus={onCycleStatus}
          onCyclePriority={onCyclePriority}
          note={notes[task.id] ?? ""}
          onNote={onNote}
          leaving={Boolean(leavingIds[task.id])}
        />
      ))}

      {secondaryItems.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: theme.weight.semibold,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: theme.text.tertiary,
            }}
          >
            {secondaryHeading} ({secondaryItems.length})
          </span>
          {secondaryItems.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              status={statuses[task.id] ?? task.status}
              priority={priorities[task.id] ?? task.priority}
                  isExpanded={Boolean(expanded[task.id])}
              onToggle={onToggle}
              onToggleDone={onToggleDone}
              onCycleStatus={onCycleStatus}
              onCyclePriority={onCyclePriority}
              note={notes[task.id] ?? ""}
              onNote={onNote}
              leaving={Boolean(leavingIds[task.id])}
            />
          ))}
        </div>
      )}
    </div>
  );
}


interface PinLegendItem {
  n: number;
  name: string;
  owner: Owner;
  lat: number;
  lng: number;
}

interface MapPin {
  n: number;
  name: string;
  owner: Owner;
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
  itemId: string;
  tag: string;
  detail?: string;
  address?: string;
  hours?: string;
  photo?: string;
  photoAlt?: string;
  actions: CardAction[];
  nudgeX?: number;
  nudgeY?: number;
}

function pinColor(owner: Owner) {
  return owner === "Eddie" ? "#ff6b35" : "#22a06b";
}

interface MapViewDef {
  id: string;
  label: string;
  src: string;
  alt: string;
  ratio: string;
  pins: MapPin[];
  cluster?: { label: string; xPct: number; yPct: number; targetView: string; itemIds: string[] };
}

function InteractivePinMap({
  views,
  legend,
  activeIds,
  onOpenCard,
}: {
  views: MapViewDef[];
  legend: MapPin[];
  activeIds: string[];
  onOpenCard: (pin: MapPin) => void;
}) {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;
  const [viewId, setViewId] = useState<string>(views[0].id);
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const view = views.find((v) => v.id === viewId) ?? views[0];
  const active = new Set(activeIds);
  const sel = selected === null ? undefined : legend.find((p) => p.n === selected);

  const selectPin = (n: number) => {
    setSelected(n);
    const inView = view.pins.some((p) => p.n === n);
    const inCluster = view.cluster ? view.cluster.itemIds.length > 0 && legend.some((p) => p.n === n) && !inView : false;
    if (!inView && inCluster && view.cluster) setViewId(view.cluster.targetView);
    if (!inView && !inCluster) {
      const target = views.find((v) => v.pins.some((p) => p.n === n));
      if (target) setViewId(target.id);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", minWidth: 0 }}>
      {views.length > 1 && (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div style={{ display: "inline-flex", gap: 3, padding: 3, borderRadius: theme.radius.full, border: `1px solid ${theme.border.default}` }}>
            {views.map((v) => {
              const on = v.id === view.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewId(v.id)}
                  style={{
                    appearance: "none",
                    padding: "5px 12px",
                    borderRadius: theme.radius.full,
                    border: "none",
                    background: on ? theme.text.primary : "transparent",
                    color: on ? theme.bg.base : theme.text.secondary,
                    fontSize: 12,
                    fontWeight: theme.weight.medium,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div
        style={{
          position: "relative",
          width: "100%",
          borderRadius: theme.radius.lg,
          overflow: "hidden",
          border: `1px solid ${theme.border.default}`,
          background: "#141a20",
          lineHeight: 0,
          userSelect: "none",
        }}
      >
        <Image src={view.src} alt={view.alt} ratio={view.ratio} fit="contain" />
        {view.pins.map((p) => {
          const color = pinColor(p.owner);
          const isSel = selected === p.n;
          const showLabel = !isMobile && (isSel || hovered === p.n);
          const dim = !active.has(p.itemId);
          const labelLeft = p.xPct > 62;
          return (
            <div
              key={p.n}
              style={{
                position: "absolute",
                left: `${p.xPct}%`,
                top: `${p.yPct}%`,
                transform: `translate(calc(-50% + ${p.nudgeX ?? 0}px), calc(-50% + ${p.nudgeY ?? 0}px))`,
                zIndex: isSel ? 5 : showLabel ? 4 : 3,
                opacity: dim ? 0.25 : 1,
                transition: "opacity 160ms ease",
                lineHeight: 1,
              }}
            >
              <button
                type="button"
                aria-label={`${p.n}. ${p.name}`}
                onClick={() => selectPin(p.n)}
                onMouseEnter={() => setHovered(p.n)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  appearance: "none",
                  width: isMobile ? 24 : 28,
                  height: isMobile ? 24 : 28,
                  borderRadius: theme.radius.full,
                  border: "2.5px solid #ffffff",
                  background: color,
                  color: "#ffffff",
                  fontSize: 12.5,
                  fontWeight: theme.weight.semibold,
                  cursor: "pointer",
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: isSel
                    ? `0 0 0 4px ${color}66, 0 0 0 7px #ffffffaa, 0 2px 8px rgba(0,0,0,0.5)`
                    : "0 2px 6px rgba(0,0,0,0.55)",
                }}
              >
                {p.n}
              </button>
              {showLabel && (
                <span
                  style={{
                    position: "absolute",
                    top: "50%",
                    ...(labelLeft ? { right: 34 } : { left: 34 }),
                    transform: "translateY(-50%)",
                    whiteSpace: "nowrap",
                    padding: "4px 9px",
                    borderRadius: 8,
                    background: "rgba(18, 20, 24, 0.9)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    color: "#ffffff",
                    fontSize: 12,
                    fontWeight: theme.weight.medium,
                    pointerEvents: "none",
                  }}
                >
                  {p.name}
                </span>
              )}
            </div>
          );
        })}
        {view.cluster && (
          <button
            type="button"
            onClick={() => setViewId(view.cluster ? view.cluster.targetView : view.id)}
            title="Open the South FL & Bahamas view"
            style={{
              appearance: "none",
              position: "absolute",
              left: `${view.cluster.xPct}%`,
              top: `${view.cluster.yPct}%`,
              transform: "translate(-50%, -50%)",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "5px 11px 5px 5px",
              borderRadius: theme.radius.full,
              border: "2px solid #ffffff",
              background: "rgba(18, 20, 24, 0.92)",
              color: "#ffffff",
              fontSize: 12,
              fontWeight: theme.weight.semibold,
              cursor: "pointer",
              whiteSpace: "nowrap",
              zIndex: 4,
              lineHeight: 1.2,
              boxShadow: "0 2px 8px rgba(0,0,0,0.5)",
              opacity: view.cluster.itemIds.some((id) => active.has(id)) ? 1 : 0.3,
            }}
          >
            <span style={{ display: "inline-flex" }}>
              <span style={{ width: 18, height: 18, borderRadius: theme.radius.full, background: "#ff6b35", border: "1.5px solid #ffffff" }} />
              <span style={{ width: 18, height: 18, borderRadius: theme.radius.full, background: "#22a06b", border: "1.5px solid #ffffff", marginLeft: -7 }} />
            </span>
            {view.cluster.label}
          </button>
        )}
      </div>

      {sel && (
        <div
          style={{
            display: "flex",
            flexDirection: isMobile ? "column" : "row",
            gap: isMobile ? 8 : 12,
            alignItems: "stretch",
            padding: 10,
            borderRadius: theme.radius.lg,
            position: "relative",
            background: "rgba(18, 20, 24, 0.94)",
            minWidth: 0,
            maxWidth: "100%",
            boxSizing: "border-box",
            border: `1px solid ${pinColor(sel.owner)}66`,
            color: "#ffffff",
          }}
        >
          {sel.photo && (
            <div style={{ width: isMobile ? "100%" : 96, height: isMobile ? 120 : 76, flexShrink: 0, borderRadius: theme.radius.md, overflow: "hidden", lineHeight: 0 }}>
              <Image src={sel.photo} alt={sel.photoAlt ?? sel.name} width={isMobile ? undefined : 96} height={isMobile ? 120 : 76} fit="cover" />
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 20,
                  height: 20,
                  borderRadius: theme.radius.full,
                  background: pinColor(sel.owner),
                  color: "#ffffff",
                  fontSize: 11,
                  fontWeight: theme.weight.semibold,
                  flexShrink: 0,
                }}
              >
                {sel.n}
              </span>
              <span style={{ fontSize: 14, fontWeight: theme.weight.semibold }}>{sel.name}</span>
              <span style={{ fontSize: 10, fontWeight: theme.weight.semibold, letterSpacing: "0.06em", textTransform: "uppercase", color: pinColor(sel.owner) }}>
                {sel.tag}
              </span>
            </div>
            {(sel.detail || sel.hours) && (
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.78)" }}>{[sel.detail, sel.hours].filter(Boolean).join(" · ")}</div>
            )}
            {sel.address && <div style={{ fontSize: 12, color: "rgba(255,255,255,0.66)" }}>{sel.address}</div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
              {sel.actions.map((a) => (
                <ActionChip key={a.label} action={a} color={pinColor(sel.owner)} />
              ))}
              <button
                type="button"
                onClick={() => onOpenCard(sel)}
                style={{
                  appearance: "none",
                  padding: "4px 10px",
                  borderRadius: theme.radius.full,
                  border: `1px solid ${pinColor(sel.owner)}`,
                  background: "transparent",
                  color: "#ffffff",
                  fontSize: 11.5,
                  fontWeight: theme.weight.medium,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                Open full card →
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close details"
            onClick={() => setSelected(null)}
            style={{ appearance: "none", border: "none", background: "transparent", color: "rgba(255,255,255,0.8)", fontSize: 18, lineHeight: 1, cursor: "pointer", alignSelf: "flex-start", padding: 2, ...(isMobile ? { position: "absolute", top: 6, right: 8 } : {}) }}
          >
            ×
          </button>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {legend.map((p) => {
          const color = pinColor(p.owner);
          const isSel = selected === p.n;
          const dim = !active.has(p.itemId);
          return (
            <button
              key={p.n}
              type="button"
              onClick={() => selectPin(p.n)}
              title={`Show ${p.name} on the map`}
              style={{
                appearance: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "4px 10px 4px 4px",
                borderRadius: theme.radius.full,
                border: `1px solid ${isSel ? color : theme.border.default}`,
                background: theme.bg.base,
                color: theme.text.primary,
                fontSize: 12,
                lineHeight: 1.3,
                cursor: "pointer",
                maxWidth: "100%",
                opacity: dim ? 0.4 : 1,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 20,
                  height: 20,
                  borderRadius: theme.radius.full,
                  background: color,
                  color: "#ffffff",
                  fontSize: 11,
                  fontWeight: theme.weight.semibold,
                  flexShrink: 0,
                }}
              >
                {p.n}
              </span>
              <span>{p.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const WELL_MAP_LEGEND: PinLegendItem[] = [
  { n: 1, name: "Fairchild Tropical Botanic Garden", owner: "Estefany", lat: 25.6785055, lng: -80.2743359 },
  { n: 2, name: "Miami Beach Botanical Garden", owner: "Estefany", lat: 25.7956657, lng: -80.1355213 },
  { n: 3, name: "Zoo Miami", owner: "Estefany", lat: 25.6133741, lng: -80.3999195 },
  { n: 4, name: "Morikami Museum & Japanese Gardens", owner: "Estefany", lat: 26.427788, lng: -80.1558002 },
  { n: 5, name: "Oleta River State Park", owner: "Estefany", lat: 25.917654, lng: -80.1374326 },
  { n: 6, name: "Bill Baggs Cape Florida State Park", owner: "Estefany", lat: 25.6742535, lng: -80.1579624 },
  { n: 7, name: "Butterfly World", owner: "Estefany", lat: 26.2686518, lng: -80.1715896 },
  { n: 8, name: "Rickenbacker Causeway", owner: "Estefany", lat: 25.7463985, lng: -80.1844218 },
];

const RESTAURANT_MAP_LEGEND: PinLegendItem[] = [
  { n: 1, name: "Farina E Cuore · Kendall (candidate)", owner: "Estefany", lat: 25.6879565, lng: -80.3198098 },
  { n: 2, name: "Farina · Doral (candidate)", owner: "Estefany", lat: 25.809412, lng: -80.325444 },
];

const DEST_MAP_LEGEND: PinLegendItem[] = [
  { n: 1, name: "Paris", owner: "Eddie", lat: 48.8566, lng: 2.3522 },
  { n: 2, name: "Costa Rica", owner: "Eddie", lat: 9.9281, lng: -84.0907 },
  { n: 3, name: "Puerto Rico · San Juan", owner: "Eddie", lat: 18.4655, lng: -66.1057 },
  { n: 4, name: "Virginia · Shenandoah", owner: "Eddie", lat: 38.0293, lng: -78.4767 },
  { n: 5, name: "Staycation · Miami Beach", owner: "Eddie", lat: 25.7907, lng: -80.13 },
  { n: 6, name: "Bahamas · Nassau", owner: "Estefany", lat: 25.0343, lng: -77.3963 },
  { n: 7, name: "Florida Keys · Islamorada", owner: "Estefany", lat: 24.9243, lng: -80.6278 },
  { n: 8, name: "Florida Springs · Ichetucknee", owner: "Estefany", lat: 29.9841, lng: -82.7618 },
  { n: 9, name: "Unique Airbnbs · South FL", owner: "Estefany", lat: 25.7617, lng: -80.1918 },
];

const SPOT_PIN: Record<string, number> = {
  "Fairchild Tropical Botanic Garden": 1,
  "Miami Beach Botanical Garden": 2,
  "Zoo Miami": 3,
  "Morikami Museum & Japanese Gardens": 4,
  "Oleta River State Park": 5,
  "Bill Baggs Cape Florida State Park": 6,
  "Butterfly World": 7,
  "Rickenbacker Causeway": 8,
};

const WELL_PIN_ITEM: Record<number, string> = { 1: "well-001", 2: "well-001", 3: "well-002", 4: "well-010", 5: "well-008", 6: "well-008", 7: "well-016", 8: "well-019" };

const WELL_MAP_PINS: MapPin[] = [
  { n: 1, name: "Fairchild Tropical Botanic Garden", xPct: 49.799, yPct: 78.892 },
  { n: 2, name: "Miami Beach Botanical Garden", xPct: 54.011, yPct: 69.026 },
  { n: 3, name: "Zoo Miami", xPct: 45.989, yPct: 84.372 },
  { n: 4, name: "Morikami Museum & Japanese Gardens", xPct: 53.396, yPct: 15.628 },
  { n: 5, name: "Oleta River State Park", xPct: 53.953, yPct: 58.744 },
  { n: 6, name: "Bill Baggs Cape Florida State Park", xPct: 53.33, yPct: 79.249 },
  { n: 7, name: "Butterfly World", xPct: 52.917, yPct: 29.098 },
  { n: 8, name: "Rickenbacker Causeway", xPct: 52.527, yPct: 73.176 },
].map((p) => {
  const itemId = WELL_PIN_ITEM[p.n];
  const item = THE_WELL.find((w) => w.id === itemId);
  const spot = (WELL_SPOTS[itemId] ?? []).find((s) => s.name === p.name);
  const legend = WELL_MAP_LEGEND.find((l) => l.n === p.n);
  const actions: CardAction[] = [];
  if (spot) {
    actions.push({ kind: "maps", label: "Directions", href: spot.maps });
    if (spot.website) actions.push({ kind: "link", label: "Website", href: spot.website });
    if (spot.tel) actions.push({ kind: "tel", label: "Call", href: spot.tel });
  }
  return {
    ...p,
    owner: "Estefany" as Owner,
    lat: legend?.lat ?? 0,
    lng: legend?.lng ?? 0,
    itemId,
    tag: item?.tag ?? "",
    address: spot?.address,
    hours: spot?.hours,
    photo: spot?.photo,
    photoAlt: spot?.photoAlt,
    actions,
  };
});

const RESTAURANT_MAP_PINS: MapPin[] = FARINA_CANDIDATES.map((spot, i) => {
  const legend = RESTAURANT_MAP_LEGEND[i];
  const pos = [
    { xPct: 50.342, yPct: 70.456 },
    { xPct: 49.658, yPct: 29.544 },
  ][i];
  const actions: CardAction[] = [{ kind: "maps", label: "Directions", href: spot.maps }];
  if (spot.website) actions.push({ kind: "link", label: "Website", href: spot.website });
  if (spot.tel) actions.push({ kind: "tel", label: "Call", href: spot.tel });
  return {
    n: i + 1,
    name: legend.name,
    owner: "Estefany" as Owner,
    lat: legend.lat,
    lng: legend.lng,
    xPct: pos.xPct,
    yPct: pos.yPct,
    itemId: "rest-001",
    tag: "Breakfast candidate",
    address: spot.address,
    hours: spot.hours,
    actions,
  };
});

const DEST_POS: Record<number, { xPct: number; yPct: number }> = {
  1: { xPct: 70.49, yPct: 22.639 },
  2: { xPct: 29.51, yPct: 77.361 },
  3: { xPct: 38.036, yPct: 66.913 },
  4: { xPct: 32.171, yPct: 40.387 },
  5: { xPct: 31.387, yPct: 57.532 },
  6: { xPct: 32.683, yPct: 58.525 },
  7: { xPct: 31.152, yPct: 58.669 },
  8: { xPct: 30.14, yPct: 51.907 },
  9: { xPct: 31.358, yPct: 57.571 },
};

const DEST_NUDGE: Record<number, { x: number; y: number }> = {
  5: { x: -17, y: -15 },
  7: { x: -20, y: 14 },
  9: { x: 15, y: 4 },
  6: { x: 8, y: 0 },
};

const DEST_MAP_PINS: MapPin[] = DEST_MAP_LEGEND.map((l) => {
  const id = `dest-00${l.n}`;
  const item = DESTINATIONS.find((d) => d.id === id);
  const meta = DEST_META[id];
  return {
    n: l.n,
    name: l.name,
    owner: l.owner,
    lat: l.lat,
    lng: l.lng,
    xPct: DEST_POS[l.n].xPct,
    yPct: DEST_POS[l.n].yPct,
    itemId: id,
    tag: item?.tag ?? "",
    detail: meta?.travel,
    hours: meta?.season,
    actions: meta
      ? [
          { kind: "maps", label: "Directions", href: meta.maps },
          { kind: "copy", label: "Copy trip idea", copy: `${item?.title ?? l.name} — ${meta.travel}. ${meta.season}.` },
        ]
      : [],
    nudgeX: DEST_NUDGE[l.n]?.x,
    nudgeY: DEST_NUDGE[l.n]?.y,
  };
});


function placePins(base: MapPin[], pos: Record<number, { xPct: number; yPct: number }>, nudge: Record<number, { x: number; y: number }> = {}): MapPin[] {
  return base
    .filter((p) => pos[p.n] !== undefined)
    .map((p) => ({ ...p, xPct: pos[p.n].xPct, yPct: pos[p.n].yPct, nudgeX: nudge[p.n]?.x, nudgeY: nudge[p.n]?.y }));
}

const WELL_MAP_VIEWS: MapViewDef[] = [
  {
    id: "all",
    label: "All South FL",
    src: "asset:well-all-map.png",
    alt: "Dark-mode map of South Florida covering all eight mapped Well spots.",
    ratio: "3200/1700",
    pins: placePins(WELL_MAP_PINS, {
      1: { xPct: 49.699, yPct: 82.631 },
      2: { xPct: 56.017, yPct: 71.488 },
      3: { xPct: 43.983, yPct: 88.82 },
      4: { xPct: 55.094, yPct: 11.18 },
      5: { xPct: 55.93, yPct: 59.875 },
      6: { xPct: 54.995, yPct: 83.035 },
      7: { xPct: 54.375, yPct: 26.393 },
      8: { xPct: 53.791, yPct: 76.175 },
    }),
  },
  {
    id: "miami",
    label: "Miami Core",
    src: "asset:well-miami-map.png",
    alt: "Dark-mode street map of Miami and Biscayne Bay with six Well spots from Oleta River to Zoo Miami.",
    ratio: "3200/1500",
    pins: placePins(WELL_MAP_PINS, {
      1: { xPct: 49.398, yPct: 68.775 },
      2: { xPct: 62.033, yPct: 43.519 },
      3: { xPct: 37.967, yPct: 82.804 },
      5: { xPct: 61.859, yPct: 17.196 },
      6: { xPct: 59.99, yPct: 69.691 },
      8: { xPct: 57.582, yPct: 54.142 },
    }),
  },
];

const RESTAURANT_MAP_VIEWS: MapViewDef[] = [
  {
    id: "miami",
    label: "Miami",
    src: "asset:restaurants-hq-map.png",
    alt: "Dark-mode street map of Miami with the two Farina breakfast candidates in Kendall and Doral.",
    ratio: "3200/1400",
    pins: placePins(RESTAURANT_MAP_PINS, {
      1: { xPct: 50.513, yPct: 78.055 },
      2: { xPct: 49.487, yPct: 21.945 },
    }),
  },
];

const DEST_MAP_VIEWS: MapViewDef[] = [
  {
    id: "world",
    label: "World",
    src: "asset:dest-world-map.png",
    alt: "Dark-mode map of the Atlantic, the Americas, and Europe with destination pins and a South Florida and Bahamas cluster.",
    ratio: "4000/1700",
    pins: placePins(DEST_MAP_PINS, {
      1: { xPct: 74.588, yPct: 19.098 },
      2: { xPct: 25.412, yPct: 80.902 },
      3: { xPct: 35.643, yPct: 69.102 },
      4: { xPct: 28.606, yPct: 39.143 },
    }),
    cluster: {
      label: "5–9 South FL & Bahamas",
      xPct: 27.6,
      yPct: 57.6,
      targetView: "fl",
      itemIds: ["dest-005", "dest-006", "dest-007", "dest-008", "dest-009"],
    },
  },
  {
    id: "fl",
    label: "South FL & Bahamas",
    src: "asset:dest-fl-map.png",
    alt: "Dark-mode regional map of Florida and the Bahamas with Florida Springs, Miami, the Florida Keys, and Nassau.",
    ratio: "3000/2500",
    pins: placePins(
      DEST_MAP_PINS,
      {
        5: { xPct: 49.382, yPct: 77.578 },
        6: { xPct: 82.559, yPct: 89.774 },
        7: { xPct: 43.34, yPct: 91.541 },
        8: { xPct: 17.441, yPct: 8.459 },
        9: { xPct: 48.632, yPct: 78.047 },
      },
      { 5: { x: -14, y: -12 }, 9: { x: 14, y: 12 } },
    ),
  },
];


function WellBands({
  items,
  notes,
  onOpenSpot,
  onOpenItem,
}: {
  items: CollectionItem[];
  notes: Record<string, string>;
  onNote: (id: string, value: string) => void;
  onOpenSpot: (item: CollectionItem, spot: PlaceSpot) => void;
  onOpenItem: (item: CollectionItem) => void;
}) {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;

  const mapped: { item: CollectionItem; spot: PlaceSpot; key: string }[] = [];
  const ideas: CollectionItem[] = [];
  for (const item of items) {
    const spots = (WELL_SPOTS[item.id] ?? []).filter((s) => s.photo);
    if (spots.length > 0) {
      for (const spot of spots) mapped.push({ item, spot, key: `${item.id}:${spot.name}` });
    } else {
      ideas.push(item);
    }
  }

  const bandHeading = (title: string, count: number) => (
    <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
      <span style={{ fontSize: 14, fontWeight: theme.weight.semibold, color: theme.text.primary }}>{title}</span>
      <span style={{ fontFamily: theme.font.mono, fontSize: 11, color: theme.text.tertiary }}>{count}</span>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, width: "100%", minWidth: 0 }}>
      {mapped.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {bandHeading("Mapped spots", mapped.length)}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))",
              gap: 10,
              alignItems: "start",
              width: "100%",
            }}
          >
            {mapped.map(({ item, spot, key }) => {
              const surface = ownerSurface(item.addedBy, theme);
              const oColor = ownerColor(item.addedBy, theme);
              const note = notes[key] ?? "";
              const pinN = SPOT_PIN[spot.name];
              return (
                <div
                  key={key}
                  onClick={() => onOpenSpot(item, spot)}
                  style={{
                    cursor: "pointer",
                    boxSizing: "border-box",
                    minWidth: 0,
                    background: surface.cardBg,
                    border: `1px solid ${surface.cardBorder}`,
                    borderRadius: theme.radius.lg,
                    padding: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start", minWidth: 0 }}>
                    <div
                      style={{
                        position: "relative",
                        width: isMobile ? 88 : 120,
                        height: isMobile ? 88 : 96,
                        flexShrink: 0,
                        borderRadius: theme.radius.md,
                        overflow: "hidden",
                      }}
                    >
                      <Image
                        src={spot.photo ?? ""}
                        alt={spot.photoAlt ?? spot.name}
                        width={isMobile ? 88 : 120}
                        height={isMobile ? 88 : 96}
                        fit="cover"
                      />
                      {pinN !== undefined && (
                        <span
                          style={{
                            position: "absolute",
                            top: 6,
                            left: 6,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 20,
                            height: 20,
                            borderRadius: theme.radius.full,
                            background: item.addedBy === "Eddie" ? "#ff6b35" : "#22a06b",
                            color: "#ffffff",
                            fontSize: 11,
                            fontWeight: theme.weight.semibold,
                            border: "1.5px solid #ffffff",
                          }}
                        >
                          {pinN}
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0, flexWrap: isMobile ? "wrap" : "nowrap" }}>
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: theme.weight.semibold,
                            color: theme.text.primary,
                            lineHeight: 1.3,
                            overflow: isMobile ? "visible" : "hidden",
                            textOverflow: isMobile ? "clip" : "ellipsis",
                            whiteSpace: isMobile ? "normal" : "nowrap",
                            overflowWrap: "anywhere",
                            minWidth: 0,
                          }}
                        >
                          {spot.name}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: theme.weight.semibold,
                            letterSpacing: "0.06em",
                            textTransform: "uppercase",
                            color: oColor,
                            whiteSpace: "nowrap",
                            marginLeft: "auto",
                          }}
                        >
                          {item.tag}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: theme.text.secondary,
                          lineHeight: 1.35,
                          overflow: isMobile ? "visible" : "hidden",
                          textOverflow: isMobile ? "clip" : "ellipsis",
                          whiteSpace: isMobile ? "normal" : "nowrap",
                          overflowWrap: "anywhere",
                        }}
                        title={[spot.address, spot.hours].filter(Boolean).join(" · ")}
                      >
                        {[spot.address, spot.hours].filter(Boolean).join(" · ")}
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                        <ActionChip action={{ kind: "maps", label: "Directions", href: spot.maps }} color={oColor} />
                        {spot.website && (
                          <ActionChip action={{ kind: "link", label: "Website", href: spot.website }} color={oColor} />
                        )}
                        {spot.tel && (
                          <ActionChip action={{ kind: "tel", label: "Call", href: spot.tel }} color={oColor} />
                        )}
                        <span style={{ fontSize: 11, color: oColor, fontWeight: theme.weight.medium, alignSelf: "center", whiteSpace: "nowrap" }}>Open card →</span>
                      </div>
                      {note.trim().length > 0 && (
                        <div
                          style={{
                            fontSize: 12,
                            color: theme.text.secondary,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          Note: {note}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {ideas.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {bandHeading("Ideas & vibes", ideas.length)}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              borderRadius: theme.radius.lg,
              overflow: "hidden",
              border: `1px solid ${theme.border.default}`,
            }}
          >
            {ideas.map((item, idx) => {
              const surface = ownerSurface(item.addedBy, theme);
              const oColor = ownerColor(item.addedBy, theme);
              const note = notes[item.id] ?? "";
              const search =
                WELL_SEARCH[item.id] ??
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.title + " Miami FL")}`;
              return (
                <div
                  key={item.id}
                  onClick={() => onOpenItem(item)}
                  style={{
                    cursor: "pointer",
                    background: surface.columnBg,
                    borderTop: idx === 0 ? "none" : `1px solid ${theme.border.default}`,
                    padding: "8px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", minWidth: 0 }}>
                    <span style={{ fontSize: 13.5, fontWeight: theme.weight.semibold, color: theme.text.primary, whiteSpace: "nowrap" }}>
                      {item.title}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: theme.weight.semibold,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        color: oColor,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.tag}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        color: theme.text.secondary,
                        flex: "1 1 160px",
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={item.notes}
                    >
                      {note.trim().length > 0 ? `Note: ${note}` : item.notes}
                    </span>
                    <div style={{ display: "flex", gap: 6, marginLeft: "auto", flexShrink: 0 }}>
                      <ActionChip action={{ kind: "maps", label: "Search map", href: search }} color={oColor} />
                      <span style={{ fontSize: 11, color: oColor, fontWeight: theme.weight.medium, whiteSpace: "nowrap", alignSelf: "center" }}>Open card →</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function CollectionGrid({
  items,
  kind,
  notes,
  onOpenItem,
}: {
  items: CollectionItem[];
  kind: "well" | "restaurants" | "destinations";
  notes: Record<string, string>;
  onOpenItem: (item: CollectionItem) => void;
}) {
  const theme = useGrokTheme();

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
        gap: 10,
        width: "100%",
        minWidth: 0,
      }}
    >
      {items.map((item) => {
        const surface = ownerSurface(item.addedBy, theme);
        const oColor = ownerColor(item.addedBy, theme);
        const spots = kind === "well" ? (item.id === "well-018" ? FARINA_CANDIDATES : WELL_SPOTS[item.id] ?? []) : kind === "restaurants" && item.id === "rest-001" ? FARINA_CANDIDATES : [];
        const dest = kind === "destinations" ? DEST_META[item.id] : undefined;
        const search = kind === "well" ? WELL_SEARCH[item.id] : undefined;
        return (
          <div
            key={item.id}
            onClick={() => onOpenItem(item)}
            style={{
              cursor: "pointer",
              boxSizing: "border-box",
              width: "100%",
              minWidth: 0,
              background: surface.columnBg,
              border: `1px solid ${surface.columnBorder}`,
              borderRadius: theme.radius.lg,
              padding: "13px 15px",
              display: "flex",
              flexDirection: "column",
              gap: 7,
              overflowWrap: "anywhere",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: theme.weight.semibold,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: oColor,
                }}
              >
                {item.tag}
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontFamily: theme.font.mono,
                  fontSize: 10.5,
                  color: theme.text.tertiary,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: theme.radius.full,
                    background: oColor,
                  }}
                />
                {item.addedBy}
              </span>
            </div>
            <div
              style={{
                fontSize: 15,
                lineHeight: "1.3",
                fontWeight: theme.weight.semibold,
                color: theme.text.primary,
              }}
            >
              {item.title}
            </div>
            <div style={{ fontSize: 12.5, lineHeight: "1.4", color: theme.text.secondary }}>
              {item.notes}
            </div>

            {dest && (
              <>
                <FactRow
                  facts={[
                    { label: "Travel", value: dest.travel },
                    { label: "Season", value: dest.season },
                  ]}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <ActionChip action={{ kind: "maps", label: "Directions", href: dest.maps }} color={oColor} />
                  <ActionChip
                    action={{ kind: "copy", label: "Copy trip idea", copy: `${item.title} — ${dest.travel}. ${dest.season}.` }}
                    color={oColor}
                  />
                </div>
              </>
            )}

            {((kind === "restaurants" && item.id === "rest-001") || item.id === "well-018") && (
              <div style={{ fontSize: 12, lineHeight: 1.4, color: theme.text.secondary }}>
                Two candidate branches on the map — open the card to compare them.
              </div>
            )}
            {spots.length > 0 && kind !== "restaurants" && item.id !== "well-018" && (
              <div style={{ fontSize: 12, color: theme.text.secondary }}>{spots.map((s) => s.name).join(" · ")}</div>
            )}

            {search && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <ActionChip action={{ kind: "maps", label: "Search map", href: search }} color={oColor} />
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, color: theme.text.tertiary }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {(notes[item.id] ?? "").trim().length > 0 ? `Note: ${notes[item.id]}` : ""}
              </span>
              <span style={{ whiteSpace: "nowrap", color: oColor, fontWeight: theme.weight.medium }}>Open card →</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface PlaceFocus {
  key: string;
  title: string;
  owner: Owner;
  tag: string;
  description: string;
  photo?: string;
  photoAlt?: string;
  spots: PlaceSpot[];
  meta: FactChip[];
  actions: CardAction[];
  note?: string;
}

function wellSpotFocus(item: CollectionItem, spot: PlaceSpot): PlaceFocus {
  const actions: CardAction[] = [{ kind: "maps", label: "Directions", href: spot.maps }];
  if (spot.website) actions.push({ kind: "link", label: "Website", href: spot.website });
  if (spot.tel && spot.phone) actions.push({ kind: "tel", label: `Call ${spot.phone}`, href: spot.tel });
  if (spot.address) actions.push({ kind: "copy", label: "Copy address", copy: spot.address });
  return {
    key: `${item.id}:${spot.name}`,
    title: spot.name,
    owner: item.addedBy,
    tag: item.tag,
    description: `${item.title} — ${item.notes}`,
    photo: spot.photo,
    photoAlt: spot.photoAlt,
    spots: [],
    meta: [],
    actions,
  };
}

function collectionFocus(item: CollectionItem, kind: "well" | "restaurants" | "destinations"): PlaceFocus {
  const spots = kind === "well" ? (item.id === "well-018" ? FARINA_CANDIDATES : WELL_SPOTS[item.id] ?? []) : kind === "restaurants" && item.id === "rest-001" ? FARINA_CANDIDATES : [];
  const dest = kind === "destinations" ? DEST_META[item.id] : undefined;
  const search = kind === "well" ? WELL_SEARCH[item.id] : undefined;
  const actions: CardAction[] = [];
  if (dest) {
    actions.push({ kind: "maps", label: "Directions", href: dest.maps });
    actions.push({ kind: "copy", label: "Copy trip idea", copy: `${item.title} — ${dest.travel}. ${dest.season}.` });
  }
  if (search) actions.push({ kind: "maps", label: "Search map", href: search });
  if (!search && kind === "well" && spots.length === 0) {
    actions.push({ kind: "maps", label: "Search map", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.title + " Miami FL")}` });
  }
  return {
    key: item.id,
    title: item.title,
    owner: item.addedBy,
    tag: item.tag,
    description: item.notes,
    spots,
    meta: dest
      ? [
          { label: "Travel", value: dest.travel },
          { label: "Season", value: dest.season },
        ]
      : [],
    actions,
    note:
      kind === "restaurants" || item.id === "well-018"
        ? "No exact “Farina Breakfast” match confirmed in Miami. Two nearby candidates are listed below — confirm which branch Estefany meant."
        : undefined,
  };
}

function FocusShell({
  owner,
  onClose,
  children,
  label,
}: {
  owner: Owner;
  onClose: () => void;
  children: ReactNode;
  label: string;
}) {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;
  const isInline = viewportWidth < 1140;
  const surface = ownerSurface(owner, theme);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Desktop only: lock the page behind the floating modal.
  useEffect(() => {
    if (isInline) return;
    const body = document.body;
    const html = document.documentElement;
    const prevBody = body.style.overflow;
    const prevHtml = html.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, [isInline]);

  const rootRef = useRef<HTMLDivElement | null>(null);

  // Phone & iPad: hide the Page title/summary while the detail screen is open so the card starts at the very top.
  useEffect(() => {
    if (!isInline) return;
    const node = rootRef.current;
    if (!node) return;
    const hidden: Array<{ el: HTMLElement; prev: string }> = [];
    const margins: Array<{ el: HTMLElement; prev: string }> = [];
    let child: HTMLElement = node;
    while (child.parentElement && child.parentElement !== document.body) {
      const parent = child.parentElement;
      for (const sib of Array.from(parent.children)) {
        if (sib !== child && sib instanceof HTMLElement && (sib.tagName === "H1" || sib.tagName === "P")) {
          hidden.push({ el: sib, prev: sib.style.display });
          sib.style.display = "none";
        }
      }
      child = parent;
    }
    let anc: HTMLElement | null = node.parentElement;
    while (anc && anc !== document.body) {
      margins.push({ el: anc, prev: anc.style.marginTop });
      anc.style.marginTop = "0px";
      anc = anc.parentElement;
    }
    const prevNodeMargin = node.style.marginTop;
    const gap = node.getBoundingClientRect().top + window.scrollY;
    if (gap > 0) node.style.marginTop = String(-gap) + "px";
    return () => {
      for (const h of hidden) h.el.style.display = h.prev;
      for (const m of margins) m.el.style.marginTop = m.prev;
      node.style.marginTop = prevNodeMargin;
    };
  }, [isInline]);

  // Phone & iPad: in-flow detail screen (the app scrolls the full-height canvas from outside,
  // so a position:fixed overlay would be centered in the whole document).
  if (isInline) {
    return (
      <div
        ref={rootRef}
        role="dialog"
        aria-label={label}
        style={{
          boxSizing: "border-box",
          width: isMobile ? "calc(100% + 32px)" : "100%",
          maxWidth: isMobile ? "calc(100% + 32px)" : 740,
          margin: isMobile ? "0 -16px" : "0 auto",
          minWidth: 0,
          background: isMobile ? theme.bg.base : surface.columnBg,
          border: isMobile ? "none" : `1px solid ${surface.columnBorder}`,
          borderRadius: isMobile ? 0 : theme.radius.xl,
          overflowX: "clip",
          overflowWrap: "anywhere",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "32px 16px 16px",
        overflowY: "auto",
        overflowX: "hidden",
        overscrollBehavior: "contain",
        background: "rgba(10, 12, 16, 0.62)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
      }}
    >
      <div
        onClick={(e: MouseEvent<HTMLDivElement>) => e.stopPropagation()}
        style={{
          boxSizing: "border-box",
          width: "min(640px, calc(100% - 32px))",
          maxWidth: "100%",
          minWidth: 0,
          overflowWrap: "anywhere",
          background: theme.bg.base,
          border: `1px solid ${surface.cardBorder}`,
          borderRadius: theme.radius.xl,
          boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function BackButton({ onClose }: { onClose: () => void }) {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  if (viewportWidth >= 1140) return null;
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={onClose}
      style={{
        appearance: "none",
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        height: 32,
        padding: "0 10px 0 6px",
        borderRadius: theme.radius.full,
        border: `1px solid ${theme.border.default}`,
        background: theme.bg.base,
        color: theme.text.primary,
        fontSize: 13,
        fontWeight: theme.weight.medium,
        cursor: "pointer",
        flexShrink: 0,
        position: "relative",
      }}
    >
      <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>←</span>
      Back to list
    </button>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  const theme = useGrokTheme();
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClose}
      style={{
        appearance: "none",
        width: 30,
        height: 30,
        borderRadius: theme.radius.full,
        border: `1px solid ${theme.border.default}`,
        background: theme.bg.base,
        color: theme.text.primary,
        fontSize: 18,
        lineHeight: 1,
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      ×
    </button>
  );
}

function ModalSection({ title, children }: { title: string; children: ReactNode }) {
  const theme = useGrokTheme();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span
        style={{
          fontSize: 10.5,
          fontWeight: theme.weight.semibold,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: theme.text.tertiary,
        }}
      >
        {title}
      </span>
      {children}
    </div>
  );
}

function splitPrep(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  const isDigit = (ch: string) => ch >= "0" && ch <= "9";
  const isLower = (ch: string) => ch >= "a" && ch <= "z";
  const push = () => {
    let t = cur.trim();
    if (t.endsWith(".")) t = t.slice(0, -1).trim();
    const low = t.toLowerCase();
    if (low.startsWith("and ")) t = t.slice(4);
    else if (low.startsWith("or ")) t = t.slice(3);
    if (t) out.push(t);
    cur = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && ch === ";") {
      push();
      continue;
    }
    const abbrev = ch === "." && i >= 2 && text[i - 2] === "." && text[i - 1] >= "A" && text[i - 1] <= "Z";
    if (depth === 0 && ch === "." && !abbrev && (i + 1 === text.length || text[i + 1] === " ")) {
      push();
      continue;
    }
    if (depth === 0 && ch === ",") {
      let j = i + 1;
      while (text[j] === " ") j++;
      const rest = text.slice(j);
      const skip = rest.startsWith("and ") ? 4 : rest.startsWith("or ") ? 3 : 0;
      const next = rest[skip] ?? "";
      const numeric = isDigit(text[i - 1] ?? "") && isDigit(rest[0] ?? "");
      if (!numeric && isLower(next) && j > i + 1) {
        push();
        i = j + skip - 1;
        continue;
      }
    }
    cur += ch;
  }
  push();
  return out;
}

function prepSteps(task: TaskItem): string[] {
  const steps = splitPrep(task.prep);
  for (const f of factsFor(task.id) ?? []) steps.push(`${f.label}: ${f.value}`);
  return steps;
}

type StepKind = "bot-done" | "you" | "bot-can-help";

interface PlaybookStep {
  text: string;
  owner: StepKind;
  botPrompt?: string;
}

const TASK_STEPS: Record<string, PlaybookStep[]> = {
  "item-001": [
    { text: "Pulled the Datatech workflow options: #60 order entry vs #57–59 RFQ/quote assembly", owner: "bot-done" },
    { text: "Listed the agenda points: workflow choice, baseline metric, hold commercial pricing", owner: "bot-done" },
    { text: "Confirm whether the Mon Dec 28 FaceTime happened; if not, reschedule with Jose.", owner: "you" },
    { text: "Lock the Datatech workflow choice and agree on the baseline metric", owner: "you" },
    { text: "Hold commercial pricing until it is settled with Jose", owner: "you" },
    { text: "Draft a follow-up email after the Shah FaceTime", owner: "bot-can-help", botPrompt: "the_list: draft a follow-up email after the Shah FaceTime" },
  ],
  "item-013": [
    { text: "Added Milk, Eggs, Eggnog, Butter, and Red sazón to Store List → Grocery with checkboxes", owner: "bot-done" },
    { text: "Linked nearest Publix directions and one-tap copy list", owner: "bot-done" },
    { text: "Stop by Publix and check off all 5 items in the Store List", owner: "you" },
    { text: "Add more items to the Publix run or check store hours", owner: "bot-can-help", botPrompt: "the_list_e2: add more items to our Publix Store List" },
  ],
  "item-003": [
    { text: "Confirmed Nav is already active (Nov 2026)", owner: "bot-done" },
    { text: "Found the free D&B DUNS request link and flagged the $229 rush upsell to skip", owner: "bot-done" },
    { text: "Check Nav for an existing DUNS number", owner: "you" },
    { text: "If missing, submit the free D&B request with the legal LLC name, FL address, founding year 2026, and phone", owner: "you" },
    { text: "Have Studio Ops Desk track the DUNS request (up to 30 business days)", owner: "bot-can-help", botPrompt: "the_list: wake Studio Ops Desk to track the free D&B DUNS request and remind me to check Nav" },
  ],
  "item-012": [
    { text: "Compared 5 business banks: Chase, Wells Fargo, Relay, Mercury, U.S. Bank", owner: "bot-done" },
    { text: "Found the U.S. Bank Business Essentials $400 bonus through Jan 13, 2027", owner: "bot-done" },
    { text: "Listed the documents to bring: FL LLC Articles, EIN letter (CP 575), Operating Agreement, ID", owner: "bot-done" },
    { text: "Pick 1 branch bank with Zelle (Chase or Wells Fargo) + 1 free online hub (Relay or Mercury)", owner: "you" },
    { text: "Open the accounts and fund the branch account", owner: "you" },
    { text: "Prep the business bank opening packet", owner: "bot-can-help", botPrompt: "the_list: wake Studio Ops Desk to prep my business bank opening packet" },
  ],
  "item-002": [
    { text: "Pulled the 2017 RAV4 VIN 2T3BFREV7HW638849 and plate MS 6LFA485", owner: "bot-done" },
    { text: "Noted Progressive $139.16 due Dec 30 and the Miami location at 680 NE 64th St", owner: "bot-done" },
    { text: "Confirm it's still the 2017 RAV4 and snap the door-jamb tire size and current mileage", owner: "you" },
    { text: "Approve and book the shop you prefer", owner: "you" },
    { text: "Pull 3 Miami oil change and tire quotes and log them with Handyman", owner: "bot-can-help", botPrompt: "the_list: pull 3 Miami oil change & tire quotes for my 2017 RAV4 and log with Handyman" },
  ],
  "item-011": [
    { text: "Pulled Tesla Design District hours (Mon–Sat 11 AM–8 PM, Sun 12–6 PM), phone, and address", owner: "bot-done" },
    { text: "Found 2 backups: Coral Gables and Aventura", owner: "bot-done" },
    { text: "Book a 30-min demo drive at Tesla Miami Design District", owner: "you" },
    { text: "Bring your driver's license (21+) and arrive 10 min early", owner: "you" },
    { text: "Find open demo drive times this week", owner: "bot-can-help", botPrompt: "the_list: find open Cybertruck demo drive times at Tesla Miami Design District and the two backups" },
  ],
  "item-004": [
    { text: "Pulled the Sunbiz filing checklist and the $125 fee", owner: "bot-done" },
    { text: "Pick the LLC name and check availability on Sunbiz", owner: "you" },
    { text: "Choose the FL registered agent and confirm the business bucket", owner: "you" },
    { text: "File on Sunbiz and pay the $125 fee", owner: "you" },
    { text: "Check name availability and prep the Sunbiz filing details", owner: "bot-can-help", botPrompt: "the_list: check Sunbiz name availability for my Florida LLC name ideas and prep the filing details" },
  ],
  "item-005": [
    { text: "Confirmed the IRS EIN application is free online, Mon–Fri 7 AM–10 PM ET", owner: "bot-done" },
    { text: "Listed what it needs: approved legal LLC name, responsible party SSN/ITIN, FL business address", owner: "bot-done" },
    { text: "Wait for the Florida LLC approval", owner: "you" },
    { text: "Apply for the EIN on irs.gov and save the PDF", owner: "you" },
    { text: "Prep the EIN application answers", owner: "bot-can-help", botPrompt: "the_list: prep the IRS EIN application answers for Estefany's new LLC" },
  ],
  "item-006": [
    { text: "Set up a bill note template: bill / amount / due date / paid?", owner: "bot-done" },
    { text: "Review tomorrow morning's personal bills and payments", owner: "you" },
    { text: "Pay each bill and mark it paid", owner: "you" },
    { text: "Track the bills and due dates you drop in chat", owner: "bot-can-help", botPrompt: "the_list: list my personal bills and due dates and flag anything due this week" },
  ],
  "item-007": [
    { text: "Found the USPS PO Box page", owner: "bot-done" },
    { text: "Confirm the exact wording from the voice call ('free text, peel box' → PO box?)", owner: "you" },
    { text: "Pick a box size and term, then reserve it", owner: "you" },
    { text: "Check nearest USPS PO Box sizes and rates", owner: "bot-can-help", botPrompt: "the_list: check nearest USPS PO Box sizes & rates" },
  ],
  "item-008": [
    { text: "Mapped the setup order: FL LLC filed, EIN issued, business checking, payment and bookkeeping stack", owner: "bot-done" },
    { text: "Confirm which of the 6 business buckets it belongs to", owner: "you" },
    { text: "Open business checking once the LLC and EIN are approved", owner: "you" },
    { text: "Compare payment and bookkeeping options", owner: "bot-can-help", botPrompt: "the_list: compare payment and bookkeeping options for the new business" },
  ],
  "item-009": [
    { text: "Drafted a priority room reset checklist: kitchen, dishes, laundry, floors, trash, surfaces", owner: "bot-done" },
    { text: "Decide: schedule a cleaner or run a priority room reset by Thu Dec 31", owner: "you" },
    { text: "Pull local Miami cleaner options", owner: "bot-can-help", botPrompt: "the_list: pull local Miami cleaner options with prices and availability" },
  ],
  "item-010": [
    { text: "Drafted a booking text template", owner: "bot-done" },
    { text: "Pick the target day/time window and stylist or salon", owner: "you" },
    { text: "Book the appointment", owner: "you" },
    { text: "Find salons nearby and check hours", owner: "bot-can-help", botPrompt: "the_list: find hair salons near me with hours and booking options" },
  ],
  "item-015": [
    { text: "Checked Google Calendar for Mon Dec 28: no Jose or 2027 roadmap event", owner: "bot-done" },
    { text: "Checked Gmail for Jose and 2027 roadmap: no agenda email found", owner: "bot-done" },
    { text: "Confirm the meeting time and how you're meeting Jose", owner: "you" },
    { text: "Go over the 2027 roadmap with Jose", owner: "you" },
    { text: "Draft a 2027 roadmap outline or capture notes after the meeting", owner: "bot-can-help", botPrompt: "the_list_e2: help me prep for my 2027 roadmap meeting with Jose on Tue Dec 29" },
  ],
  "item-016": [
    { text: "Sent the Rent.com viewing inquiry and TurboTenant pre-screener for 2431 N 59th Terrace, Hollywood", owner: "bot-done" },
    { text: "Sent the Coldwell Banker in-person showing request for 1287 NW 31st Way, Lauderhill", owner: "bot-done" },
    { text: "Replaced off-market 1270 SW 7th Ave with 1212 SW 46th Terrace, Deerfield Beach, and submitted the Progress Find Out More inquiry", owner: "bot-done" },
    { text: "Wait for callbacks or emails on 2431 Hollywood, 1287 Lauderhill, and 1212 Deerfield Beach", owner: "you" },
    { text: "Call if there is no reply by Tue Dec 29 noon", owner: "you" },
    { text: "When a viewing time is locked, add it to the calendar", owner: "bot-can-help", botPrompt: "the_list_e2: a rental viewing time is locked — add it to the calendar and update house hunting" },
  ],
  "item-017": [
    { text: "Decoded the VIN: 2017 Toyota RAV4 LE AWD, factory tire size 225/65R17 102H", owner: "bot-done" },
    { text: "Compared Dec 29 prices for 4 tires at Sam's Club, BJ's, Costco, Walmart, Discount Tire, and Tire Rack", owner: "bot-done" },
    { text: "Check the tire size on the driver's door-jamb sticker and current sidewalls", owner: "you" },
    { text: "Ask Sam's Club Doral (305-463-9384) for an out-the-door quote on 4 Michelin Defender2", owner: "you" },
    { text: "Get local out-the-door quotes from BJ's, Discount Tire, and Walmart, including all fees", owner: "bot-can-help", botPrompt: "the_list_e2: compare local out-the-door quotes for 4 RAV4 tires across Sam's Club, BJ's, Discount Tire, and Walmart" },
    { text: "Choose the tires before BJ's deals end Thu Dec 31", owner: "you" },
    { text: "Buy the 4 tires and book installation after you approve", owner: "you" },
  ],
};

const TASK_HELP: Record<string, string> = {
  "item-001": "the_list: help me prep for the Shah FaceTime on Keystone — agenda, workflow choice, and a follow-up draft",
  "item-003": "the_list: help me get the DUNS number and check Nav",
  "item-012": "the_list: help me choose and open business bank accounts",
  "item-002": "the_list: help me finish the RAV4 oil change and tires",
  "item-011": "the_list: help me book a Cybertruck demo drive in Miami",
  "item-004": "the_list: help Estefany file the Florida LLC on Sunbiz",
  "item-005": "the_list: help Estefany get the new EIN",
  "item-006": "the_list: help Estefany review and clear personal payments",
  "item-007": "the_list: help Estefany sort out the PO box",
  "item-008": "the_list: help Estefany set up the business after the LLC and EIN",
  "item-009": "the_list: help Estefany plan housekeeping — cleaner options or a room reset checklist",
  "item-010": "the_list: help Estefany book a hair appointment",
  "item-013": "the_list_e2: help with our Publix grocery run (milk, eggs, eggnog, butter, red sazón)",
  "item-015": "the_list_e2: help me prep for my 2027 roadmap meeting with Jose on Tue Dec 29",
  "item-016": "the_list_e2: help us follow up on the 3 rental inquiries — 2431 Hollywood, 1287 Lauderhill, and 1212 Deerfield Beach",
  "item-017": "the_list_e2: help us compare prices and choose 4 new tires for the 2017 Toyota RAV4, including Sam's Club, Discount Tire, BJ's, and Walmart",
};

function placeSteps(place: PlaceFocus): PlaybookStep[] {
  const t = place.title;
  if (place.key.startsWith("dest-")) {
    return [
      { text: "Pulled travel time and best season", owner: "bot-done" },
      { text: "Pick travel dates and who is going", owner: "you" },
      { text: "Approve and book flights and stays", owner: "you" },
      { text: "Plan a weekend itinerary with live flights and stays", owner: "bot-can-help", botPrompt: `the_list: plan a weekend itinerary with live flights and stays for ${t}` },
    ];
  }
  if (place.key.startsWith("rest-") || place.key === "well-018") {
    return [
      { text: "Found two candidate branches: Farina E Cuore (Kendall) and Farina (Doral)", owner: "bot-done" },
      { text: "Confirm which Farina branch you meant", owner: "you" },
      { text: "Pick a date and book or walk in", owner: "you" },
      { text: "Check hours, menu, and reservation options", owner: "bot-can-help", botPrompt: "the_list: check hours, menu, and reservation options for Farina Breakfast" },
    ];
  }
  if (place.photo) {
    return [
      { text: "Verified the address, hours, and map pin, and added a photo", owner: "bot-done" },
      { text: "Pick a day and time to go", owner: "you" },
      { text: "Buy tickets or reserve if needed", owner: "you" },
      { text: "Plan a half-day visit with nearby lunch", owner: "bot-can-help", botPrompt: `the_list: plan a half-day visit to ${t} with nearby lunch` },
    ];
  }
  return [
    { text: "Saved the idea and a map search", owner: "bot-done" },
    { text: "Pick a specific place and a day", owner: "you" },
    { text: "Find the best options nearby", owner: "bot-can-help", botPrompt: `the_list: find the best ${t} options near Miami with hours and links` },
  ];
}

function placeHelp(place: PlaceFocus): string {
  const t = place.title;
  if (place.key.startsWith("dest-")) return `the_list: plan a weekend itinerary with live flights and stays for ${t}`;
  if (place.key.startsWith("rest-") || place.key === "well-018") return "the_list: check hours, menu, and reservation options for Farina Breakfast";
  if (place.photo) return `the_list: plan a half-day visit to ${t} with nearby lunch`;
  return `the_list: find the best ${t} options near Miami with hours and links`;
}

function CopyPromptButton({ prompt, label, color, prominent }: { prompt: string; label: string; color: string; prominent?: boolean }) {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;
  const [state, setState] = useState<"idle" | "copied" | "open">("idle");

  const onCopy = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    copyToClipboard(prompt).then((ok) => {
      setState(ok ? "copied" : "open");
      if (ok) {
        setTimeout(() => {
          setState((prev) => (prev === "copied" ? "open" : prev));
        }, 2200);
      }
    });
  };

  return (
    <div
      onClick={(e: MouseEvent<HTMLDivElement>) => e.stopPropagation()}
      style={{ display: "flex", flexDirection: "column", alignItems: isMobile ? "stretch" : prominent ? "flex-end" : "flex-start", gap: 6, maxWidth: "100%", width: isMobile ? "100%" : undefined, minWidth: 0 }}
    >
      <button
        type="button"
        onClick={onCopy}
        title={prompt}
        style={{
          appearance: "none",
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: prominent ? "8px 14px" : "3px 9px",
          borderRadius: theme.radius.full,
          border: `1px solid ${state !== "idle" ? color : prominent ? color : theme.border.default}`,
          background: prominent && state !== "copied" ? color : theme.bg.base,
          color: prominent && state !== "copied" ? "#ffffff" : theme.text.primary,
          fontSize: prominent ? 13 : 11.5,
          fontWeight: prominent ? theme.weight.semibold : theme.weight.medium,
          cursor: "pointer",
          whiteSpace: isMobile ? "normal" : "nowrap",
          justifyContent: "center",
          width: isMobile ? "100%" : undefined,
          boxSizing: "border-box",
        }}
      >
        {state === "copied" ? "Copied — paste in chat ✓" : state === "open" ? "Copy again" : label}
      </button>

      {state !== "idle" && (
        <div
          style={{
            boxSizing: "border-box",
            width: "100%",
            maxWidth: 520,
            padding: "8px 10px",
            borderRadius: theme.radius.md,
            border: `1px solid ${color}55`,
            background: theme.bg.elevated,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 10.5, fontWeight: theme.weight.semibold, color }}>
              {state === "copied" ? "Copied to clipboard — paste into chat below" : "Select & copy (⌘C), then paste into chat below"}
            </span>
            <button
              type="button"
              onClick={() => setState("idle")}
              style={{
                appearance: "none",
                border: "none",
                background: "transparent",
                color: theme.text.tertiary,
                fontSize: 13,
                cursor: "pointer",
                padding: 0,
              }}
            >
              ×
            </button>
          </div>
          <code
            style={{
              fontFamily: theme.font.mono,
              fontSize: 11.5,
              lineHeight: 1.4,
              color: theme.text.primary,
              userSelect: "all",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {prompt}
          </code>
        </div>
      )}
    </div>
  );
}

function Playbook({
  steps,
  idPrefix,
  color,
  checks,
  onToggleCheck,
  clearedSteps,
  onClearSteps,
}: {
  steps: PlaybookStep[];
  idPrefix: string;
  color: string;
  checks: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
  clearedSteps: Record<string, string>;
  onClearSteps: (keys: string[]) => void;
}) {
  const theme = useGrokTheme();
  const done = steps.filter((s, i) => s.owner === "bot-done" || !!checks[playbookKey(steps, idPrefix, i)]).length;
  const clearable: string[] = [];
  steps.forEach((s, i) => {
    const key = playbookKey(steps, idPrefix, i);
    if (s.owner !== "bot-done" && !!checks[key] && !hasSaved(clearedSteps, key)) clearable.push(key);
  });
  return (
    <ModalSection title={`Step-by-step playbook · ${done}/${steps.length}`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {steps.map((step, i) => {
          const key = playbookKey(steps, idPrefix, i);
          if (hasSaved(clearedSteps, key)) return null;
          const botDone = step.owner === "bot-done";
          const on = botDone || !!checks[key];
          return (
            <div key={key} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "6px 4px" }}>
              <button
                type="button"
                disabled={botDone}
                aria-label={step.text}
                onClick={() => {
                  if (!botDone) onToggleCheck(key);
                }}
                style={{
                  appearance: "none",
                  width: 18,
                  height: 18,
                  marginTop: 1,
                  flexShrink: 0,
                  borderRadius: 5,
                  border: `1.5px solid ${on ? color : theme.border.default}`,
                  background: on ? color : "transparent",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
                  fontSize: 12,
                  cursor: botDone ? "default" : "pointer",
                  padding: 0,
                  opacity: botDone ? 0.75 : 1,
                }}
              >
                {on ? "✓" : ""}
              </button>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, minWidth: 0, flex: 1 }}>
                <span style={{ fontSize: 13.5, lineHeight: 1.4, color: on ? theme.text.tertiary : theme.text.primary, textDecoration: on && !botDone ? "line-through" : "none" }}>
                  {step.text}
                </span>
                {botDone && (
                  <span style={{ fontSize: 10.5, color: theme.text.tertiary, border: `1px solid ${theme.border.default}`, borderRadius: theme.radius.full, padding: "1px 7px", whiteSpace: "nowrap" }}>
                    Done by the_list_e2
                  </span>
                )}
                {step.owner === "bot-can-help" && step.botPrompt && (
                  <CopyPromptButton prompt={step.botPrompt} label="Ask the_list_e2" color={color} />
                )}
              </div>
            </div>
          );
        })}
        {clearable.length > 0 && (
          <button
            type="button"
            onClick={() => onClearSteps(clearable)}
            style={{
              appearance: "none",
              alignSelf: "flex-start",
              marginTop: 8,
              minHeight: 40,
              padding: "8px 12px",
              border: "1px solid " + theme.border.strong,
              borderRadius: theme.radius.md,
              background: theme.bg.base,
              color: theme.text.primary,
              fontSize: 13,
              fontWeight: theme.weight.semibold,
              cursor: "pointer",
            }}
          >
            Clear checked steps ({clearable.length})
          </button>
        )}
      </div>
    </ModalSection>
  );
}

function TaskFocusModal({
  task,
  status,
  priority,
  onClose,
  onSetStatus,
  onSetPriority,
  onToggleDone,
  note,
  onNote,
  checks,
  onToggleCheck,
  clearedSteps,
  onClearSteps,
}: {
  clearedSteps: Record<string, string>;
  onClearSteps: (keys: string[]) => void;
  task: TaskItem;
  status: TaskStatus;
  priority: Priority;
  onClose: () => void;
  onSetStatus: (id: string, status: TaskStatus) => void;
  onSetPriority: (id: string, priority: Priority) => void;
  onToggleDone: (id: string) => void;
  note: string;
  onNote: (id: string, value: string) => void;
  checks: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
}) {
  const theme = useGrokTheme();
  const oColor = ownerColor(task.owner, theme);
  const surface = ownerSurface(task.owner, theme);
  const isDone = status === "Done";
  const steps = stepsFor(task.id) ?? [];
  const actions = actionsFor(task.id) ?? [];
  const links = actions.filter((a) => a.kind === "link" || a.kind === "maps");
  const calls = actions.filter((a) => a.kind === "tel");
  const copies = actions.filter((a) => a.kind === "copy");

  return (
    <FocusShell owner={task.owner} onClose={onClose} label={task.title}>
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 2,
          background: theme.bg.base,
          borderBottom: `1px solid ${surface.cardBorder}`,
          padding: "14px 18px",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: surface.cardBg, pointerEvents: "none" }} />
        <BackButton onClose={onClose} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1, position: "relative" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: theme.weight.semibold, letterSpacing: "0.06em", textTransform: "uppercase", color: oColor }}>
              <span style={{ width: 8, height: 8, borderRadius: theme.radius.full, background: oColor }} />
              {task.owner}
            </span>
            <span style={{ fontSize: 11, fontWeight: theme.weight.semibold, letterSpacing: "0.06em", textTransform: "uppercase", color: theme.text.tertiary }}>
              {task.category}
            </span>
            {task.dueLabel && (
              <span style={{ fontFamily: theme.font.mono, fontSize: 11, color: theme.text.secondary }}>{task.dueLabel}</span>
            )}
            {task.delegatedTo && (
              <span style={{ fontSize: 11, color: theme.text.secondary }}>→ {task.delegatedTo}</span>
            )}
          </div>
          <div style={{ fontSize: 22, lineHeight: 1.25, fontWeight: theme.weight.semibold, color: theme.text.primary, textDecoration: isDone ? "line-through" : "none" }}>
            {task.title}
          </div>
        </div>
        <div style={{ position: "relative" }}>
          <CloseButton onClose={onClose} />
        </div>
      </div>

      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 4, padding: 3, borderRadius: theme.radius.full, border: `1px solid ${theme.border.default}` }}>
            {PRIORITY_CYCLE.map((p) => {
              const on = p === priority;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSetPriority(task.id, p)}
                  style={{
                    appearance: "none",
                    padding: "5px 10px",
                    borderRadius: theme.radius.full,
                    border: "none",
                    background: on ? oColor : "transparent",
                    color: on ? "#ffffff" : theme.text.secondary,
                    fontFamily: theme.font.mono,
                    fontSize: 11.5,
                    fontWeight: theme.weight.semibold,
                    cursor: "pointer",
                  }}
                >
                  {priorityMeta(p).label}
                </button>
              );
            })}
          </div>
          <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 4, padding: 3, borderRadius: theme.radius.full, border: `1px solid ${theme.border.default}` }}>
            {STATUS_CYCLE.map((s) => {
              const on = s === status;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSetStatus(task.id, s)}
                  style={{
                    appearance: "none",
                    padding: "5px 11px",
                    borderRadius: theme.radius.full,
                    border: "none",
                    background: on ? oColor : "transparent",
                    color: on ? "#ffffff" : theme.text.secondary,
                    fontSize: 12,
                    fontWeight: theme.weight.medium,
                    cursor: "pointer",
                  }}
                >
                  {s}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onToggleDone(task.id)}
            style={{
              appearance: "none",
              marginLeft: "auto",
              padding: "7px 14px",
              borderRadius: theme.radius.full,
              border: `1px solid ${oColor}`,
              background: isDone ? "transparent" : oColor,
              color: isDone ? theme.text.primary : "#ffffff",
              fontSize: 13,
              fontWeight: theme.weight.semibold,
              cursor: "pointer",
            }}
          >
            {isDone ? "Reopen" : "Mark Done"}
          </button>
        </div>

        <div
          style={{
            background: surface.columnBg,
            border: `1px solid ${surface.columnBorder}`,
            borderRadius: theme.radius.lg,
            padding: "12px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <span style={{ fontSize: 10.5, fontWeight: theme.weight.semibold, letterSpacing: "0.08em", textTransform: "uppercase", color: oColor }}>Next move</span>
          <span style={{ fontSize: 14.5, lineHeight: 1.45, color: theme.text.primary }}>{task.nextMove}</span>
        </div>

        {factsFor(task.id).length > 0 && <FactRow facts={factsFor(task.id)} />}

        {steps.length > 0 && (
          <Playbook steps={steps} idPrefix={task.id} color={oColor} checks={checks} onToggleCheck={onToggleCheck} clearedSteps={clearedSteps} onClearSteps={onClearSteps} />
        )}

        {actions.length > 0 && (
          <ModalSection title="Action toolkit">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {links.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {links.map((a) => (
                    <ActionChip key={a.label} action={a} color={oColor} />
                  ))}
                </div>
              )}
              {calls.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {calls.map((a) => (
                    <ActionChip key={a.label} action={a} color={oColor} />
                  ))}
                </div>
              )}
              {copies.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {copies.map((a) => (
                    <ActionChip key={a.label} action={a} color={oColor} />
                  ))}
                </div>
              )}
            </div>
          </ModalSection>
        )}

        <ModalSection title="Quick notes">
          <QuickNote id={task.id} value={note} onNote={onNote} placeholder="Quick note for this task…" />
        </ModalSection>

        <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 4, borderTop: `1px solid ${theme.border.default}` }}>
          <CopyPromptButton
            prompt={helpFor(task.id) ?? `the_list_e2: help me with ${task.title}`}
            label="Ask the_list_e2 to help with this card"
            color={oColor}
            prominent
          />
        </div>
      </div>
    </FocusShell>
  );
}

function PlaceFocusModal({
  place,
  onClose,
  note,
  onNote,
  checks,
  onToggleCheck,
  clearedSteps,
  onClearSteps,
}: {
  clearedSteps: Record<string, string>;
  onClearSteps: (keys: string[]) => void;
  place: PlaceFocus;
  onClose: () => void;
  note: string;
  onNote: (id: string, value: string) => void;
  checks: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
}) {
  const theme = useGrokTheme();
  const oColor = ownerColor(place.owner, theme);
  const surface = ownerSurface(place.owner, theme);
  return (
    <FocusShell owner={place.owner} onClose={onClose} label={place.title}>
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 2,
          background: theme.bg.base,
          borderBottom: `1px solid ${surface.cardBorder}`,
          padding: "14px 18px",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: surface.cardBg, pointerEvents: "none" }} />
        <BackButton onClose={onClose} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1, position: "relative" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: theme.weight.semibold, letterSpacing: "0.06em", textTransform: "uppercase", color: oColor }}>
              <span style={{ width: 8, height: 8, borderRadius: theme.radius.full, background: oColor }} />
              {place.owner}
            </span>
            <span style={{ fontSize: 11, fontWeight: theme.weight.semibold, letterSpacing: "0.06em", textTransform: "uppercase", color: theme.text.tertiary }}>{place.tag}</span>
          </div>
          <div style={{ fontSize: 22, lineHeight: 1.25, fontWeight: theme.weight.semibold, color: theme.text.primary }}>{place.title}</div>
        </div>
        <div style={{ position: "relative" }}>
          <CloseButton onClose={onClose} />
        </div>
      </div>
      {place.photo && (
        <div style={{ width: "100%", maxHeight: 280, overflow: "hidden", lineHeight: 0 }}>
          <Image src={place.photo} alt={place.photoAlt ?? place.title} fit="cover" height={260} />
        </div>
      )}
      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
        {place.meta.length > 0 && <FactRow facts={place.meta} />}
        {place.description && (
          <div style={{ fontSize: 14, lineHeight: 1.5, color: theme.text.secondary }}>{place.description}</div>
        )}
        {place.note && <div style={{ fontSize: 13, lineHeight: 1.45, color: theme.text.secondary }}>{place.note}</div>}
        {place.actions.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {place.actions.map((a) => (
              <ActionChip key={a.label} action={a} color={oColor} />
            ))}
          </div>
        )}
        {place.spots.map((spot) => (
          <div
            key={spot.name}
            style={{
              border: `1px solid ${surface.columnBorder}`,
              background: surface.columnBg,
              borderRadius: theme.radius.lg,
              padding: 12,
            }}
          >
            <SpotBlock spot={spot} color={oColor} />
          </div>
        ))}
        <Playbook steps={placeSteps(place)} idPrefix={place.key} color={oColor} checks={checks} onToggleCheck={onToggleCheck} clearedSteps={clearedSteps} onClearSteps={onClearSteps} />
        <ModalSection title="Quick notes">
          <QuickNote id={place.key} value={note} onNote={onNote} placeholder="Quick note — impressions, dates, ideas…" />
        </ModalSection>
        <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 4, borderTop: `1px solid ${theme.border.default}` }}>
          <CopyPromptButton prompt={placeHelp(place)} label="Ask the_list_e2 to help with this card" color={oColor} prominent />
        </div>
      </div>
    </FocusShell>
  );
}

function GrocerySidebar({
  items,
  onAdd,
  onToggle,
  onRemove,
  leavingIds,
}: {
  items: GroceryItem[];
  onAdd: (label: string, bucket: StoreBucket) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  leavingIds?: Record<string, boolean>;
}) {
  const theme = useGrokTheme();
  const [draft, setDraft] = useState<string>("");
  const [bucket, setBucket] = useState<StoreBucket>("Grocery");
  const [copied, setCopied] = useState<boolean>(false);
  const cOrange = theme.dataviz.categorical[0];
  const cGreen = theme.dataviz.categorical[1];

  const remaining = items.filter((i) => !i.done).length;

  const submit = () => {
    const clean = draft.trim();
    if (!clean) return;
    onAdd(clean, bucket);
    setDraft("");
  };

  const copyUnchecked = () => {
    const sections = STORE_BUCKETS.map((b) => {
      const open = items.filter((i) => i.bucket === b.id && !i.done);
      if (open.length === 0) return "";
      return `${b.id}:\n${open.map((i) => `- ${i.label}`).join("\n")}`;
    }).filter(Boolean);
    if (sections.length === 0) return;
    copyToClipboard(sections.join("\n\n")).then((ok) => {
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    });
  };

  return (
    <aside
      style={{
        boxSizing: "border-box",
        flex: "1 1 240px",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          background: theme.bg.elevated,
          border: `1px solid ${theme.border.default}`,
          borderRadius: theme.radius.lg,
          padding: "14px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: theme.weight.semibold,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: cGreen,
            }}
          >
            Store List
          </span>
          <span
            style={{
              fontFamily: theme.font.mono,
              fontSize: 11,
              fontWeight: theme.weight.semibold,
              color: remaining > 0 ? theme.text.primary : theme.text.tertiary,
            }}
          >
            {remaining} left
          </span>
        </div>

        <div style={{ display: "flex", gap: 4, width: "100%" }}>
          {STORE_BUCKETS.map((b) => {
            const active = bucket === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucket(b.id)}
                style={{
                  appearance: "none",
                  cursor: "pointer",
                  flex: 1,
                  padding: "5px 4px",
                  borderRadius: theme.radius.md,
                  border: `1px solid ${active ? cOrange : theme.border.default}`,
                  background: active ? theme.bg.base : "transparent",
                  color: active ? cOrange : theme.text.secondary,
                  fontSize: 11,
                  fontWeight: active ? theme.weight.semibold : theme.weight.medium,
                  whiteSpace: "nowrap",
                }}
              >
                {b.short}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 6, width: "100%", minWidth: 0 }}>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Add to ${bucket}...`}
            aria-label={`Add item to ${bucket}`}
            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
            }}
            style={{
              boxSizing: "border-box",
              flex: 1,
              minWidth: 0,
              padding: "7px 10px",
              borderRadius: theme.radius.md,
              border: `1px solid ${theme.border.default}`,
              background: theme.bg.base,
              color: theme.text.primary,
              fontSize: 12.5,
              outline: "none",
            }}
          />
          <button
            type="button"
            onClick={submit}
            aria-label="Add item"
            style={{
              appearance: "none",
              cursor: "pointer",
              padding: "0 11px",
              borderRadius: theme.radius.md,
              border: `1px solid ${cOrange}`,
              background: cOrange,
              color: "#ffffff",
              fontSize: 15,
              fontWeight: theme.weight.semibold,
              lineHeight: 1,
              flexShrink: 0,
            }}
          >
            +
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {STORE_BUCKETS.map((b) => {
            const matchingItems = items.filter((i) => i.bucket === b.id);
            const bucketItems = [...matchingItems.filter((i) => !i.done), ...matchingItems.filter((i) => i.done)];
            const bucketOpen = bucketItems.filter((i) => !i.done).length;
            return (
              <div
                key={b.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 5,
                  paddingTop: 8,
                  borderTop: `1px solid ${theme.border.default}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 12, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
                      {b.id}
                    </span>
                    <span style={{ fontSize: 10.5, color: theme.text.tertiary }}>{b.hint}</span>
                  </div>
                  <span style={{ fontFamily: theme.font.mono, fontSize: 10.5, color: theme.text.tertiary, flexShrink: 0 }}>
                    {bucketOpen}
                  </span>
                </div>

                {bucketItems.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 2 }}>
                    {bucketItems.map((item) => (
                      <div
                        key={item.id}
                        className={leavingIds?.[item.id] ? "list-clear-out" : undefined}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 8,
                          padding: "5px 8px",
                          borderRadius: theme.radius.md,
                          background: theme.bg.base,
                          border: `1px solid ${theme.border.default}`,
                          opacity: item.done ? 0.55 : 1,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onToggle(item.id)}
                          aria-label={item.done ? `Uncheck ${item.label}` : `Check off ${item.label}`}
                          style={{
                            appearance: "none",
                            cursor: "pointer",
                            width: 22,
                            height: 22,
                            marginTop: 1,
                            flexShrink: 0,
                            borderRadius: 4,
                            border: `1.5px solid ${item.done ? cGreen : theme.border.strong}`,
                            background: item.done ? cGreen : "transparent",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "#ffffff",
                            fontSize: 11,
                            padding: 0,
                          }}
                        >
                          {item.done ? "✓" : ""}
                        </button>
                        <span
                          onClick={() => onToggle(item.id)}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            fontSize: 12.5,
                            lineHeight: 1.35,
                            color: theme.text.primary,
                            textDecoration: item.done ? "line-through" : "none",
                            cursor: "pointer",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {item.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.label}`}
                          style={{
                            appearance: "none",
                            border: "none",
                            background: "transparent",
                            color: theme.text.tertiary,
                            fontSize: 14,
                            lineHeight: 1,
                            cursor: "pointer",
                            padding: "0 2px",
                            flexShrink: 0,
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {remaining > 0 && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 6, borderTop: `1px solid ${theme.border.default}` }}>
            <button
              type="button"
              onClick={copyUnchecked}
              style={{
                appearance: "none",
                border: "none",
                background: "transparent",
                color: copied ? cGreen : theme.text.secondary,
                fontSize: 11.5,
                fontWeight: theme.weight.medium,
                cursor: "pointer",
                padding: 0,
              }}
            >
              {copied ? "Copied ✓" : "Copy list"}
            </button>
          </div>
        )}

        <div style={{ fontSize: 10.5, lineHeight: 1.35, color: theme.text.tertiary }}>
          Saved for both phones.
        </div>
      </div>
    </aside>
  );
}

function FooterBar() {
  const theme = useGrokTheme();
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;

  return (
    <footer
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        borderTop: `1px solid ${theme.border.default}`,
        paddingTop: isMobile ? 10 : 14,
        display: "flex",
        flexDirection: "column",
        gap: isMobile ? 8 : 10,
        overflowX: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px" }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: theme.weight.semibold,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: theme.text.tertiary,
            }}
          >
            Specialist Bots
          </span>
          {SPECIALIST_LANES.map((bot) => (
            <span key={bot.name} style={{ fontSize: 12, color: theme.text.secondary }}>
              <span style={{ fontWeight: theme.weight.semibold, color: theme.text.primary }}>
                {bot.name}
              </span>{" "}
              <span style={{ color: theme.text.tertiary }}>· {bot.lane}</span>
            </span>
          ))}
        </div>
        <span
          style={{
            fontFamily: theme.font.mono,
            fontSize: 11,
            color: theme.text.tertiary,
          }}
        >
          Daily check-ins · 8:30 AM · 1:30 PM · 7:30 PM ET
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "4px 12px",
          fontSize: 11.5,
          color: theme.text.tertiary,
        }}
      >
        <span
          style={{
            fontSize: 10,
            fontWeight: theme.weight.semibold,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Ventures
        </span>
        {SHARED_BUSINESS_LIST.map((biz) => (
          <span key={biz}>{biz}</span>
        ))}
      </div>
    </footer>
  );
}


function heartbeatStats(statuses: Record<string, TaskStatus>) {
  const statusOf = (t: TaskItem) => statuses[t.id] ?? t.status;
  const openTasks = TASKS.filter((t) => statusOf(t) !== "Done");
  const doneCount = TASKS.length - openTasks.length;
  return {
    openCount: openTasks.length,
    doneCount,
    eddieFocus: openTasks.filter((t) => t.owner === "Eddie" && t.topFocus).length,
    eddieWeek: openTasks.filter((t) => t.owner === "Eddie" && !t.topFocus).length,
    estefanyFocus: openTasks.filter((t) => t.owner === "Estefany" && t.topFocus).length,
    estefanyQueue: openTasks.filter((t) => t.owner === "Estefany" && !t.topFocus).length,
    timeLocked: openTasks.filter((t) => t.readiness === "time-locked").length,
    ready: openTasks.filter((t) => t.readiness === "ready").length,
    needsInput: openTasks.filter((t) => t.readiness === "needs-input").length,
    workCount: openTasks.filter((t) => SHARED_BUSINESSES.has(t.category) || t.category === "Work/Projects").length,
    lifeCount: openTasks.filter((t) => t.category === "Errands" || t.category === "Home" || t.category === "Personal/Us").length,
    moneyCount: openTasks.filter((t) => t.category === "Money/Bills").length,
  };
}

function HeartbeatPanel({ statuses }: { statuses: Record<string, TaskStatus> }) {
  const theme = useGrokTheme();
  const cOrange = theme.dataviz.categorical[0];
  const cGreen = theme.dataviz.categorical[1];
  const cAmber = theme.dataviz.categorical[2];
  const cGray = theme.dataviz.other;
  const h = heartbeatStats(statuses);

  return (
    <div
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        background: theme.bg.elevated,
        border: `1px solid ${theme.border.default}`,
        borderRadius: theme.radius.lg,
        padding: "14px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 13,
      }}
    >
      <span
        style={{
          fontSize: 10.5,
          fontWeight: theme.weight.semibold,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: cOrange,
        }}
      >
        Heartbeat · {LIVE_TODAY}
      </span>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <FocusRing label="Eddie" filled={h.eddieFocus} total={5} sublabel={`Focus · +${h.eddieWeek} week`} color={cOrange} />
        <FocusRing label="Estefany" filled={h.estefanyFocus} total={5} sublabel={`Focus · +${h.estefanyQueue} queued`} color={cGreen} />
      </div>

      <StackedBar
        title="Readiness"
        segments={[
          { label: "Done", count: h.doneCount, color: cGreen },
          { label: "Time-locked", count: h.timeLocked, color: cOrange },
          { label: "Ready", count: h.ready, color: cGreen },
          { label: "Input", count: h.needsInput, color: cAmber },
        ]}
      />

      <StackedBar
        title="Energy split"
        segments={[
          { label: "Work", count: h.workCount, color: cOrange },
          { label: "Life", count: h.lifeCount, color: cGreen },
          { label: "Money", count: h.moneyCount, color: cGray },
        ]}
      />
    </div>
  );
}

function CompactHeartbeat({
  statuses,
  expanded,
  onToggle,
}: {
  statuses: Record<string, TaskStatus>;
  expanded: boolean;
  onToggle: () => void;
}) {
  const theme = useGrokTheme();
  const cOrange = theme.dataviz.categorical[0];
  const cGreen = theme.dataviz.categorical[1];
  const h = heartbeatStats(statuses);

  const pill = (label: string, filled: number, color: string) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        minWidth: 0,
        padding: "3px 8px 3px 4px",
        borderRadius: theme.radius.full,
        border: `1px solid ${color}55`,
        background: `${color}14`,
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 28,
          height: 28,
          borderRadius: theme.radius.full,
          border: `2.5px solid ${color}`,
          fontFamily: theme.font.mono,
          fontSize: 9.5,
          fontWeight: theme.weight.semibold,
          color: theme.text.primary,
          flexShrink: 0,
        }}
      >
        {filled}/5
      </span>
      <span style={{ fontSize: 12, fontWeight: theme.weight.semibold, color: theme.text.primary, whiteSpace: "nowrap" }}>{label}</span>
    </span>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", minWidth: 0 }}>
      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          background: theme.bg.elevated,
          border: `1px solid ${theme.border.default}`,
          borderRadius: theme.radius.lg,
          padding: "6px 8px",
          display: "flex",
          alignItems: "center",
          gap: 6,
          flexWrap: "nowrap",
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <span
          style={{
            fontSize: 10,
            fontWeight: theme.weight.semibold,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: cOrange,
            whiteSpace: "nowrap",
          }}
        >
          Heartbeat
        </span>
        {pill("Eddie", h.eddieFocus, cOrange)}
        {pill("Estefany", h.estefanyFocus, cGreen)}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          style={{
            appearance: "none",
            marginLeft: "auto",
            cursor: "pointer",
            border: "none",
            background: "transparent",
            color: theme.text.secondary,
            fontSize: 12,
            fontWeight: theme.weight.medium,
            padding: "6px 4px",
            whiteSpace: "nowrap",
          }}
        >
          {expanded ? "Details ▴" : "Details ▾"}
        </button>
      </div>
      {expanded && <HeartbeatPanel statuses={statuses} />}
    </div>
  );
}

function TopNav({
  activeTab,
  onTabChange,
  statuses,
  storeRemaining,
  includeStore,
  scroll,
}: {
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  statuses: Record<string, TaskStatus>;
  storeRemaining: number;
  includeStore: boolean;
  scroll: boolean;
}) {
  const theme = useGrokTheme();
  const cOrange = theme.dataviz.categorical[0];
  const h = heartbeatStats(statuses);
  const items: Array<{ id: ViewTab; label: string; count: number }> = [
    { id: "Tasks", label: "Tasks", count: h.openCount },
    ...(includeStore ? [{ id: "Store" as ViewTab, label: "Store", count: storeRemaining }] : []),
    { id: "The Well", label: "The Well", count: THE_WELL.length },
    { id: "Restaurants", label: "Restaurants", count: RESTAURANTS.length },
    { id: "Destinations", label: "Destinations", count: DESTINATIONS.length },
  ];

  return (
    <nav
      aria-label="Lists"
      style={{
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        background: theme.bg.elevated,
        border: `1px solid ${theme.border.default}`,
        borderRadius: theme.radius.lg,
        padding: 6,
        display: "flex",
        flexWrap: "wrap",
        gap: 4,
        overflowX: scroll ? "auto" : "visible",
        WebkitOverflowScrolling: "touch",
      }}
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onTabChange(item.id)}
            style={{
              appearance: "none",
              cursor: "pointer",
              flex: scroll ? "0 0 auto" : "1 1 auto",
              minHeight: 40,
              padding: "8px 12px",
              borderRadius: theme.radius.md,
              border: `1px solid ${active ? cOrange : "transparent"}`,
              background: active ? theme.bg.base : "transparent",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                fontSize: 13.5,
                fontWeight: active ? theme.weight.semibold : theme.weight.medium,
                color: active ? cOrange : theme.text.primary,
              }}
            >
              {item.label}
            </span>
            <span
              style={{
                fontFamily: theme.font.mono,
                fontSize: 11,
                fontWeight: theme.weight.semibold,
                color: active ? cOrange : theme.text.secondary,
                minWidth: 18,
                padding: "1px 5px",
                borderRadius: theme.radius.full,
                background: item.id === "Store" && storeRemaining > 0 ? `${cOrange}22` : "transparent",
              }}
            >
              {item.count}
            </span>
          </button>
        );
      })}
    </nav>
  );
}


function hasSaved(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function playbookKey(steps: PlaybookStep[], prefix: string, index: number): string {
  const text = steps[index].text;
  let occurrence = 0;
  for (let i = 0; i < index; i++) {
    if (steps[i].text === text) occurrence++;
  }
  return prefix + ":" + JSON.stringify([text, occurrence]);
}

const SEED_TASKS = TASKS;
const SEED_READINESS: Record<string, Readiness> = {};
for (const task of SEED_TASKS) SEED_READINESS[task.id] = task.readiness;

type SavedList = {
  notes: Record<string, string>;
  checks: Record<string, boolean>;
  clearedSteps: Record<string, string>;
};

let boardCache: BoardState | null = null;
let undoState: { tasks: string[]; groceries: string[]; steps: Array<{ id: string; kind: "task" | "place" }> } | null = null;

function etToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function weekStartSunday(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  return addDaysIso(iso, -date.getDay());
}

function hourOf(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour + minute / 60;
}

function dateOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function quickNoteOf(enrichment: Record<string, unknown> | undefined): string {
  const note = enrichment?.quickNote;
  return typeof note === "string" ? note : "";
}

function taskFromApi(task: Task): TaskItem {
  const enrichment = asRecord(task.enrichment);
  const readiness = enrichment.readiness;
  return {
    id: task.id,
    title: task.title,
    owner: task.owner,
    horizon: task.horizon,
    priority: task.priority,
    dueLabel: task.dueLabel || undefined,
    category: task.category,
    status: task.status,
    readiness: readiness === "time-locked" || readiness === "ready" || readiness === "needs-input"
      ? readiness
      : (SEED_READINESS[bareId(task.id)] ?? "ready"),
    topFocus: task.topFocus,
    delegatedTo: task.delegatedTo || undefined,
    nextMove: task.nextMove,
    prep: task.prep,
  };
}

function spotFromApi(item: DbSpot): CollectionItem {
  const added = item.addedBy === "Eddie" || item.addedBy === "Estefany" || item.addedBy === "Both" ? item.addedBy : "Estefany";
  return { id: item.id, title: item.title, addedBy: added, tag: item.tag, notes: item.notes };
}

function playbookFromTask(task: Task): PlaybookStep[] {
  if (task.steps.length > 0) {
    return task.steps.map((step) => {
      const owner = (step as { owner?: string }).owner;
      const botPrompt = (step as { botPrompt?: string }).botPrompt;
      return {
        text: step.text,
        owner: owner === "bot-done" || owner === "bot-can-help" || owner === "you" ? owner : "you",
        botPrompt: typeof botPrompt === "string" ? botPrompt : undefined,
      };
    });
  }
  return TASK_STEPS[bareId(task.id)] ?? [];
}

function applyBoard(board: BoardState) {
  boardCache = board;
  TASKS = board.tasks.map(taskFromApi);
  const well = board.collections.find((collection) => collection.id === "the-well");
  const restaurants = board.collections.find((collection) => collection.id === "restaurants");
  const destinations = board.collections.find((collection) => collection.id === "destinations");
  THE_WELL = (well?.items ?? []).map(spotFromApi);
  RESTAURANTS = (restaurants?.items ?? []).map(spotFromApi);
  DESTINATIONS = (destinations?.items ?? []).map(spotFromApi);

  for (const task of board.tasks) {
    const enrichment = asRecord(task.enrichment);
    if (Array.isArray(enrichment.actions)) TASK_ACTIONS[task.id] = enrichment.actions as CardAction[];
    if (Array.isArray(enrichment.facts) && enrichment.facts.every((fact) => fact && typeof fact === "object" && "label" in (fact as object))) {
      TASK_FACTS[task.id] = enrichment.facts as FactChip[];
    }
    if (typeof enrichment.help === "string") TASK_HELP[task.id] = enrichment.help;
    TASK_STEPS[task.id] = playbookFromTask(task);
  }

  LIVE_TODAY = etToday();
  LIVE_WEEK_START = weekStartSunday(LIVE_TODAY);
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  WEEK_DAYS = labels.map((dow, index) => {
    const iso = addDaysIso(LIVE_WEEK_START, index);
    const dayTasks = board.tasks.filter((task) => task.dueDate === iso && task.status !== "Done");
    const dots = dayTasks.map((task) => task.owner);
    const bits = dayTasks.slice(0, 4).map((task) => `${task.title} (${task.owner})`);
    const events = board.calendar.filter((event) => dateOf(event.startsAt) === iso);
    const eventBits = events.map((event) => event.title);
    return {
      id: iso,
      dow,
      date: String(Number(iso.slice(8))),
      isToday: iso === LIVE_TODAY,
      dots,
      summary: `${dow} ${iso}${iso === LIVE_TODAY ? " · Today" : ""}${eventBits.length || bits.length ? " · " + [...eventBits, ...bits].join(" · ") : " · Nothing scheduled."}`,
    };
  });

  CALENDAR_WEEK_EVENTS = board.calendar.map((event) => ({
    date: dateOf(event.startsAt),
    start: event.allDay ? 8 : hourOf(event.startsAt),
    end: event.allDay ? 9 : event.endsAt ? hourOf(event.endsAt) : hourOf(event.startsAt) + 0.5,
    title: event.title,
    selected: dateOf(event.startsAt) === LIVE_TODAY,
  }));
  for (const task of board.tasks) {
    if (!task.dueDate || task.status === "Done") continue;
    if (board.calendar.some((event) => event.taskId === task.id)) continue;
    CALENDAR_WEEK_EVENTS.push({
      date: task.dueDate,
      start: 16,
      end: 16.5,
      title: `Due · ${task.title} (${task.owner})`,
    });
  }
  CALENDAR_MONTH_EVENTS = [
    ...board.calendar.map((event) => ({
      date: dateOf(event.startsAt),
      title: event.allDay ? event.title : `${event.title}`,
    })),
    ...board.tasks
      .filter((task) => task.dueDate && task.status !== "Done")
      .map((task) => ({
        date: task.dueDate,
        title: `Due · ${task.title} (${task.owner})`,
      })),
  ];
  KEY_DEADLINE_ROWS = board.tasks
    .filter((task) => task.dueDate && task.status !== "Done")
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((task) => ({
      lead: task.dueLabel || task.dueDate,
      title: task.title,
      detail: `${task.owner} · ${task.nextMove}`,
      meta: task.status,
    }));

  const todayEvents = board.calendar.filter((event) => dateOf(event.startsAt) === LIVE_TODAY);
  const dueToday = board.tasks.filter((task) => task.dueDate === LIVE_TODAY && task.status !== "Done");
  LIVE_BLUF = [
    todayEvents[0] ? todayEvents[0].title : null,
    dueToday.length ? `${dueToday.length} open task${dueToday.length === 1 ? "" : "s"} due today` : "No open tasks due today",
  ].filter(Boolean).join(" · ");
  UPDATED_AT = "Synced";
}

function savedFromBoard(board: BoardState | null): SavedList {
  const notes: Record<string, string> = {};
  const checks: Record<string, boolean> = {};
  const clearedSteps: Record<string, string> = {};
  if (!board) return { notes, checks, clearedSteps };
  for (const task of board.tasks) {
    const note = quickNoteOf(asRecord(task.enrichment));
    if (note) notes[task.id] = note;
    const steps = playbookFromTask(task);
    steps.forEach((step, index) => {
      const key = playbookKey(steps, task.id, index);
      const stored = task.steps[index] as { done?: boolean; cleared?: boolean } | undefined;
      if (stored?.cleared) clearedSteps[key] = key;
      if (stored?.done) checks[key] = true;
    });
  }
  for (const collection of board.collections) {
    for (const item of collection.items) {
      const enrichment = asRecord(item.enrichment);
      const note = quickNoteOf(enrichment);
      if (note) notes[item.id] = note;
      const byKey = asRecord(enrichment.notesByKey);
      for (const [key, value] of Object.entries(byKey)) {
        if (typeof value === "string" && value) notes[key] = value;
      }
      const books = asRecord(enrichment.playbooks);
      const prefixes = Object.keys(books);
      if (prefixes.length === 0) prefixes.push(item.id);
      for (const prefix of prefixes) {
        const steps = Array.isArray(books[prefix]) ? (books[prefix] as Array<{ text: string; done?: boolean; cleared?: boolean }>) : [];
        const playbook = steps.length > 0
          ? steps.map((step) => ({ text: step.text, owner: "you" as StepKind }))
          : placeSteps(collectionFocus(spotFromApi(item), collection.id === "restaurants" ? "restaurants" : collection.id === "destinations" ? "destinations" : "well"));
        playbook.forEach((step, index) => {
          const key = playbookKey(playbook, prefix, index);
          if (steps[index]?.cleared) clearedSteps[key] = key;
          if (steps[index]?.done) checks[key] = true;
        });
      }
    }
  }
  return { notes, checks, clearedSteps };
}

async function api(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.error === "string" ? body.error : "Save failed.");
  }
  return response;
}

function CalendarTools() {
  const theme = useGrokTheme();
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const events = boardCache?.calendar ?? [];
  const save = async () => {
    const clean = title.trim();
    if (!clean || !startsAt) return;
    const payload = {
      title: clean,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: endsAt ? new Date(endsAt).toISOString() : null,
    };
    if (editing) await api("/api/calendar", { method: "PATCH", body: JSON.stringify({ id: editing, ...payload }) });
    else await api("/api/calendar", { method: "POST", body: JSON.stringify(payload) });
    setTitle("");
    setStartsAt("");
    setEndsAt("");
    setEditing(null);
    window.dispatchEvent(new Event("the-list-refresh"));
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
      <div style={{ fontSize: 11, fontWeight: theme.weight.semibold, letterSpacing: "0.06em", textTransform: "uppercase", color: theme.text.tertiary }}>
        Calendar events
      </div>
      {events.map((event: CalendarEvent) => (
        <div key={event.id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 12.5, color: theme.text.secondary }}>{event.title}</span>
          <span style={{ display: "inline-flex", gap: 6 }}>
            <button type="button" onClick={() => {
              setEditing(event.id);
              setTitle(event.title);
              setStartsAt(event.startsAt.slice(0, 16));
              setEndsAt(event.endsAt ? event.endsAt.slice(0, 16) : "");
            }} style={{ appearance: "none", border: `1px solid ${theme.border.default}`, background: "transparent", borderRadius: theme.radius.md, padding: "4px 8px", cursor: "pointer", color: theme.text.secondary, fontSize: 12 }}>Edit</button>
            <button type="button" onClick={() => {
              void api("/api/calendar", { method: "DELETE", body: JSON.stringify({ id: event.id }) }).then(() => window.dispatchEvent(new Event("the-list-refresh")));
            }} style={{ appearance: "none", border: `1px solid ${theme.border.default}`, background: "transparent", borderRadius: theme.radius.md, padding: "4px 8px", cursor: "pointer", color: theme.text.secondary, fontSize: 12 }}>Delete</button>
          </span>
        </div>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Event title" style={{ flex: "1 1 140px", minHeight: 36, padding: "6px 8px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
        <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} style={{ minHeight: 36, padding: "6px 8px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
        <input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} style={{ minHeight: 36, padding: "6px 8px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
        <button type="button" onClick={() => void save()} style={{ appearance: "none", minHeight: 36, padding: "6px 12px", borderRadius: theme.radius.md, border: "none", background: theme.text.primary, color: theme.bg.base, fontWeight: theme.weight.semibold, cursor: "pointer" }}>
          {editing ? "Save event" : "Add event"}
        </button>
      </div>
    </div>
  );
}

function UndoToast({
  message,
  onUndo,
}: {
  message: string;
  onUndo: () => void;
}) {
  const theme = useGrokTheme();
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 18,
        transform: "translateX(-50%)",
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        gap: 12,
        maxWidth: "min(420px, calc(100vw - 24px))",
        padding: "10px 12px 10px 14px",
        borderRadius: theme.radius.lg,
        border: `1px solid ${theme.border.strong}`,
        background: theme.kind === "dark" ? "#1c1c1c" : "#ffffff",
        boxShadow: "0 10px 28px rgba(0,0,0,0.18)",
        animation: "undo-toast-in 180ms ease",
      }}
    >
      <span style={{ fontSize: 13, color: theme.text.primary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{message}</span>
      <button
        type="button"
        onClick={onUndo}
        style={{
          appearance: "none",
          border: "none",
          background: "transparent",
          color: theme.dataviz.categorical[0],
          fontSize: 13,
          fontWeight: theme.weight.semibold,
          cursor: "pointer",
          padding: "4px 2px",
          flexShrink: 0,
        }}
      >
        Undo
      </button>
    </div>
  );
}

function DoneArchive({
  tasks,
  open,
  onToggle,
  onRestore,
  onClear,
}: {
  tasks: TaskItem[];
  open: boolean;
  onToggle: () => void;
  onRestore: (id: string) => void;
  onClear: () => void;
}) {
  const theme = useGrokTheme();
  if (tasks.length === 0) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        style={{
          appearance: "none",
          alignSelf: "flex-start",
          minHeight: 32,
          padding: "4px 10px",
          borderRadius: theme.radius.full,
          border: `1px solid ${theme.border.default}`,
          background: "transparent",
          color: theme.text.secondary,
          fontSize: 12,
          fontWeight: theme.weight.medium,
          cursor: "pointer",
        }}
      >
        Done ({tasks.length})
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 10, borderRadius: theme.radius.lg, border: `1px solid ${theme.border.default}`, background: theme.bg.elevated }}>
          {tasks.map((task) => (
            <div key={task.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 13, color: theme.text.secondary, textDecoration: "line-through", minWidth: 0, overflowWrap: "anywhere" }}>{task.title}</span>
              <button
                type="button"
                onClick={() => onRestore(task.id)}
                style={{ appearance: "none", border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary, borderRadius: theme.radius.md, padding: "4px 8px", fontSize: 12, cursor: "pointer", flexShrink: 0 }}
              >
                Restore
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={onClear}
            style={{ appearance: "none", alignSelf: "flex-start", border: "none", background: "transparent", color: theme.text.tertiary, fontSize: 12, cursor: "pointer", padding: "4px 0" }}
          >
            Clear archived items
          </button>
        </div>
      )}
    </div>
  );
}

function SavedListControls({
  doneCount,
  onClearTasks,
  canUndo,
  onUndo,
}: {
  doneCount: number;
  onClearTasks?: () => void;
  canUndo: boolean;
  onUndo: () => void;
}) {
  const theme = useGrokTheme();
  const showClear = Boolean(onClearTasks && doneCount > 0);
  if (!showClear && !canUndo) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {showClear && (
        <button type="button" onClick={onClearTasks} style={{ appearance: "none", minHeight: 40, padding: "8px 14px", borderRadius: theme.radius.md, border: "1px solid " + theme.border.strong, background: theme.bg.base, color: theme.text.primary, fontSize: 13, fontWeight: theme.weight.semibold, cursor: "pointer" }}>
          Clear completed tasks ({doneCount})
        </button>
      )}
      {canUndo && (
        <button type="button" onClick={onUndo} style={{ appearance: "none", minHeight: 40, padding: "8px 12px", borderRadius: theme.radius.md, border: "1px solid " + theme.border.default, background: "transparent", color: theme.text.secondary, fontSize: 12, cursor: "pointer" }}>
          Undo last clear
        </button>
      )}
    </div>
  );
}

export default function App() {
  const theme = useGrokTheme();
  const [board, setBoard] = useState<BoardState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [activeTab, setActiveTab] = useState<ViewTab>("Tasks");
  const [search, setSearch] = useState<string>("");
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>("All");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("All");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [wellTag, setWellTag] = useState<string>("All");
  const [destTag, setDestTag] = useState<string>("All");
  const [focusTask, setFocusTask] = useState<string | null>(null);
  const [focusPlace, setFocusPlace] = useState<PlaceFocus | null>(null);
  const [heartbeatOpen, setHeartbeatOpen] = useState<boolean>(false);
  const [undoTick, setUndoTick] = useState(0);
  const [leavingTasks, setLeavingTasks] = useState<Record<string, boolean>>({});
  const [leavingStore, setLeavingStore] = useState<GroceryItem[]>([]);
  const [toast, setToast] = useState<{ message: string; undo: () => void } | null>(null);
  const [doneOpen, setDoneOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftOwner, setDraftOwner] = useState<Owner>("Eddie");
  const [spotTitle, setSpotTitle] = useState("");
  const saving = useRef(false);
  const saveQueue = useRef(Promise.resolve());
  const toastTimer = useRef(0);
  const noteTimers = useRef<Record<string, number>>({});
  const viewportWidth = useViewport();
  const isMobile = viewportWidth < 700;
  const isTablet = viewportWidth >= 700 && viewportWidth < 1140;
  const isDesktop = viewportWidth >= 1140;
  const tabletLandscape = isTablet && viewportWidth >= 940;
  const tabletPortrait = isTablet && viewportWidth < 940;
  const storeAsTab = isMobile || tabletPortrait;

  const refresh = async () => {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load the list.");
    const next = (await response.json()) as BoardState;
    applyBoard(next);
    setBoard(next);
    setLoadError("");
  };

  useEffect(() => {
    void refresh().catch((error: unknown) => setLoadError(error instanceof Error ? error.message : "Could not load the list."));
    const timer = window.setInterval(() => {
      if (saving.current) return;
      void refresh().catch(() => undefined);
    }, 3000);
    const onFocus = () => { if (!saving.current) void refresh().catch(() => undefined); };
    const onRefresh = () => { void refresh().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    window.addEventListener("the-list-refresh", onRefresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("the-list-refresh", onRefresh);
    };
  }, []);

  if (board) applyBoard(board);

  const savedList = savedFromBoard(board);
  const statuses: Record<string, TaskStatus> = {};
  const priorities: Record<string, Priority> = {};
  for (const task of TASKS) {
    statuses[task.id] = task.status;
    priorities[task.id] = task.priority;
  }
  const notes = savedList.notes;
  const checks = savedList.checks;
  const groceryItems: GroceryItem[] = [
    ...(board?.storeList ?? []).filter((item: StoreItem) => !item.checked).map((item: StoreItem) => ({
      id: item.id,
      label: item.name,
      bucket: item.bucket,
      done: false,
    })),
    ...leavingStore.filter((item) => !(board?.storeList ?? []).some((entry) => entry.id === item.id)),
  ];

  const run = (work: () => Promise<void>) => {
    const job = saveQueue.current.then(async () => {
      saving.current = true;
      UPDATED_AT = "Saving";
      try {
        await work();
        await refresh();
        setSaveError("");
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Save failed.");
        await refresh().catch(() => undefined);
      } finally {
        saving.current = false;
        UPDATED_AT = "Synced";
      }
    });
    saveQueue.current = job.then(() => undefined, () => undefined);
    return job;
  };

  const patchTask = (id: string, patch: Record<string, unknown>) => run(async () => {
    await api(`/api/tasks/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) });
  });

  const addGroceryItem = (label: string, bucket: StoreBucket) => {
    void run(async () => {
      await api("/api/store-list", { method: "POST", body: JSON.stringify({ name: label, bucket }) });
    });
  };
  const showToast = (message: string, undo: () => void) => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };
  const toggleGroceryItem = (id: string) => {
    const item = groceryItems.find((entry) => entry.id === id);
    if (!item || item.done || leavingStore.some((entry) => entry.id === id)) return;
    const leaving = { ...item, done: true };
    setLeavingStore((prev) => [...prev.filter((entry) => entry.id !== id), leaving]);
    setBoard((prev) => prev ? { ...prev, storeList: prev.storeList.filter((entry) => entry.id !== id) } : prev);
    showToast(`Completed "${item.label}"`, () => {
      window.clearTimeout(toastTimer.current);
      setLeavingStore((prev) => prev.filter((entry) => entry.id !== id));
      setToast(null);
      void run(async () => {
        await api("/api/store-list/clear-checked", { method: "POST", body: JSON.stringify({ restore: [id] }) });
      });
    });
    window.setTimeout(() => setLeavingStore((prev) => prev.filter((entry) => entry.id !== id)), 400);
    void run(async () => {
      await api(`/api/store-list/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ checked: true }) });
    });
  };
  const removeGroceryItem = (id: string) => {
    void run(async () => {
      await api(`/api/store-list/${encodeURIComponent(id)}`, { method: "DELETE" });
    });
  };

  const listScrollY = useRef<number>(0);
  const rememberScroll = () => {
    if (!focusTask && !focusPlace) listScrollY.current = window.scrollY;
  };
  const closeFocus = () => {
    setFocusTask(null);
    setFocusPlace(null);
  };
  const detailOpen = Boolean(focusTask || focusPlace);
  const inlineDetail = detailOpen && !isDesktop;
  useEffect(() => {
    if (isDesktop) return;
    if (detailOpen) window.scrollTo(0, 0);
    else {
      const y = listScrollY.current;
      const t = setTimeout(() => window.scrollTo(0, y), 0);
      return () => clearTimeout(t);
    }
  }, [detailOpen, isDesktop]);

  const persistSteps = (id: string, kind: "task" | "place", mutate: (steps: Array<Record<string, unknown>>) => Array<Record<string, unknown>>) => {
    if (!board) return;
    if (kind === "task") {
      const task = board.tasks.find((entry) => entry.id === id);
      if (!task) return;
      const current = (task.steps.length > 0 ? task.steps : playbookFromTask(task).map((step, index) => ({
        id: playbookKey(playbookFromTask(task), task.id, index),
        text: step.text,
        done: step.owner === "bot-done",
        owner: step.owner,
        botPrompt: step.botPrompt ?? "",
        cleared: false,
      }))) as Array<Record<string, unknown>>;
      const next = mutate(current.map((step) => ({ ...step })));
      setBoard({ ...board, tasks: board.tasks.map((entry) => entry.id === id ? { ...entry, steps: next as Task["steps"] } : entry) });
      void patchTask(id, { steps: next });
      return;
    }
    const item = board.collections.flatMap((collection) => collection.items).find((entry) => entry.id === id || id.startsWith(entry.id + ":"));
    if (!item) return;
    const enrichment = asRecord(item.enrichment);
    const focus = id === item.id
      ? collectionFocus(spotFromApi(item), item.collectionId === "restaurants" ? "restaurants" : item.collectionId === "destinations" ? "destinations" : "well")
      : { key: id, title: id, owner: "Estefany" as Owner, tag: item.tag, description: item.notes, spots: [], meta: [], actions: [] };
    const stored = asRecord(enrichment.playbooks)[id];
    const base = Array.isArray(stored)
      ? (stored as Array<Record<string, unknown>>)
      : placeSteps(focus).map((step, index) => ({ id: playbookKey(placeSteps(focus), id, index), text: step.text, done: step.owner === "bot-done", owner: step.owner, cleared: false }));
    const next = mutate(base.map((step) => ({ ...step })));
    void run(async () => {
      await api("/api/collections", { method: "PATCH", body: JSON.stringify({ id: item.id, enrichment: { ...enrichment, playbooks: { ...asRecord(enrichment.playbooks), [id]: next } } }) });
    });
  };

  const toggleCheck = (key: string) => {
    const split = key.indexOf(":[");
    const prefix = split >= 0 ? key.slice(0, split) : key;
    const task = board?.tasks.find((entry) => entry.id === prefix);
    persistSteps(prefix, task ? "task" : "place", (steps) => steps.map((step, index) => {
      const playbook = steps.map((entry) => ({ text: String(entry.text ?? ""), owner: "you" as StepKind }));
      const stepKey = playbookKey(playbook, prefix, index);
      if (stepKey !== key) return step;
      return { ...step, done: !step.done };
    }));
  };

  const setStatus = (id: string, status: TaskStatus) => {
    const current = board?.tasks.find((task) => task.id === id);
    if (status === "Done" && current && current.status !== "Done") {
      const previous = current.status;
      const title = current.title;
      setLeavingTasks((prev) => ({ ...prev, [id]: true }));
      setBoard((prev) => prev ? { ...prev, tasks: prev.tasks.map((task) => task.id === id ? { ...task, status: "Done" } : task) } : prev);
      if (focusTask === id) setFocusTask(null);
      showToast(`Completed "${title}"`, () => {
        setLeavingTasks((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        window.clearTimeout(toastTimer.current);
        setToast(null);
        setBoard((prev) => prev ? { ...prev, tasks: prev.tasks.map((task) => task.id === id ? { ...task, status: previous } : task) } : prev);
        void patchTask(id, { status: previous });
      });
      window.setTimeout(() => setLeavingTasks((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      }), 400);
      void patchTask(id, { status: "Done" });
      return;
    }
    setBoard((prev) => prev ? { ...prev, tasks: prev.tasks.map((task) => task.id === id ? { ...task, status } : task) } : prev);
    void patchTask(id, { status });
  };
  const setPriority = (id: string, priority: Priority) => {
    setBoard((prev) => prev ? { ...prev, tasks: prev.tasks.map((task) => task.id === id ? { ...task, priority } : task) } : prev);
    void patchTask(id, { priority });
  };
  const cyclePriority = (id: string) => {
    const task = TASKS.find((entry) => entry.id === id);
    if (!task) return;
    const next = PRIORITY_CYCLE[(PRIORITY_CYCLE.indexOf(task.priority) + 1) % PRIORITY_CYCLE.length];
    setPriority(id, next);
  };
  const setNote = (id: string, value: string) => {
    setBoard((prev) => {
      if (!prev) return prev;
      const tasks = prev.tasks.map((task) => task.id === id ? { ...task, enrichment: { ...asRecord(task.enrichment), quickNote: value } } : task);
      const collections = prev.collections.map((collection) => ({
        ...collection,
        items: collection.items.map((item) => item.id === id || id.startsWith(item.id + ":")
          ? { ...item, enrichment: id === item.id ? { ...asRecord(item.enrichment), quickNote: value } : { ...asRecord(item.enrichment), notesByKey: { ...asRecord(asRecord(item.enrichment).notesByKey), [id]: value } } }
          : item),
      }));
      return { ...prev, tasks, collections };
    });
    window.clearTimeout(noteTimers.current[id]);
    noteTimers.current[id] = window.setTimeout(() => {
      const task = boardCache?.tasks.find((entry) => entry.id === id);
      if (task) {
        void patchTask(id, { enrichment: { ...asRecord(task.enrichment), quickNote: value } });
        return;
      }
      const item = boardCache?.collections.flatMap((collection) => collection.items).find((entry) => entry.id === id || id.startsWith(entry.id + ":"));
      if (!item) return;
      void run(async () => {
        const enrichment = asRecord(item.enrichment);
        const next = id === item.id
          ? { ...enrichment, quickNote: value }
          : { ...enrichment, notesByKey: { ...asRecord(enrichment.notesByKey), [id]: value } };
        await api("/api/collections", { method: "PATCH", body: JSON.stringify({ id: item.id, enrichment: next }) });
      });
    }, 350);
  };
  const clearSteps = (keys: string[]) => {
    if (keys.length === 0) return;
    const split = keys[0].indexOf(":[");
    const prefix = split >= 0 ? keys[0].slice(0, split) : keys[0];
    const task = board?.tasks.find((entry) => entry.id === prefix);
    persistSteps(prefix, task ? "task" : "place", (steps) => steps.map((step, index) => {
      const playbook = steps.map((entry) => ({ text: String(entry.text ?? ""), owner: "you" as StepKind }));
      const stepKey = playbookKey(playbook, prefix, index);
      if (!keys.includes(stepKey)) return step;
      return { ...step, done: true, cleared: true };
    }));
    undoState = { tasks: [], groceries: [], steps: keys.map(() => ({ id: prefix, kind: task ? "task" : "place" })) };
    setUndoTick((value) => value + 1);
    showToast("Cleared checked steps", () => {
      window.clearTimeout(toastTimer.current);
      setToast(null);
      undoClear();
    });
  };
  const undoClear = () => {
    const undo = undoState;
    if (!undo) return;
    void run(async () => {
      if (undo.groceries.length > 0) {
        await api("/api/store-list/clear-checked", { method: "POST", body: JSON.stringify({ restore: undo.groceries }) });
      }
      if (undo.tasks.length > 0) {
        await api("/api/tasks", { method: "PATCH", body: JSON.stringify({ restore: undo.tasks }) });
      }
      for (const step of undo.steps) {
        if (step.kind === "task") {
          const task = boardCache?.tasks.find((entry) => entry.id === step.id);
          if (!task) continue;
          const next = task.steps.map((entry) => ({ ...entry, cleared: false }));
          await api(`/api/tasks/${encodeURIComponent(step.id)}`, { method: "PATCH", body: JSON.stringify({ steps: next }) });
        }
      }
      undoState = null;
      setUndoTick((value) => value + 1);
    });
  };

  const openPlace = (place: PlaceFocus) => {
    rememberScroll();
    setFocusTask(null);
    setFocusPlace(place);
  };
  const toggleCard = (id: string) => {
    rememberScroll();
    setFocusPlace(null);
    setFocusTask(id);
  };
  const toggleDone = (id: string) => {
    const task = TASKS.find((entry) => entry.id === id);
    if (!task) return;
    setStatus(id, task.status === "Done" ? "Open" : "Done");
  };
  const cycleStatus = (id: string) => {
    const task = TASKS.find((entry) => entry.id === id);
    if (!task) return;
    setStatus(id, STATUS_CYCLE[(STATUS_CYCLE.indexOf(task.status) + 1) % STATUS_CYCLE.length]);
  };

  const query = search.trim().toLowerCase();
  const filteredTasks = useMemo(() => {
    const list = TASKS.filter((task) => {
      if (ownerFilter !== "All" && task.owner !== ownerFilter && task.owner !== "Both") return false;
      if (priorityFilter !== "All" && task.priority !== priorityFilter) return false;
      if (query) {
        const hay = `${task.title} ${task.nextMove} ${task.prep} ${task.category} ${task.owner} ${task.priority} ${task.delegatedTo ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }, [ownerFilter, priorityFilter, query, board]);

  const activeTasks = filteredTasks.filter((task) => task.status !== "Done" || leavingTasks[task.id]);
  const eddieFocus = activeTasks.filter((task) => task.owner === "Eddie" && task.topFocus).slice(0, 5);
  const eddieWeek = activeTasks.filter((task) => (task.owner === "Eddie" || (task.owner === "Both" && ownerFilter !== "Estefany")) && !task.topFocus);
  const estefanyFocus = activeTasks.filter((task) => task.owner === "Estefany" && task.topFocus).slice(0, 5);
  const estefanyQueued = activeTasks.filter((task) => (task.owner === "Estefany" || (task.owner === "Both" && ownerFilter === "Estefany")) && !task.topFocus);

  const wellTags = useMemo(() => ["All", ...Array.from(new Set(THE_WELL.map((item) => item.tag))).sort()], [board]);
  const filteredWell = THE_WELL.filter((item) => (wellTag === "All" || item.tag === wellTag) && (!query || `${item.title} ${item.tag} ${item.notes} ${item.addedBy}`.toLowerCase().includes(query)));
  const filteredRestaurants = RESTAURANTS.filter((item) => !query || `${item.title} ${item.tag} ${item.notes} ${item.addedBy}`.toLowerCase().includes(query));
  const destTags = useMemo(() => ["All", ...Array.from(new Set(DESTINATIONS.map((item) => item.tag))).sort()], [board]);
  const filteredDest = DESTINATIONS.filter((item) => (destTag === "All" || item.tag === destTag) && (!query || `${item.title} ${item.tag} ${item.notes} ${item.addedBy}`.toLowerCase().includes(query)));
  const showEddieCol = ownerFilter === "All" || ownerFilter === "Eddie";
  const showEstefanyCol = ownerFilter === "All" || ownerFilter === "Estefany";
  const completedTasks = filteredTasks.filter((task) => task.status === "Done" && !leavingTasks[task.id]);
  const clearCompletedTasks = () => {
    const ids = completedTasks.map((task) => task.id);
    if (ids.length === 0) return;
    setDoneOpen(false);
    showToast(`Cleared ${ids.length} done`, () => {
      setToast(null);
      void run(async () => {
        await api("/api/tasks", { method: "PATCH", body: JSON.stringify({ restore: ids }) });
      });
    });
    void run(async () => {
      await api("/api/tasks", { method: "PATCH", body: JSON.stringify({ archive: ids }) });
    });
  };

  const addTask = () => {
    const title = draftTitle.trim();
    if (!title) return;
    void run(async () => {
      await api("/api/tasks", { method: "POST", body: JSON.stringify({
        title,
        owner: draftOwner,
        horizon: "Day",
        category: "Personal/Us",
        status: "Open",
        priority: "P2",
        dueDate: etToday(),
        dueLabel: "",
        topFocus: false,
        nextMove: "",
        prep: "",
        notes: "",
        link: "",
        delegatedTo: "",
        steps: [],
      }) });
      setDraftTitle("");
    });
  };

  const addSpot = () => {
    const title = spotTitle.trim();
    if (!title) return;
    const collectionId = activeTab === "Restaurants" ? "restaurants" : activeTab === "Destinations" ? "destinations" : "the-well";
    void run(async () => {
      await api("/api/collections", { method: "POST", body: JSON.stringify({ collectionId, title, tag: "", notes: "" }) });
      setSpotTitle("");
    });
  };

  void undoTick;
  void expanded;

  if (!board) {
    return (
      <Page title="the_list_e2" summary="Shared command center — joined timeline on top, split into Eddie & Estefany below." width="wide" palette={["#ff6b35", "#22a06b", "#d9822b"]}>
        <div style={{ color: theme.text.secondary, fontSize: 14 }}>{loadError || "Loading the shared list…"}</div>
      </Page>
    );
  }

  return (
    <Page
      title="the_list_e2"
      summary="Shared command center — joined timeline on top, split into Eddie & Estefany below."
      width="wide"
      palette={["#ff6b35", "#22a06b", "#d9822b"]}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: isMobile ? 10 : 18, width: "100%", minWidth: 0, maxWidth: "100%", overflowX: "clip" }}>
        {!inlineDetail && (
        <>
        <HeaderBar
          search={search}
          onSearch={setSearch}
          ownerFilter={ownerFilter}
          onOwnerFilter={setOwnerFilter}
          priorityFilter={priorityFilter}
          onPriorityFilter={setPriorityFilter}
          isTasksTab={activeTab === "Tasks" || (activeTab === "Store" && !storeAsTab)}
          compact={isMobile}
        />
        {saveError && <div style={{ color: theme.dataviz.categorical[0], fontSize: 13 }}>{saveError}</div>}

        {(isMobile || isTablet) && (
          <TopNav
            activeTab={activeTab === "Store" && !storeAsTab ? "Tasks" : activeTab}
            onTabChange={setActiveTab}
            statuses={statuses}
            storeRemaining={groceryItems.filter((item) => !item.done).length}
            includeStore={storeAsTab}
            scroll={isMobile}
          />
        )}

        {isTablet && tabletLandscape && (
          <CompactHeartbeat statuses={statuses} expanded={heartbeatOpen} onToggle={() => setHeartbeatOpen((value) => !value)} />
        )}
        {isMobile && activeTab === "Tasks" && (
          <CompactHeartbeat statuses={statuses} expanded={heartbeatOpen} onToggle={() => setHeartbeatOpen((value) => !value)} />
        )}

        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "230px minmax(0, 1fr) 250px" : tabletLandscape ? "minmax(0, 1fr) 250px" : "minmax(0, 1fr)", alignItems: "start", gap: isMobile ? 12 : 20, width: "100%", minWidth: 0 }}>
          {isDesktop && (
            <Sidebar activeTab={activeTab === "Store" ? "Tasks" : activeTab} onTabChange={setActiveTab} statuses={statuses} />
          )}
          <main style={{ boxSizing: "border-box", flex: "999 1 520px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
            {!(activeTab === "Tasks" || (activeTab === "Store" && !storeAsTab)) && (
              <SavedListControls doneCount={0} canUndo={undoState !== null} onUndo={undoClear} />
            )}
            {storeAsTab && activeTab === "Store" && (
              <GrocerySidebar items={groceryItems} onAdd={addGroceryItem} onToggle={toggleGroceryItem} onRemove={removeGroceryItem} leavingIds={Object.fromEntries(leavingStore.map((item) => [item.id, true]))} />
            )}
            {(activeTab === "Tasks" || (activeTab === "Store" && !storeAsTab)) && (
              <>
                <JoinedTimeBlock />
                <DoneArchive tasks={completedTasks} open={doneOpen} onToggle={() => setDoneOpen((value) => !value)} onRestore={(id) => setStatus(id, "Open")} onClear={clearCompletedTasks} />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <input value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} placeholder="Add a task" style={{ flex: "1 1 180px", minHeight: 40, padding: "8px 10px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
                  <select value={draftOwner} onChange={(event) => setDraftOwner(event.target.value as Owner)} style={{ minHeight: 40, borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }}>
                    <option>Eddie</option>
                    <option>Estefany</option>
                    <option>Both</option>
                  </select>
                  <button type="button" onClick={addTask} style={{ appearance: "none", minHeight: 40, padding: "8px 14px", borderRadius: theme.radius.md, border: "none", background: theme.text.primary, color: theme.bg.base, fontWeight: theme.weight.semibold, cursor: "pointer" }}>Add task</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: showEddieCol && showEstefanyCol && !isMobile ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: isMobile ? 12 : 20, width: "100%", minWidth: 0, alignItems: "start" }}>
                  {showEddieCol && (
                    <PersonColumn name="Eddie" owner="Eddie" subtitle={`${eddieFocus.length} focus · ${eddieWeek.length} week`} focusItems={eddieFocus} secondaryHeading="This Week" secondaryItems={eddieWeek} statuses={statuses} priorities={priorities} expanded={expanded} onToggle={toggleCard} onToggleDone={toggleDone} onCycleStatus={cycleStatus} onCyclePriority={cyclePriority} notes={notes} onNote={setNote} leavingIds={leavingTasks} />
                  )}
                  {showEstefanyCol && (
                    <PersonColumn name="Estefany" owner="Estefany" subtitle={`${estefanyFocus.length} focus · ${estefanyQueued.length} queued`} focusItems={estefanyFocus} secondaryHeading="This Week & Queued" secondaryItems={estefanyQueued} statuses={statuses} priorities={priorities} expanded={expanded} onToggle={toggleCard} onToggleDone={toggleDone} onCycleStatus={cycleStatus} onCyclePriority={cyclePriority} notes={notes} onNote={setNote} leavingIds={leavingTasks} />
                  )}
                </div>
              </>
            )}
            {activeTab === "The Well" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, width: "100%" }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: theme.weight.semibold, color: theme.text.primary }}>The Well ({filteredWell.length})</div>
                    <div style={{ fontSize: 13, color: theme.text.secondary }}>Creative well-filling spots — gardens, museums, water, and adventures</div>
                  </div>
                  <Select<string> label="Vibe" value={wellTag} onChange={(value: string) => setWellTag(value)} options={wellTags.map((tag) => ({ value: tag, label: tag === "All" ? `All vibes (${THE_WELL.length})` : tag }))} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <input value={spotTitle} onChange={(event) => setSpotTitle(event.target.value)} placeholder="Add a spot" style={{ flex: "1 1 180px", minHeight: 40, padding: "8px 10px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
                  <button type="button" onClick={addSpot} style={{ appearance: "none", minHeight: 40, padding: "8px 14px", borderRadius: theme.radius.md, border: "none", background: theme.text.primary, color: theme.bg.base, fontWeight: theme.weight.semibold, cursor: "pointer" }}>Add spot</button>
                </div>
                <InteractivePinMap views={WELL_MAP_VIEWS} legend={WELL_MAP_PINS} activeIds={filteredWell.map((item) => bareId(item.id))} onOpenCard={(pin: MapPin) => {
                  const item = THE_WELL.find((entry) => bareId(entry.id) === pin.itemId);
                  const spot = (WELL_SPOTS[pin.itemId] ?? []).find((entry) => entry.name === pin.name);
                  if (item && spot) openPlace(wellSpotFocus(item, spot));
                }} />
                <WellBands items={filteredWell} notes={notes} onNote={setNote} onOpenSpot={(item: CollectionItem, spot: PlaceSpot) => openPlace(wellSpotFocus(item, spot))} onOpenItem={(item: CollectionItem) => openPlace(collectionFocus(item, "well"))} />
              </div>
            )}
            {activeTab === "Restaurants" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, width: "100%" }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: theme.weight.semibold, color: theme.text.primary }}>Restaurants ({filteredRestaurants.length})</div>
                  <div style={{ fontSize: 13, color: theme.text.secondary }}>Date-night spots, breakfast favorites, cafes, and bars — drop any spot in chat to add hours and booking links</div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <input value={spotTitle} onChange={(event) => setSpotTitle(event.target.value)} placeholder="Add a spot" style={{ flex: "1 1 180px", minHeight: 40, padding: "8px 10px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
                  <button type="button" onClick={addSpot} style={{ appearance: "none", minHeight: 40, padding: "8px 14px", borderRadius: theme.radius.md, border: "none", background: theme.text.primary, color: theme.bg.base, fontWeight: theme.weight.semibold, cursor: "pointer" }}>Add spot</button>
                </div>
                <InteractivePinMap views={RESTAURANT_MAP_VIEWS} legend={RESTAURANT_MAP_PINS} activeIds={filteredRestaurants.map((item) => bareId(item.id))} onOpenCard={() => {
                  const item = RESTAURANTS.find((entry) => bareId(entry.id) === "rest-001");
                  if (item) openPlace(collectionFocus(item, "restaurants"));
                }} />
                <CollectionGrid items={filteredRestaurants} kind="restaurants" notes={notes} onOpenItem={(item: CollectionItem) => openPlace(collectionFocus(item, "restaurants"))} />
              </div>
            )}
            {activeTab === "Destinations" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, width: "100%" }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: theme.weight.semibold, color: theme.text.primary }}>Destinations ({filteredDest.length})</div>
                    <div style={{ fontSize: 13, color: theme.text.secondary }}>Trips and getaways — drop dates in chat anytime for live flights and stays</div>
                  </div>
                  <Select<string> label="Type" value={destTag} onChange={(value: string) => setDestTag(value)} options={destTags.map((tag) => ({ value: tag, label: tag === "All" ? `All trips (${DESTINATIONS.length})` : tag }))} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <input value={spotTitle} onChange={(event) => setSpotTitle(event.target.value)} placeholder="Add a spot" style={{ flex: "1 1 180px", minHeight: 40, padding: "8px 10px", borderRadius: theme.radius.md, border: `1px solid ${theme.border.default}`, background: theme.bg.base, color: theme.text.primary }} />
                  <button type="button" onClick={addSpot} style={{ appearance: "none", minHeight: 40, padding: "8px 14px", borderRadius: theme.radius.md, border: "none", background: theme.text.primary, color: theme.bg.base, fontWeight: theme.weight.semibold, cursor: "pointer" }}>Add spot</button>
                </div>
                <InteractivePinMap views={DEST_MAP_VIEWS} legend={DEST_MAP_PINS} activeIds={filteredDest.map((item) => bareId(item.id))} onOpenCard={(pin: MapPin) => {
                  const item = DESTINATIONS.find((entry) => bareId(entry.id) === pin.itemId);
                  if (item) openPlace(collectionFocus(item, "destinations"));
                }} />
                <CollectionGrid items={filteredDest} kind="destinations" notes={notes} onOpenItem={(item: CollectionItem) => openPlace(collectionFocus(item, "destinations"))} />
              </div>
            )}
          </main>
          {(isDesktop || tabletLandscape) && (
            <GrocerySidebar items={groceryItems} onAdd={addGroceryItem} onToggle={toggleGroceryItem} onRemove={removeGroceryItem} leavingIds={Object.fromEntries(leavingStore.map((item) => [item.id, true]))} />
          )}
        </div>
        {tabletPortrait && activeTab !== "Store" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16, width: "100%", minWidth: 0, alignItems: "start" }}>
            <HeartbeatPanel statuses={statuses} />
            <GrocerySidebar items={groceryItems} onAdd={addGroceryItem} onToggle={toggleGroceryItem} onRemove={removeGroceryItem} leavingIds={Object.fromEntries(leavingStore.map((item) => [item.id, true]))} />
          </div>
        )}
        <FooterBar />
        </>
        )}
        {focusTask && (() => {
          const task = TASKS.find((entry) => entry.id === focusTask);
          if (!task) return null;
          return (
            <TaskFocusModal task={task} status={statuses[task.id] ?? task.status} priority={priorities[task.id] ?? task.priority} onClose={closeFocus} onSetStatus={setStatus} onSetPriority={setPriority} onToggleDone={toggleDone} note={notes[task.id] ?? ""} onNote={setNote} checks={checks} onToggleCheck={toggleCheck} clearedSteps={savedList.clearedSteps} onClearSteps={clearSteps} />
          );
        })()}
        {focusPlace && (
          <PlaceFocusModal place={focusPlace} onClose={closeFocus} note={notes[focusPlace.key] ?? ""} onNote={setNote} checks={checks} onToggleCheck={toggleCheck} clearedSteps={savedList.clearedSteps} onClearSteps={clearSteps} />
        )}
        {toast && <UndoToast message={toast.message} onUndo={toast.undo} />}
      </div>
    </Page>
  );
}
