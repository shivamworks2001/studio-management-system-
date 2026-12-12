import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
// Run one worker instance. FAILED records require explicit operator review before retry.
async function run() {
  const queued = await db.notification.findMany({
    where: { status: "QUEUED", deletedAt: null },
    take: 50,
    orderBy: { createdAt: "asc" },
  });
  for (const n of queued) {
    if (n.channel === "IN_APP") {
      await db.notification.update({
        where: { id: n.id },
        data: { status: "SENT" },
      });
      continue;
    }
    const url =
      n.channel === "EMAIL"
        ? process.env.EMAIL_API_URL
        : process.env.WHATSAPP_API_URL;
    const token =
      n.channel === "EMAIL"
        ? process.env.EMAIL_API_TOKEN
        : process.env.WHATSAPP_API_TOKEN;
    if (!url || !token) {
      console.log("Provider not configured; leaving queued:", n.id);
      continue;
    }
    const claimed = await db.notification.updateMany({
      where: { id: n.id, status: "QUEUED" },
      data: { status: "SENDING" },
    });
    if (!claimed.count) continue;
    try {
      const result = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          "Idempotency-Key": n.id,
        },
        body: JSON.stringify({
          to: n.recipient,
          subject: n.name,
          text: n.body,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!result.ok) throw new Error("Provider rejected notification");
      await db.notification.update({
        where: { id: n.id },
        data: { status: "SENT" },
      });
    } catch {
      await db.notification.update({
        where: { id: n.id },
        data: { status: "FAILED" },
      });
    }
  }
}
run().finally(() => db.$disconnect());
