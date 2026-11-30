// Vietnamese labels shown in the UI.
import type { RequestStatus } from "@/domain/property-request";

export const PROPERTY_TYPE_LABEL = {
  apartment: "Căn hộ",
  house: "Nhà riêng",
  townhouse: "Nhà phố",
  villa: "Biệt thự",
  studio: "Studio",
  room: "Phòng",
} as const;

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  pending: "Chờ tiếp nhận",
  accepted: "Đang xem xét",
  needs_changes: "Cần chỉnh sửa",
  approved: "Đã duyệt",
  rejected: "Bị từ chối",
  cancelled: "Đã huỷ",
};

export const REQUEST_STATUS_STYLE: Record<RequestStatus, string> = {
  pending: "bg-slate-100 text-slate-700",
  accepted: "bg-blue-50 text-blue-700",
  needs_changes: "bg-amber-50 text-amber-800",
  approved: "bg-green-50 text-green-700",
  rejected: "bg-red-50 text-red-700",
  cancelled: "bg-slate-100 text-slate-500",
};

export const LISTING_STATUS_LABEL = {
  draft: "Nháp",
  published: "Đang đăng",
  archived: "Đã gỡ",
} as const;

export const LISTING_STATUS_STYLE = {
  draft: "bg-slate-100 text-slate-700",
  published: "bg-green-50 text-green-700",
  archived: "bg-amber-50 text-amber-800",
} as const;

export const ENQUIRY_STATUS_LABEL = {
  new: "Mới",
  contacted: "Đã liên hệ",
  closed: "Đã đóng",
} as const;

export const ENQUIRY_STATUS_STYLE = {
  new: "bg-blue-50 text-blue-700",
  contacted: "bg-green-50 text-green-700",
  closed: "bg-slate-100 text-slate-500",
} as const;
