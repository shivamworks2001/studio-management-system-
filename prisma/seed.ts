import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
const date = (offset: number, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, 0, 0, 0);
  return d;
};
async function seed() {
  const specs = [
    ["Free Trial", 0, 5, 20, 5],
    ["Starter", 1499, 5, 100, 50],
    ["Professional", 3499, 20, 1000, 500],
    ["Enterprise", 7999, 100, 10000, 2000],
  ] as const;
  for (const [name, price, users, bookings, gb] of specs)
    await db.plan.upsert({
      where: { name },
      update: {},
      create: {
        name,
        monthlyPrice: price,
        maxUsers: users,
        maxBookings: bookings,
        storageBytes: BigInt(gb) * BigInt(1073741824),
      },
    });
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 12)
    throw new Error(
      "Set SEED_PASSWORD to a development-only password of at least 12 characters.",
    );
  const passwordHash = await bcrypt.hash(password, 12);
  if (await db.tenant.findUnique({ where: { slug: "raj-photography" } })) {
    console.log("Demo studio already exists; records preserved.");
    return;
  }
  const plan = await db.plan.findUniqueOrThrow({
    where: { name: "Professional" },
  });
  await db.$transaction(
    async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: "Raj Photography Studio",
          slug: "raj-photography",
          email: "hello@rajphotography.example",
          phone: "+91 98765 43210",
          address: "24, Palm Avenue, Bandra West, Mumbai 400050",
          gstin: "27ABCDE1234F1Z5",
          subscription: {
            create: { planId: plan.id, status: "TRIAL", expiresAt: date(30) },
          },
        },
      });
      const tenantId = tenant.id;
      const owner = await tx.user.create({
        data: {
          tenantId,
          name: "Raj Sharma",
          email: "raj@studioflow.test",
          passwordHash,
          role: "STUDIO_OWNER",
        },
      });
      await tx.user.create({
        data: {
          name: "Platform Admin",
          email: "admin@studioflow.test",
          passwordHash,
          role: "SUPER_ADMIN",
        },
      });
      const people = [
        ["Aarav & Meera", "aarav.meera@example.com", "Wedding"],
        ["Rohan & Ananya", "rohan.ananya@example.com", "Wedding"],
        ["Priya Kapoor", "priya@example.com", "Portrait"],
        ["The Little Party Co.", "hello@littleparty.example", "Birthday"],
        ["Sanya & Vikram", "sanya@example.com", "Wedding"],
        ["Aether Design", "studio@aether.example", "Commercial"],
      ];
      const clients = [];
      for (const [name, email] of people)
        clients.push(
          await tx.client.create({
            data: {
              tenantId,
              name,
              email,
              phone: "+91 98" + String(12345678 + clients.length),
              leadSource: ["Referral", "Instagram", "Website"][
                clients.length % 3
              ],
              address: "Mumbai, Maharashtra",
              notes: "Prefers candid, natural-light photography.",
            },
          }),
        );
      const packages = [];
      for (const [name, price, category, description] of [
        [
          "The Wedding Story",
          150000,
          "Wedding",
          "Two days of memories, beautifully documented.",
        ],
        [
          "Little Celebrations",
          25000,
          "Birthday",
          "Candid moments for your little one.",
        ],
        [
          "Portraits, Naturally",
          18000,
          "Portrait",
          "A relaxed portrait session in natural light.",
        ],
        [
          "Brand in Focus",
          65000,
          "Commercial",
          "Visual storytelling for thoughtful brands.",
        ],
      ] as const)
        packages.push(
          await tx.package.create({
            data: {
              tenantId,
              name,
              price,
              category,
              description,
              photographers: 2,
              videographers: 1,
              duration: 8,
              editedPhotos: 250,
              videoDeliverables: "Highlight film + social teaser",
              albumDetails: "Premium 30-page album",
            },
          }),
        );
      const employees = [];
      for (const [name, email, designation, role] of [
        [
          "Arjun Patel",
          "arjun@studioflow.test",
          "Lead Photographer",
          "PHOTOGRAPHER",
        ],
        ["Neha Singh", "neha@studioflow.test", "Creative Editor", "EDITOR"],
        [
          "Karan Mehta",
          "karan@studioflow.test",
          "Videographer",
          "VIDEOGRAPHER",
        ],
        [
          "Isha Verma",
          "isha@studioflow.test",
          "Studio Manager",
          "STUDIO_ADMIN",
        ],
      ] as const) {
        const user = await tx.user.create({
          data: { tenantId, name, email, passwordHash, role },
        });
        employees.push(
          await tx.employee.create({
            data: {
              tenantId,
              name,
              email,
              designation,
              userId: user.id,
              salary: 45000,
              phone: "+91 98123 45678",
            },
          }),
        );
      }
      await tx.user.create({
        data: {
          tenantId,
          name: clients[0].name,
          email: "client@studioflow.test",
          passwordHash,
          role: "CLIENT",
          clientId: clients[0].id,
        },
      });
      const equipment = [];
      for (const [name, category] of [
        ["Sony A7 IV", "Camera"],
        ["Canon EOS R5", "Camera"],
        ["Sony 24-70mm f/2.8 GM", "Lens"],
        ["DJI RS 3 Pro", "Gimbal"],
        ["Godox AD600 Pro", "Lighting"],
        ["DJI Mavic 3", "Drone"],
      ])
        equipment.push(
          await tx.equipment.create({
            data: {
              tenantId,
              name,
              category,
              serialNumber:
                "RAJ-" + String(equipment.length + 1).padStart(4, "0"),
            },
          }),
        );
      const cat = await tx.expenseCategory.create({
        data: { tenantId, name: "Production & travel" },
      });
      for (let i = 0; i < 12; i++) {
        const c = clients[i % clients.length],
          p = packages[i % packages.length],
          offset = i < 6 ? -150 + i * 27 : [2, 5, 8, 12, 18, 25][i - 6];
        const name =
          i % 4 === 0
            ? c.name + " · Wedding"
            : i % 4 === 1
              ? c.name + " · Celebration"
              : i % 4 === 2
                ? c.name + " · Portraits"
                : c.name + " · Brand story";
        const booking = await tx.booking.create({
          data: {
            tenantId,
            name,
            clientId: c.id,
            packageId: p.id,
            startsAt: date(offset),
            endsAt: date(offset, 18),
            location: [
              "The Leela, Mumbai",
              "Studio One, Bandra",
              "The Taj Palace",
              "Juhu Beach",
            ][i % 4],
            status: i < 6 ? "COMPLETED" : "CONFIRMED",
            amount: p.price,
          },
        });
        const project = await tx.project.create({
          data: {
            tenantId,
            name,
            bookingId: booking.id,
            dueAt: date(offset + 30),
            status:
              i < 3
                ? "COMPLETED"
                : i < 6
                  ? ["EDITING", "REVIEW", "DELIVERY"][i - 3]
                  : "PLANNING",
          },
        });
        await tx.projectMember.create({
          data: {
            tenantId,
            name: "Lead photographer",
            projectId: project.id,
            employeeId: employees[0].id,
          },
        });
        await tx.projectMember.create({
          data: {
            tenantId,
            name: "Editor",
            projectId: project.id,
            employeeId: employees[1].id,
          },
        });
        await tx.projectTask.create({
          data: {
            tenantId,
            name: "Select and edit the story",
            projectId: project.id,
            employeeId: employees[1].id,
            dueAt: date(offset + 20),
            status: i < 3 ? "COMPLETED" : i < 6 ? "IN_PROGRESS" : "TODO",
            notes: "Natural colours, warm highlights, authentic moments.",
          },
        });
        await tx.projectMilestone.create({
          data: {
            tenantId,
            name: "Client preview",
            projectId: project.id,
            dueAt: date(offset + 25),
            status: i < 3 ? "COMPLETED" : "PENDING",
          },
        });
        const gallery = await tx.gallery.create({
          data: {
            tenantId,
            name: c.name + " · The collection",
            projectId: project.id,
            expiresAt: date(90),
            allowDownloads: i < 3,
          },
        });
        if (i === 5)
          await tx.delivery.create({
            data: {
              tenantId,
              name: c.name + " · Final delivery",
              projectId: project.id,
              galleryId: gallery.id,
              dueAt: date(4),
              status: "READY",
            },
          });
        const invoice = await tx.invoice.create({
          data: {
            tenantId,
            name: c.name + " · Photography",
            number:
              "SF-" +
              new Date().getFullYear() +
              "-" +
              String(i + 1).padStart(5, "0"),
            clientId: c.id,
            bookingId: booking.id,
            dueAt: date(offset + 7),
            status: "ISSUED",
          },
        });
        await tx.invoiceItem.create({
          data: {
            tenantId,
            name: p.name,
            invoiceId: invoice.id,
            quantity: 1,
            unitPrice: p.price,
            taxRate: 18,
          },
        });
        await tx.payment.create({
          data: {
            tenantId,
            name: i < 6 ? "Final payment" : "Booking advance",
            invoiceId: invoice.id,
            amount: p.price.mul(i < 6 ? 1.18 : 0.4),
            date: date(i < 6 ? offset : 0),
            method: i % 2 ? "UPI" : "BANK",
            reference: "DEMO-" + (i + 1),
          },
        });
        await tx.expense.create({
          data: {
            tenantId,
            name: "Travel & production · " + c.name,
            categoryId: cat.id,
            projectId: project.id,
            amount: 5000 + i * 750,
            date: date(i < 6 ? offset : 0),
            method: "BANK",
          },
        });
        await tx.auditLog.create({
          data: {
            tenantId,
            actorId: owner.id,
            action: i < 6 ? "PAYMENT_RECEIVED" : "BOOKING_CONFIRMED",
            entity: "bookings",
            entityId: booking.id,
          },
        });
      }
      await tx.lead.create({
        data: {
          tenantId,
          name: "Diya & Kabir",
          email: "diya.kabir@example.com",
          phone: "+91 98456 12345",
          source: "Instagram",
          status: "QUALIFIED",
          followUpAt: date(1),
          notes: "Planning a March wedding. Interested in The Wedding Story.",
        },
      });
      await tx.quotation.create({
        data: {
          tenantId,
          name: "Aarav & Meera · Anniversary",
          clientId: clients[0].id,
          packageId: packages[2].id,
          validUntil: date(14),
          status: "SENT",
        },
      });
      await tx.notification.create({
        data: {
          tenantId,
          name: "Welcome to your studio",
          recipient: owner.email,
          body: "Your workspace is ready. Plan a shoot, bring your team together, and create something beautiful.",
          status: "SENT",
        },
      });
    },
    { timeout: 60000 },
  );
  console.log(
    "Seeded Raj Photography Studio. Owner: raj@studioflow.test; platform: admin@studioflow.test. Password comes from SEED_PASSWORD.",
  );
}
seed().finally(() => db.$disconnect());
