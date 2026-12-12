import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Platform } from "@/components/platform";
export const dynamic = "force-dynamic";
export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "SUPER_ADMIN") redirect("/dashboard");
  return <Platform />;
}
