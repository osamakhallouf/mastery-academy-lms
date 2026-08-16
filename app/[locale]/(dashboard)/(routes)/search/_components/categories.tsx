"use client";

import { Category } from "@prisma/client";
import {
  FcConferenceCall,
  FcManager,
  FcMultipleDevices,
  FcRules,
  FcSafe,
  FcSalesPerformance,
  FcServices,
} from "react-icons/fc";
import { IconType } from "react-icons";

import { CategoryItem } from "./category-item";

interface CategoriesProps {
  items: Category[];
}

const DEFAULT_CATEGORY_ICON = FcServices;

const iconMap: Record<string, IconType> = {
  "Management & Leadership": FcManager,
  "Technical & IT": FcMultipleDevices,
  "HSE (Health Safety Environment)": FcSafe,
  "Finance & Accounting": FcSalesPerformance,
  "HR & People Development": FcConferenceCall,
  "Quality & Compliance": FcRules,
};

const getCategoryIcon = (name: string): IconType =>
  iconMap[name] ?? DEFAULT_CATEGORY_ICON;

export const Categories = ({
  items,
}: CategoriesProps) => {
  return (
    <div className="flex items-center gap-x-2 overflow-x-auto pb-2">
      {items.map((item) => (
        <CategoryItem
          key={item.id}
          label={item.name}
          icon={getCategoryIcon(item.name)}
          value={item.id}
        />
      ))}
    </div>
  )
}
