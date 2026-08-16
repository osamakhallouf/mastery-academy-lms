import { auth } from "@clerk/nextjs/server";

import { NavbarRoutes } from "@/components/navbar-routes";
import { isTeacher } from "@/lib/teacher";
import { MobileSidebar } from "./mobile-sidebar";

export const Navbar = () => {
  const { userId } = auth();
  const teacher = isTeacher(userId);

  return (
    <div className="p-4 border-b h-full flex items-center bg-white shadow-sm">
      <MobileSidebar />
      <NavbarRoutes isTeacher={teacher} />
    </div>
  );
};
