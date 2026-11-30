import type { PropertyType } from "@/lib/search-params";

// Decorative cover photo for each "browse by type" tile on the homepage (not listing photos).
const img = (id: string) => `https://images.unsplash.com/photo-${id}?w=720&q=70&auto=format&fit=crop`;

export const TYPE_COVERS: Record<PropertyType, string> = {
  apartment: img("1522708323590-d24dbb6b0267"),
  house: img("1570129477492-45c003edd2be"),
  townhouse: img("1568605114967-8130f3a36994"),
  villa: img("1613490493576-7fde63acd811"),
  studio: img("1502672260266-1c1ef2d93688"),
  room: img("1505691938895-1758d7feb511"),
};
