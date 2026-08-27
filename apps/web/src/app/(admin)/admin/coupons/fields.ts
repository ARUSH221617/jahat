import { Ticket } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const couponIcon = Ticket;

export const couponFields: FieldDefinition[] = [
  { name: "code", label: "کد تخفیف", type: "text", gridCols: 2, placeholder: "مثلاً: NOROOZ1405" },
  { name: "discountPercent", label: "درصد تخفیف", type: "number", gridCols: 2, placeholder: "مثلاً: 25" },
  { name: "maxUses", label: "حداکثر تعداد دفعات استفاده", type: "number", gridCols: 2, placeholder: "برای نامحدود خالی بگذارید" },
  { name: "expiresAt", label: "تاریخ انقضا", type: "date", gridCols: 2 },
  { name: "active", label: "وضعیت فعال بودن", type: "switch", placeholder: "آیا کد تخفیف فعال است؟" },
];
