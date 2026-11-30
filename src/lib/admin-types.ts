import type { CheckoutDetails } from "./checkout.ts";
import type { CheckoutPricing } from "./checkout-pricing.ts";
import type { CustomMasalaRecipe } from "./custom-masala-request.ts";

export const fulfillmentStatuses = ["unfulfilled", "packed", "shipped", "delivered"] as const;
export type FulfillmentStatus = typeof fulfillmentStatuses[number];
export type OrderFilter = "all" | "pending" | "paid" | "custom" | FulfillmentStatus;
export type AdminOrder = {
  id: string; receipt: string; status: string; fulfillmentStatus: FulfillmentStatus;
  amountPaise: number; currency: string; customerName: string; city: string;
  createdAt: string; updatedAt: string; notificationStatus: string | null;
  customerNotificationStatus: string | null;
  orderKind: "standard" | "custom";
};
export type NotificationRecord = {
  id: string; status: string; attempts: number; lastError: string | null;
  nextAttemptAt: string; sentAt: string | null; firstAttemptAt: string | null;
  providerMessageId?: string | null;
};
export type AdminOrderDetail = AdminOrder & {
  customer: CheckoutDetails;
  pricing: CheckoutPricing | null;
  customRecipe: CustomMasalaRecipe | null;
  items: { productId: string; variantId?: string; name: string; size?: string; quantity: number; unitPricePaise: number }[];
  paymentId: string | null; razorpayOrderId: string | null;
  notification: NotificationRecord | null;
  customerNotification: NotificationRecord | null;
  history: { id: string; fromStatus: string; toStatus: string; actor: string; createdAt: string }[];
};
export type OrdersResult = {
  orders: AdminOrder[]; total: number; page: number; pageSize: number;
  summary: { paid: number; unfulfilled: number; shipped: number; notificationIssues: number };
};
