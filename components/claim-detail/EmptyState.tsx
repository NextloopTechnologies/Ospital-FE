import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  description?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonProps["variant"];
  /** shows a spinner on the button while the action runs */
  actionLoading?: boolean;
  className?: string;
  /** anything the action needs under it, such as an error */
  children?: React.ReactNode;
};

/** The one card a tab shows when its data loaded and there is nothing in it. */
export default function EmptyState({ title, description, actionLabel, onAction, actionVariant = "default", actionLoading = false, className, children }: Props) {
  return (
    <div data-slot="empty-state" className={cn("flex flex-col items-center justify-center rounded-xl border bg-card px-6 py-11 text-center shadow-card", className)}>
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      {description && <p className="mt-3 max-w-md break-words text-sm text-muted-foreground">{description}</p>}
      {actionLabel && (
        <Button type="button" size="lg" variant={actionVariant} loading={actionLoading} onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      )}
      {children}
    </div>
  );
}
