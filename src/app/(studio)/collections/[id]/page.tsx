import { ClientGallery } from "@/components/client-gallery";
import { requireUser } from "@/lib/auth";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  return (
    <ClientGallery
      token={(await params).id}
      authenticated
      readOnly={user.role !== "CLIENT"}
    />
  );
}
