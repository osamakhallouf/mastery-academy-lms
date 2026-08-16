import { db } from "@/lib/db";

export const MIN_HOME_STAT_THRESHOLD = 5;

export type HomeStats = {
  publishedCourses: number;
  corporateClients: number;
  trainers: number;
  showSection: boolean;
};

export async function getHomeStats(): Promise<HomeStats> {
  const [publishedCourses, corporateInquiryGroups, trainerGroups] =
    await Promise.all([
      db.course.count({ where: { isPublished: true } }),
      db.corporateInquiry.groupBy({ by: ["companyName"] }),
      db.course.groupBy({
        by: ["userId"],
        where: { isPublished: true },
      }),
    ]);

  const corporateClients = corporateInquiryGroups.length;
  const trainers = trainerGroups.length;

  const showSection =
    publishedCourses >= MIN_HOME_STAT_THRESHOLD &&
    corporateClients >= MIN_HOME_STAT_THRESHOLD &&
    trainers >= MIN_HOME_STAT_THRESHOLD;

  return { publishedCourses, corporateClients, trainers, showSection };
}
