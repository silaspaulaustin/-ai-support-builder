import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { axeViolations } from "../setup/axe";

function DeleteDialog({ description }: { description?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Delete agent</Button>
      </DialogTrigger>
      <DialogContent title="Delete this agent?" description={description}>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe("Dialog", () => {
  it("opens as a named, described modal and moves focus inside", async () => {
    render(<DeleteDialog description="This cannot be undone." />);
    await userEvent.click(screen.getByRole("button", { name: "Delete agent" }));

    const dialog = screen.getByRole("dialog", { name: "Delete this agent?" });
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(await axeViolations(document.body)).toEqual([]);
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    render(<DeleteDialog />);
    const trigger = screen.getByRole("button", { name: "Delete agent" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
  });

  it("closes from the Cancel button and the labelled close (X) button", async () => {
    render(<DeleteDialog />);
    await userEvent.click(screen.getByRole("button", { name: "Delete agent" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByRole("button", { name: "Delete agent" }));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
});

function ToastTrigger({ variant }: { variant?: "success" | "error" }) {
  const { toast } = useToast();
  return (
    <Button
      onClick={() =>
        toast({ title: "Agent published", description: "Live now.", variant })
      }
    >
      Publish
    </Button>
  );
}

describe("Toast", () => {
  it("shows a toast with title and description, and dismisses it", async () => {
    render(
      <ToastProvider>
        <ToastTrigger variant="success" />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(await screen.findByText("Agent published")).toBeVisible();
    expect(screen.getByText("Live now.")).toBeVisible();
    expect(await axeViolations(document.body)).toEqual([]);

    await userEvent.click(
      screen.getByRole("button", { name: "Dismiss notification" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Agent published")).not.toBeInTheDocument(),
    );
  });

  it("throws a clear error when used outside the provider", () => {
    // React logs the thrown error; that noise is expected here.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<ToastTrigger />)).toThrow(
      "useToast must be used inside <ToastProvider>.",
    );
    spy.mockRestore();
  });
});
