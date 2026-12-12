import { Prisma } from "@prisma/client";
export function totals(
  items: {
    quantity: number;
    unitPrice: Prisma.Decimal | string | number;
    taxRate: Prisma.Decimal | string | number;
  }[],
  discount: Prisma.Decimal | string | number = 0,
  paid: Prisma.Decimal | string | number = 0,
) {
  let subtotal = new Prisma.Decimal(0),
    tax = new Prisma.Decimal(0);
  for (const i of items) {
    const base = new Prisma.Decimal(i.unitPrice).mul(i.quantity);
    subtotal = subtotal.add(base);
  }
  const reduction = new Prisma.Decimal(discount);
  if (reduction.isNegative() || reduction.gt(subtotal))
    throw new Error("Discount cannot exceed subtotal");
  const factor = subtotal.isZero()
    ? new Prisma.Decimal(0)
    : subtotal.sub(reduction).div(subtotal);
  for (const i of items)
    tax = tax.add(
      new Prisma.Decimal(i.unitPrice)
        .mul(i.quantity)
        .mul(factor)
        .mul(i.taxRate)
        .div(100)
        .toDecimalPlaces(2),
    );
  const total = subtotal.sub(reduction).add(tax).toDecimalPlaces(2);
  return {
    subtotal: subtotal.toFixed(2),
    tax: tax.toFixed(2),
    total: total.toFixed(2),
    paid: new Prisma.Decimal(paid).toFixed(2),
    balance: total.sub(paid).toFixed(2),
  };
}
