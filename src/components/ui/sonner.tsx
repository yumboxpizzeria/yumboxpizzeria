import { Toaster as Sonner } from "sonner";
import { CircleCheck } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      icons={{ success: <CircleCheck className="h-4 w-4 text-success" /> }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-[#111827] group-[.toaster]:border-border group-[.toaster]:border-l-[3px] group-[.toaster]:border-l-primary group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-[#4B5563]",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
