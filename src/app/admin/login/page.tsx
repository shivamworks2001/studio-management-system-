import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
export const metadata = { title: "Platform admin login · StudioFlow" };
export default async function Page() {
  const user = await currentUser();
  if (user?.role === "SUPER_ADMIN") redirect("/platform");
  return <AuthForm admin />;
}
