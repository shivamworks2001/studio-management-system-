"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: Parameters<typeof clsx>) =>
  twMerge(clsx(...inputs));
export function Button({
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn("btn", className)} {...props} />;
}
export function Modal({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <div className="dialog-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close">
              <X size={20} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Complete the form below. Changes are saved to your studio.
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export const money = (n: number | string) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(n));
export function Badge({ value }: { value: string }) {
  return (
    <span
      className={
        "badge " +
        (/COMPLETED|PAID|CONFIRMED|READY|ACTIVE|EXCELLENT|APPROVED|DELIVERED/.test(
          value,
        )
          ? "green"
          : /CANCELLED|VOID|FAILED|RETIRED|DECLINED/.test(value)
            ? "red"
            : /EDITING|PROGRESS|REVIEW|SCHEDULED/.test(value)
              ? "purple"
              : "amber")
      }
    >
      {value.replaceAll("_", " ").toLowerCase()}
    </span>
  );
}
