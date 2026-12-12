import { ClientGallery } from "@/components/client-gallery";
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <ClientGallery token={(await params).token} />;
}
