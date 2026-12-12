import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Shell } from "@/components/shell";
import { authorize } from "@/lib/service";
import { catalog } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role === "SUPER_ADMIN") redirect("/platform");
  const visibility = await Promise.all(
    Object.keys(catalog).map(async (m) => {
      try {
        await authorize(u, m);
        return m;
      } catch {
        return null;
      }
    }),
  );
  return (
    <Shell
      user={{
        name: u.name,
        role: u.role,
        studio: u.tenant!.name,
        plan: u.tenant!.subscription?.plan.name || "No plan",
      }}
      modules={visibility.filter((m): m is string => m !== null)}
    >
      {children}
    </Shell>
  );
}
