import { Cake, Heart, Star } from "@phosphor-icons/react/dist/ssr";
import type { DateKind } from "@/lib/customer-dates";

export const DATE_ICONS: Record<DateKind, typeof Cake> = { birthday: Cake, anniversary: Heart, custom: Star };
