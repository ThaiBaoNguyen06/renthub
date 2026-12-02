import { optionalVnd } from "./listing";

/** Commission in VND, typed as "7500000" or "7.500.000"; blank means not entered yet. */
export const commissionSchema = optionalVnd(1_000_000_000, "Hoa hồng");
