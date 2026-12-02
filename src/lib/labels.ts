// Vietnamese labels shown in the UI.
import type { AdminAction } from "@/domain/admin";
import type { EnquiryAction } from "@/domain/enquiry";
import type { Amenity, Furnishing } from "@/domain/listing-features";
import type { RequestStatus } from "@/domain/property-request";
import type { ReportReason, ReportStatus } from "@/domain/report";
import type { ViewingSide, ViewingStatus } from "@/domain/viewing";

/** Agent listing form. The public page has its own vi/en labels in src/lib/i18n/messages.ts. */
export const AMENITY_LABEL: Record<Amenity, string> = {
  wifi: "Wi-Fi",
  air_conditioning: "Máy lạnh",
  washing_machine: "Máy giặt",
  fridge: "Tủ lạnh",
  kitchen: "Bếp nấu ăn",
  water_heater: "Máy nước nóng",
  balcony: "Ban công",
  elevator: "Thang máy",
  parking: "Chỗ để xe",
  security: "Bảo vệ 24/7",
  pets_allowed: "Cho nuôi thú cưng",
};

export const FURNISHING_LABEL: Record<Furnishing, string> = {
  full: "Đầy đủ",
  basic: "Cơ bản",
  none: "Không nội thất",
};

export const ROLE_LABEL = { host: "Chủ nhà", agent: "Môi giới", client: "Người thuê", admin: "Quản trị" } as const;

export const ENQUIRY_ACTION_LABEL: Record<EnquiryAction, string> = {
  mark_contacted: "Đánh dấu đã liên hệ",
  close: "Đóng yêu cầu",
};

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

const VIEWING_SETTLED = { confirmed: "Đã xác nhận", declined: "Bị từ chối", cancelled: "Đã huỷ" };
/** Worded for the reader: who is waiting for whom. */
export const VIEWING_STATUS_LABEL: Record<ViewingSide, Record<ViewingStatus, string>> = {
  client: { pending: "Chờ môi giới xác nhận", proposed: "Môi giới đề nghị giờ này", ...VIEWING_SETTLED },
  agent: { pending: "Chờ bạn xác nhận", proposed: "Chờ người thuê đồng ý", ...VIEWING_SETTLED },
};

export const VIEWING_STATUS_STYLE: Record<ViewingStatus, string> = {
  pending: "bg-amber-50 text-amber-800",
  proposed: "bg-blue-50 text-blue-700",
  confirmed: "bg-green-50 text-green-700",
  declined: "bg-red-50 text-red-700",
  cancelled: "bg-slate-100 text-slate-500",
};

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  false_info: "Tin đăng sai sự thật",
  scam: "Nghi ngờ lừa đảo",
  agent: "Vấn đề với môi giới",
  website: "Lỗi website",
  other: "Khác",
};

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  new: "Mới",
  in_progress: "Đang xử lý",
  resolved: "Đã xong",
};

export const REPORT_STATUS_STYLE: Record<ReportStatus, string> = {
  new: "bg-blue-50 text-blue-700",
  in_progress: "bg-amber-50 text-amber-800",
  resolved: "bg-green-50 text-green-700",
};

export const ADMIN_ACTION_LABEL: Record<AdminAction, string> = {
  create_agent: "Tạo môi giới",
  edit_agent: "Sửa thông tin",
  lock: "Khóa tài khoản",
  unlock: "Mở khóa tài khoản",
  handover: "Bàn giao",
  reset_link: "Cấp link mật khẩu",
  take_down: "Gỡ tin của môi giới",
};
