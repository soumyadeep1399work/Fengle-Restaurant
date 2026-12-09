export type OrderStatus = 'placed' | 'accepted' | 'picked_up' | 'on_the_way' | 'delivered' | 'cancelled';

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod' | 'wallet';

export interface OrderItem {
  itemId: number;
  name: string;
  quantity: number;
  categoryName: string;
}

// A line on the detail screen also has a price and can have been dropped at accept time.
export interface OrderLine extends OrderItem {
  unitPrice: number;
  subtotal: number;
  dropped: boolean;
  /** The dish photo, when the backend sends one with the order line. */
  imageUrl: string | null;
}

export interface Order {
  id: number;
  status: OrderStatus;
  isClubbed: boolean;
  categoriesLabel: string;
  itemTotal: number;
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  createdAt: string;
  preparationStartedAt: string | null;
  /** Set by "Mark ready" — a signal for the rider; doesn't change status. */
  readyAt: string | null;
  /** When the rider reached the kitchen to collect it (rider tapped "Reached restaurant"). Null until then. */
  riderArrivedAt: string | null;
  deliveredAt: string | null;
  riderAssigned: boolean;
  /** The customer's note to the kitchen ("No onion, less spicy"). Null when there is none or the backend doesn't send it yet. */
  specialInstructions: string | null;
  items: OrderItem[];
}

export type PortionUnit = 'pc' | 'gm' | 'kg' | 'ml' | 'ltr';

export interface MenuItem {
  id: number;
  name: string;
  /** The normal price, set by Fengle. Null while the dish is still awaiting a price. */
  price: number | null;
  /** What customers pay right now: lower than `price` while an admin-set offer runs. Null while awaiting a price. */
  effectivePrice: number | null;
  /** A dish this kitchen proposed that Fengle hasn't priced and published yet (hidden from customers). */
  awaitingPrice: boolean;
  categoryId: number;
  categoryName: string;
  imageUrl: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  /** Optional portion size, e.g. 500 + 'gm'. Both are set or both are null. */
  quantityValue: number | null;
  quantityUnit: PortionUnit | null;
  /** Ready-made label from the server ("500 gm", "3 pc"); null when no portion is set. */
  portionLabel: string | null;
}

export interface Category {
  id: number;
  name: string;
}

export type DocumentsStatus = 'complete' | 'expiring' | 'pending' | 'rejected' | 'expired' | 'missing';

/** Where the kitchen stands on its KYC / licence documents (uploaded at partner.fengle.in, approved by Fengle). */
export interface PartnerDocuments {
  status: DocumentsStatus;
  /** Required document types never uploaded: 'aadhaar' | 'fssai' | 'trade_license'. */
  missing: string[];
  /** When the earliest-expiring required document runs out (only meaningful while `expiring`). */
  validUntil: string | null;
  pendingCount: number;
}

export interface RestaurantProfile {
  id: number;
  name: string;
  address: string;
  categories: Category[];
  /** True until the owner accepts the in-app agreement (or the client publishes a newer version). */
  agreementRequired: boolean;
  /** Admin's review of the selfie: only 'approved' partners can use the app. Treated as approved if the backend doesn't send it. */
  verificationStatus: 'pending' | 'approved' | 'denied';
  /** Why the photo was denied (shown on the agreement screen). */
  verificationDeniedReason: string | null;
  /** Null if the backend didn't send it (older build). */
  documents: PartnerDocuments | null;
  /** The partner web portal where documents are uploaded. */
  documentsPortalUrl: string;
  /** Where payouts go. Masked by the server (only the last 4 digits); null until the kitchen adds one. */
  bankAccount: BankAccount | null;
  /** The kitchen's own Online/Offline switch. Null if the backend doesn't send it yet (older build) -> the switch is hidden. */
  online: boolean | null;
  /** Fengle-set daily service window ("HH:MM", IST), both null = always open. */
  opensAt: string | null;
  closesAt: string | null;
  /** Whether the service window is open right now (true when there is no window). */
  isOpenNow: boolean;
  /** Who is signed in (owner or a staff member) and what they may do. Null from an older backend = treat as the owner. */
  role: StaffRole | null;
  roleLabel: string | null;
  permissions: Permission[] | null;
  /** The kitchen has closed itself for a set period (it reopens by itself). */
  temporarilyClosed: boolean;
  closure: Closure | null;
}

export interface BankAccount {
  accountHolderName: string;
  accountNumberLast4: string;
  ifsc: string;
  bankName: string | null;
  upiId: string | null;
  updatedAt: string | null;
}

export type SupportCategory =
  | 'not_receiving_orders'
  | 'login_problem'
  | 'payment_settlement'
  | 'order_cancelled'
  | 'technical'
  | 'menu_or_prices'
  | 'documents'
  | 'other';

export type SupportStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicket {
  id: number;
  reference: string;
  category: SupportCategory;
  orderId: number | null;
  status: SupportStatus;
  /** The complaint's first message. */
  message: string;
  messageCount: number;
  /** Who wrote last: 'admin' means Fengle has replied and is waiting on the kitchen. */
  lastMessageBy: 'partner' | 'admin';
  lastMessageAt: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface SupportAttachment {
  id: number;
  name: string;
  contentType: string;
  size: number;
}

export interface SupportMessage {
  id: number;
  author: 'partner' | 'admin';
  body: string;
  createdAt: string;
  attachments: SupportAttachment[];
}

export interface SupportContact {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  hours: string | null;
}

export type SalesPeriod = 'day' | 'week' | 'month';

/** One set of totals: a whole period, or a single day of it. Money in rupees. */
export interface SalesFigures {
  ordersReceived: number;
  ordersCompleted: number;
  ordersCancelled: number;
  /** Food value of completed orders. */
  grossSales: number;
  cancelledValue: number;
  /** Value refunded to customers for items the kitchen dropped as unavailable. */
  refundedValue: number;
  /** What Fengle pays for the completed orders. */
  earnings: number;
  adjustments: number;
  netPayable: number;
}

export interface SalesDay extends SalesFigures {
  /** YYYY-MM-DD */
  date: string;
}

export interface SalesReport {
  period: SalesPeriod;
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  summary: SalesFigures;
  previous: SalesFigures;
  days: SalesDay[];
}

export interface Payment {
  id: number;
  paidAt: string;
  amount: number;
  method: string;
  /** Bank transaction / UTR number. */
  reference: string | null;
  notes: string | null;
  status: string;
}

export interface Adjustment {
  id: number;
  createdAt: string;
  /** Positive = Fengle owes the kitchen more; negative = a deduction. */
  amount: number;
  reason: string;
  orderId: number | null;
}

export interface Payouts {
  totalSales: number;
  totalEarned: number;
  totalAdjustments: number;
  totalPayable: number;
  totalPaid: number;
  /** Still to be paid (negative = paid in advance). */
  pending: number;
  status: 'settled' | 'due' | 'advance';
  lastPaymentAt: string | null;
  payments: Payment[];
  adjustments: Adjustment[];
}

export type DownloadKind = 'sales' | 'ledger' | 'settlement';
export type DownloadFormat = 'pdf' | 'csv';

export interface RatingsSummary {
  /** One decimal, or null while there are no ratings. */
  average: number | null;
  count: number;
  /** Counts of 1, 2, 3, 4 and 5 star ratings, in that order. */
  distribution: number[];
  last30Average: number | null;
  last30Count: number;
}

/** A customer's rating of one delivered order. Deliberately carries nothing about the customer. */
export interface KitchenRating {
  orderId: number;
  rating: number;
  comment: string | null;
  date: string;
}

// ---- Staff, access, availability, notifications, dashboard (new Business-app design, 2026-12) ----

export type StaffRole = 'owner' | 'manager' | 'kitchen' | 'orders';

/** What a signed-in person may open. The server enforces these; the app uses them to hide what would be refused. */
export type Permission = 'orders' | 'menu' | 'availability' | 'reports' | 'payouts' | 'ratings' | 'support' | 'bank' | 'staff' | 'documents' | 'agreement';

export interface StaffMember {
  /** Null for the owner's own row. */
  id: number | null;
  name: string;
  phone: string;
  role: StaffRole;
  roleLabel: string;
  isOwner: boolean;
  active: boolean;
  permissions: Permission[];
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface Closure {
  from: string;
  until: string;
  reason: string | null;
  /** True while the closure window is running right now. */
  active: boolean;
}

export interface AvailabilityEvent {
  id: number;
  at: string;
  online: boolean;
  source: 'kitchen' | 'admin' | 'closure';
  /** The owner's or staff member's name, or "Fengle" for an admin override. */
  by: string | null;
  note: string | null;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
}

export interface DashboardDay {
  ordersReceived: number;
  ordersCompleted: number;
  ordersCancelled: number;
  /** Money only comes for the owner and roles that may see payouts; null otherwise. */
  earnings: number | null;
  grossSales: number | null;
}

export interface Dashboard {
  waitingOrders: number;
  today: DashboardDay;
  yesterday: DashboardDay;
}
