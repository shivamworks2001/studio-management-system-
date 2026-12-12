import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { authorize } from "@/lib/service";
import { catalog } from "@/lib/catalog";
import { Records } from "@/components/records";
export default async function Page({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  if (!catalog[module]) notFound();
  const u = await requireUser();
  try {
    await authorize(u, module);
  } catch {
    return (
      <div className="empty">
        <h1>Access restricted</h1>
        <p>Your role does not have access to this workspace.</p>
      </div>
    );
  }
  let canWrite = true;
  try {
    await authorize(u, module, true);
  } catch {
    canWrite = false;
  }
  let canUpload = canWrite;
  if (["PHOTOGRAPHER", "VIDEOGRAPHER", "EDITOR"].includes(u.role)) {
    try {
      await authorize(u, "projects", true);
      canUpload = true;
    } catch {
      canUpload = false;
    }
  }
  return (
    <Records
      key={module}
      module={module}
      canWrite={canWrite}
      canUpload={canUpload}
      progressOnly={["PHOTOGRAPHER", "VIDEOGRAPHER", "EDITOR"].includes(u.role)}
    />
  );
}
