import { Ticket } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const couponIcon = Ticket;

export const couponFields: FieldDefinition[] = [
  { name: "code", label: "Coupon Code", type: "text", gridCols: 2, placeholder: "e.g., SUMMER50" },
  { name: "discountPercent", label: "Discount Percent", type: "number", gridCols: 2, placeholder: "e.g., 50" },
  { name: "maxUses", label: "Maximum Uses", type: "number", gridCols: 2, placeholder: "Leave blank for unlimited" },
  { name: "expiresAt", label: "Expiration Date", type: "date", gridCols: 2 },
  { name: "active", label: "Active Status", type: "switch", placeholder: "Is coupon active?" },
];
