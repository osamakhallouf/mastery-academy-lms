import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

import { db } from "@/lib/db";
import { isTeacher } from "@/lib/teacher";


import { CourseNavbar } from "./_components/course-navbar";

const CourseLayout = async ({
  children,
  params
}: {
  children: React.ReactNode;
  params: { courseId: string };
}) => {
  const locale = await getLocale();
    const { userId } = auth();
  const teacher = isTeacher(userId);

  const course = await db.course.findUnique({
    where: {
      id: params.courseId,
      isPublished: true,
    },
    
  });

  if (!course) {
    return redirect({ href: "/", locale });
  }

  if (userId) {
    return (
      <div className="h-full">
        <div className="h-[80px] md:ps-80 fixed inset-y-0 w-full z-50">
          <CourseNavbar isTeacher={teacher} />
        </div>
        <main className="pt-[80px] h-full">
          {children}
        </main>
      </div>
    );
  }

  // Public layout without sidebar/navbar
  return (
    <div className="h-full">
      <main className="h-full">
        {children}
      </main>
    </div>
  );
}

export default CourseLayout;