// UI text for the public pages in Vietnamese (default) and English.
// Safe on client and server. Dashboards (host / agent / admin) stay Vietnamese only.

export const LOCALES = ["vi", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "vi";
/** Cookie that remembers the visitor's choice (set by the language switch in the menu). */
export const LOCALE_COOKIE = "lang";

export function isLocale(v: unknown): v is Locale {
  return v === "vi" || v === "en";
}

type PropertyType = "apartment" | "house" | "townhouse" | "villa" | "studio" | "room";

const vi = {
  languageName: "Tiếng Việt",
  header: {
    home: "RentHub – Trang chủ",
    becomeHost: "Đăng tin cho thuê",
    categories: "Loại nhà",
    all: "Tất cả",
  },
  menu: {
    open: "Mở menu",
    language: "Ngôn ngữ",
    loginOrSignup: "Đăng nhập hoặc đăng ký",
    login: "Đăng nhập",
    account: "Tài khoản của tôi",
    dashboard: "Bảng điều khiển",
    logout: "Đăng xuất",
    hello: (name: string) => `Xin chào, ${name}`,
  },
  types: {
    apartment: "Căn hộ", house: "Nhà riêng", townhouse: "Nhà phố", villa: "Biệt thự", studio: "Studio", room: "Phòng",
  } satisfies Record<PropertyType, string>,
  priceRanges: {
    "0-5": "Dưới 5 triệu", "5-10": "5 – 10 triệu", "10-20": "10 – 20 triệu", "20-50": "20 – 50 triệu", "50-": "Trên 50 triệu",
  } as Record<string, string>,
  price: {
    perMonth: "/ tháng",
    million: (n: string) => `${n} triệu`,
  },
  search: {
    area: "Khu vực",
    allWards: "Tất cả phường",
    type: "Loại nhà",
    anyType: "Mọi loại nhà",
    price: "Giá thuê / tháng",
    anyPrice: "Mọi mức giá",
    submit: "Tìm kiếm",
    // results page
    breadcrumbHome: "Trang chủ",
    district: "Quận 7",
    ward: (name: string) => `Phường ${name}`,
    title: (what: string | null, ward: string | null) => {
      const w = what ? what.toLowerCase() : "nhà";
      return ward ? `Cho thuê ${w} phường ${ward}, Quận 7` : `Cho thuê ${w} Quận 7`;
    },
    count: (n: number) => `${n} tin đăng`,
    chipArea: "Khu vực",
    chipType: "Loại nhà",
    chipPrice: "Giá thuê",
    chipBedrooms: "Phòng ngủ",
    wholeDistrict: "Toàn Quận 7",
    all: "Tất cả",
    anyBedrooms: "Bất kỳ",
    bedroomsAtLeast: (n: number) => `Từ ${n} phòng ngủ`,
    emptyPage: "Trang này không còn tin đăng.",
    empty: "Chưa có tin đăng phù hợp với bộ lọc này.",
    clear: "Xoá bộ lọc",
    pagination: "Phân trang",
    prev: "‹ Trước",
    next: "Sau ›",
  },
  card: {
    heading: (type: string, ward: string) => `${type} tại ${ward}`,
    alt: (title: string, ward: string) => `${title} tại ${ward}`,
    isNew: "Mới đăng",
    bedShort: (n: number) => `${n} PN`,
    bedrooms: (n: number) => `${n} phòng ngủ`,
    bathrooms: (n: number) => `${n} phòng tắm`,
    street: (s: string) => `Đường ${s}`,
    viewDetails: "Xem chi tiết →",
  },
  photos: {
    nth: (alt: string, n: number) => `${alt} – ảnh ${n}`,
    view: (n: number) => `Xem ảnh ${n}`,
    prev: "Ảnh trước",
    next: "Ảnh tiếp",
    showAll: (n: number) => `Xem tất cả ${n} ảnh`,
    close: "Đóng",
  },
  row: {
    prev: (title: string) => `Xem tin trước – ${title}`,
    next: (title: string) => `Xem tin tiếp – ${title}`,
  },
  save: {
    save: (title: string) => `Lưu ${title}`,
    unsave: (title: string) => `Bỏ lưu ${title}`,
    clientsOnly: "Chỉ tài khoản người thuê mới lưu được tin",
    failed: "Không lưu được, vui lòng thử lại",
  },
  home: {
    rentIn: (ward: string) => `Cho thuê tại ${ward}`,
    emptyType: "Hiện chưa có tin đăng thuộc loại này. Vui lòng quay lại sau.",
    byType: "Tìm theo loại nhà",
    hostTitle: "Có nhà cho thuê ở Quận 7?",
    hostText: "Gửi thông tin nhà cho RentHub. Môi giới sẽ xác minh, hoàn thiện tin đăng và kết nối bạn với người thuê phù hợp.",
    hostCta: "Đăng tin cho thuê",
  },
  footer: {
    tagline: "Nền tảng cho thuê nhà khu Quận 7, TP. Hồ Chí Minh.",
    areas: "Khu vực",
    wholeDistrict: "Toàn Quận 7",
    ward: (name: string) => `Phường ${name}`,
  },
  detail: {
    address: (street: string | null, ward: string) =>
      `${street ? `Đường ${street}, ` : ""}phường ${ward}, Quận 7 (cũ), TP.HCM`,
    bedrooms: "Phòng ngủ",
    bathrooms: "Phòng tắm",
    area: "Diện tích",
    type: "Loại nhà",
    description: "Mô tả",
    similar: (ward: string) => `Tin khác tại ${ward}`,
    archivedTitle: "Tin đăng này đã được gỡ",
    archivedText: (title: string, ward: string) => `“${title}” không còn cho thuê. Bạn có thể xem các tin khác tại phường ${ward}.`,
    archivedCta: (ward: string) => `Xem nhà tại ${ward}`,
    code: "Mã tin",
    share: "Chia sẻ",
    linkCopied: "Đã sao chép liên kết",
    summary: (type: string, bedrooms: number | null, area: number | null) =>
      [type, bedrooms != null && `${bedrooms} phòng ngủ`, area != null && `${area} m²`].filter(Boolean).join(" · "),
    verifiedTitle: "Đã được môi giới RentHub xác minh",
    verifiedText: "Môi giới đã kiểm tra thông tin và hình ảnh trước khi đăng. Bạn gửi yêu cầu liên hệ, môi giới sẽ gọi lại để hẹn xem nhà.",
    readMore: "Xem thêm",
    readLess: "Thu gọn",
    termsTitle: "Điều kiện thuê",
    deposit: "Tiền cọc",
    months: (n: number) => (n === 0 ? "Không cọc" : `${n} tháng`),
    minLease: "Thời hạn tối thiểu",
    furnishing: "Nội thất",
    furnishings: { full: "Đầy đủ", basic: "Cơ bản", none: "Không nội thất" },
    availableFrom: "Dọn vào từ",
    availableNow: "Ngay",
    amenitiesTitle: "Tiện ích",
    amenities: {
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
    },
    locationTitle: "Khu vực",
    locationText: (street: string | null, ward: string) =>
      `${street ? `Đường ${street}, ` : ""}phường ${ward}, Quận 7. Số nhà chính xác được môi giới cung cấp khi hẹn xem nhà.`,
    infoTitle: "Thông tin tin đăng",
    publishedOn: "Ngày đăng",
    updatedOn: "Cập nhật",
  },
  enquiry: {
    contactAgent: "Liên hệ môi giới",
    clientsOnly: "Chỉ tài khoản người thuê mới gửi được yêu cầu liên hệ.",
    alreadySent: "Bạn đã gửi yêu cầu cho tin này",
    sentAt: (when: string) => `Gửi lúc ${when}`,
    status: "Trạng thái",
    statuses: { new: "Mới", contacted: "Đã liên hệ", closed: "Đã đóng" },
    myEnquiries: "Xem các yêu cầu của tôi →",
    interested: "Quan tâm căn này?",
    interestedText: "Gửi yêu cầu, môi giới RentHub sẽ liên hệ lại để hẹn xem nhà.",
    loginText: "Đăng nhập để gửi yêu cầu, môi giới RentHub sẽ liên hệ lại để hẹn xem nhà.",
    loginCta: "Đăng nhập để liên hệ",
    message: "Lời nhắn cho môi giới",
    defaultMessage: "Chào bạn, mình quan tâm căn này và muốn hẹn xem nhà. Bạn liên hệ lại giúp mình nhé.",
    phone: "Số điện thoại liên hệ",
    sending: "Đang gửi...",
    send: "Gửi yêu cầu liên hệ",
    phoneNote: "Chỉ môi giới phụ trách tin này thấy số điện thoại của bạn.",
  },
  login: {
    title: "Đăng nhập",
    noAccount: "Chưa có tài khoản?",
    register: "Đăng ký",
    registered: "Đăng ký thành công. Mời bạn đăng nhập.",
    email: "Email",
    password: "Mật khẩu",
    rateLimited: "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.",
    wrong: "Email hoặc mật khẩu không đúng",
    pending: "Đang đăng nhập...",
    submit: "Đăng nhập",
  },
  register: {
    title: "Tạo tài khoản",
    name: "Họ tên",
    email: "Email",
    phone: "Số điện thoại (không bắt buộc)",
    password: "Mật khẩu",
    youAre: "Bạn là",
    client: "Người thuê",
    host: "Chủ nhà",
    pending: "Đang tạo tài khoản...",
    submit: "Đăng ký",
    haveAccount: "Đã có tài khoản?",
    login: "Đăng nhập",
    rateLimited: "Bạn đã đăng ký quá nhiều lần. Vui lòng thử lại sau một giờ.",
    emailTaken: "Email này đã được sử dụng",
  },
  notFound: {
    code: "Lỗi 404",
    title: "Không tìm thấy trang",
    text: "Trang bạn tìm không tồn tại, đã được gỡ hoặc bạn không có quyền xem.",
    home: "Về trang chủ",
    search: "Tìm nhà Quận 7",
  },
};

export type Messages = typeof vi;

const en: Messages = {
  languageName: "English",
  header: {
    home: "RentHub – Home",
    becomeHost: "List your place",
    categories: "Property types",
    all: "All",
  },
  menu: {
    open: "Open menu",
    language: "Language",
    loginOrSignup: "Log in or sign up",
    login: "Log in",
    account: "My account",
    dashboard: "Dashboard",
    logout: "Log out",
    hello: (name) => `Hi, ${name}`,
  },
  types: {
    apartment: "Apartment", house: "House", townhouse: "Townhouse", villa: "Villa", studio: "Studio", room: "Room",
  },
  priceRanges: {
    "0-5": "Under 5M", "5-10": "5 – 10M", "10-20": "10 – 20M", "20-50": "20 – 50M", "50-": "Over 50M",
  },
  price: {
    perMonth: "/ month",
    million: (n) => `${n}M ₫`,
  },
  search: {
    area: "Area",
    allWards: "All wards",
    type: "Property type",
    anyType: "Any type",
    price: "Rent / month",
    anyPrice: "Any price",
    submit: "Search",
    breadcrumbHome: "Home",
    district: "District 7",
    ward: (name) => `${name} Ward`,
    title: (what, ward) => {
      const w = what ? `${what.toLowerCase()}s` : "homes";
      return ward ? `${capitalize(w)} for rent in ${ward} Ward, District 7` : `${capitalize(w)} for rent in District 7`;
    },
    count: (n) => `${n} ${n === 1 ? "listing" : "listings"}`,
    chipArea: "Area",
    chipType: "Type",
    chipPrice: "Price",
    chipBedrooms: "Bedrooms",
    wholeDistrict: "All of District 7",
    all: "All",
    anyBedrooms: "Any",
    bedroomsAtLeast: (n) => `${n}+ bedrooms`,
    emptyPage: "There are no more listings on this page.",
    empty: "No listings match these filters yet.",
    clear: "Clear filters",
    pagination: "Pagination",
    prev: "‹ Previous",
    next: "Next ›",
  },
  card: {
    heading: (type, ward) => `${type} in ${ward}`,
    alt: (title, ward) => `${title} in ${ward}`,
    isNew: "New",
    bedShort: (n) => `${n} BR`,
    bedrooms: (n) => `${n} ${n === 1 ? "bedroom" : "bedrooms"}`,
    bathrooms: (n) => `${n} ${n === 1 ? "bathroom" : "bathrooms"}`,
    street: (s) => `${s} Street`,
    viewDetails: "View details →",
  },
  photos: {
    nth: (alt, n) => `${alt} – photo ${n}`,
    view: (n) => `View photo ${n}`,
    prev: "Previous photo",
    next: "Next photo",
    showAll: (n) => `Show all ${n} photos`,
    close: "Close",
  },
  row: {
    prev: (title) => `Previous listings – ${title}`,
    next: (title) => `Next listings – ${title}`,
  },
  save: {
    save: (title) => `Save ${title}`,
    unsave: (title) => `Unsave ${title}`,
    clientsOnly: "Only tenant accounts can save listings",
    failed: "Couldn't save, please try again",
  },
  home: {
    rentIn: (ward) => `For rent in ${ward}`,
    emptyType: "There are no listings of this type yet. Please check back later.",
    byType: "Browse by property type",
    hostTitle: "Have a place to rent in District 7?",
    hostText: "Send your property details to RentHub. Our agents verify them, prepare the listing and connect you with the right tenants.",
    hostCta: "List your place",
  },
  footer: {
    tagline: "Home rentals in the District 7 area, Ho Chi Minh City.",
    areas: "Areas",
    wholeDistrict: "All of District 7",
    ward: (name) => `${name} Ward`,
  },
  detail: {
    address: (street, ward) => `${street ? `${street} Street, ` : ""}${ward} Ward, District 7 (former), Ho Chi Minh City`,
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    area: "Floor area",
    type: "Property type",
    description: "Description",
    similar: (ward) => `More listings in ${ward}`,
    archivedTitle: "This listing has been taken down",
    archivedText: (title, ward) => `“${title}” is no longer for rent. You can browse other listings in ${ward} Ward.`,
    archivedCta: (ward) => `See homes in ${ward}`,
    code: "Listing ID",
    share: "Share",
    linkCopied: "Link copied",
    summary: (type, bedrooms, area) =>
      [type, bedrooms != null && `${bedrooms} ${bedrooms === 1 ? "bedroom" : "bedrooms"}`, area != null && `${area} m²`].filter(Boolean).join(" · "),
    verifiedTitle: "Verified by a RentHub agent",
    verifiedText: "An agent checked the details and photos before publishing. Send an enquiry and the agent will call you to arrange a viewing.",
    readMore: "Show more",
    readLess: "Show less",
    termsTitle: "Rental terms",
    deposit: "Deposit",
    months: (n) => (n === 0 ? "No deposit" : `${n} ${n === 1 ? "month" : "months"}`),
    minLease: "Minimum lease",
    furnishing: "Furnishing",
    furnishings: { full: "Fully furnished", basic: "Basic", none: "Unfurnished" },
    availableFrom: "Available from",
    availableNow: "Now",
    amenitiesTitle: "Amenities",
    amenities: {
      wifi: "Wi-Fi",
      air_conditioning: "Air conditioning",
      washing_machine: "Washing machine",
      fridge: "Fridge",
      kitchen: "Kitchen",
      water_heater: "Water heater",
      balcony: "Balcony",
      elevator: "Elevator",
      parking: "Parking",
      security: "24/7 security",
      pets_allowed: "Pets allowed",
    },
    locationTitle: "Location",
    locationText: (street, ward) =>
      `${street ? `${street} Street, ` : ""}${ward} Ward, District 7. The agent shares the exact address when you book a viewing.`,
    infoTitle: "About this listing",
    publishedOn: "Published",
    updatedOn: "Updated",
  },
  enquiry: {
    contactAgent: "Contact the agent",
    clientsOnly: "Only tenant accounts can send enquiries.",
    alreadySent: "You have already sent an enquiry for this listing",
    sentAt: (when) => `Sent ${when}`,
    status: "Status",
    statuses: { new: "New", contacted: "Contacted", closed: "Closed" },
    myEnquiries: "See my enquiries →",
    interested: "Interested in this place?",
    interestedText: "Send an enquiry and a RentHub agent will get back to you to arrange a viewing.",
    loginText: "Log in to send an enquiry; a RentHub agent will get back to you to arrange a viewing.",
    loginCta: "Log in to get in touch",
    message: "Message to the agent",
    defaultMessage: "Hello, I'm interested in this place and would like to arrange a viewing. Please get back to me.",
    phone: "Contact phone number",
    sending: "Sending...",
    send: "Send enquiry",
    phoneNote: "Only the agent in charge of this listing sees your phone number.",
  },
  login: {
    title: "Log in",
    noAccount: "Don't have an account?",
    register: "Sign up",
    registered: "Your account is ready. Please log in.",
    email: "Email",
    password: "Password",
    rateLimited: "Too many login attempts. Please try again in 15 minutes.",
    wrong: "Incorrect email or password",
    pending: "Logging in...",
    submit: "Log in",
  },
  register: {
    title: "Create an account",
    name: "Full name",
    email: "Email",
    phone: "Phone number (optional)",
    password: "Password",
    youAre: "I am a",
    client: "Tenant",
    host: "Landlord",
    pending: "Creating account...",
    submit: "Sign up",
    haveAccount: "Already have an account?",
    login: "Log in",
    rateLimited: "Too many sign-ups from your network. Please try again in an hour.",
    emailTaken: "This email is already in use",
  },
  notFound: {
    code: "Error 404",
    title: "Page not found",
    text: "The page you are looking for doesn't exist, has been removed, or you don't have access to it.",
    home: "Back to home",
    search: "Find homes in District 7",
  },
};

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const MESSAGES: Record<Locale, Messages> = { vi, en };

export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return MESSAGES[locale];
}

/** 15_000_000 → "15 triệu" / "15M ₫"; 7_500_000 → "7,5 triệu" / "7.5M ₫"; 800_000 → "800.000 ₫" / "800,000 ₫" */
export function formatPrice(vnd: number, locale: Locale = DEFAULT_LOCALE): string {
  const numberLocale = locale === "en" ? "en-US" : "vi-VN";
  if (vnd >= 1_000_000) {
    return MESSAGES[locale].price.million((vnd / 1_000_000).toLocaleString(numberLocale, { maximumFractionDigits: 1 }));
  }
  return `${vnd.toLocaleString(numberLocale)} ₫`;
}
