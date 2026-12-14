import { cn } from "@/lib/utils/cn";

type AlertVariant = "error" | "info" | "success" | "warning";

const variantClasses: Record<AlertVariant, string> = {
  error: "border-red-800 bg-danger-muted text-red-200",
  info: "border-indigo-800 bg-accent-muted text-indigo-200",
  success: "border-emerald-800 bg-success-muted text-emerald-200",
  warning: "border-amber-800 bg-warning-muted text-amber-200",
};

export function Alert({
  children,
  variant = "info",
  className,
}: {
  children: React.ReactNode;
  variant?: AlertVariant;
  className?: string;
}) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn("rounded-md border px-4 py-3 text-sm", variantClasses[variant], className)}
    >
      {children}
    </div>
  );
}
