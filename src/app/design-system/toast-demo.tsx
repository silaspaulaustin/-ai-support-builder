"use client";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        onClick={() =>
          toast({ title: "Draft saved", description: "Your changes are kept." })
        }
      >
        Show toast
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast({
            title: "Agent published",
            description: "Visitors now see the new version.",
            variant: "success",
          })
        }
      >
        Show success
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast({
            title: "Couldn't save",
            description: "Check your connection and try again.",
            variant: "error",
          })
        }
      >
        Show error
      </Button>
    </div>
  );
}
