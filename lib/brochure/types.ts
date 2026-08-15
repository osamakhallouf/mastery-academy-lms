export type CourseForBrochure = {
  id: string;
  title: string | null;
  description: string | null;
  price: number | null;
  category: { name: string | null } | null;
};
