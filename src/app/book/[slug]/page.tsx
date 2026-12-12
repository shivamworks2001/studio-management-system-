import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { InquiryForm } from "@/components/inquiry-form";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await db.tenant.findFirst({
    where: { slug, active: true },
    select: { name: true, slug: true },
  });
  if (!tenant) notFound();
  const packages = await db.package.findMany({
    where: { tenant: { slug }, active: true, deletedAt: null },
    select: { name: true, description: true, price: true },
    take: 20,
  });
  return (
    <InquiryForm
      studio={tenant.name}
      slug={slug}
      packages={packages.map((p) => ({ ...p, price: p.price.toString() }))}
    />
  );
}
