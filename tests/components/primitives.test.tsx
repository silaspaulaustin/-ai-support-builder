import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { axeViolations } from "../setup/axe";

describe("Button", () => {
  it("is a non-submitting button by default and handles clicks", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is disabled and marked busy while loading", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Saving" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders its child element when asChild is set", () => {
    render(
      <Button asChild>
        <a href="/agents">Agents</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Agents" });
    expect(link).toHaveAttribute("href", "/agents");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has no axe violations across variants", async () => {
    const { container } = render(
      <div>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button loading>Loading</Button>
      </div>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Input", () => {
  it("is labelled and links its hint", () => {
    render(<Input label="Website" hint="Your public site." />);
    const input = screen.getByLabelText("Website");
    expect(input).toHaveAccessibleDescription("Your public site.");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks errors invalid and announces hint and error together", () => {
    render(<Input label="Email" hint="For alerts." error="Enter an email." />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("For alerts. Enter an email.");
  });

  it("passes required to the input and keeps the label name clean", () => {
    render(<Input label="Business name" required />);
    expect(
      screen.getByRole("textbox", { name: "Business name" }),
    ).toBeRequired();
  });

  it("accepts typing", async () => {
    render(<Input label="Name" />);
    const input = screen.getByLabelText("Name");
    await userEvent.type(input, "Rosa");
    expect(input).toHaveValue("Rosa");
  });

  it("has no axe violations in normal and error states", async () => {
    const { container } = render(
      <form>
        <Input label="Website" hint="Hint" />
        <Input label="Email" error="Enter an email." required />
        <Input label="Plan" disabled defaultValue="Starter" />
      </form>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Select", () => {
  const options = (
    <>
      <option value="" disabled>
        Choose one
      </option>
      <option value="a">Alpha</option>
      <option value="b">Beta</option>
    </>
  );

  it("is labelled, required and selectable", async () => {
    render(
      <Select label="Industry" required defaultValue="">
        {options}
      </Select>,
    );
    const select = screen.getByRole("combobox", { name: "Industry" });
    expect(select).toBeRequired();
    await userEvent.selectOptions(select, "b");
    expect(select).toHaveValue("b");
  });

  it("marks errors invalid and announces them", () => {
    render(
      <Select label="Industry" error="Choose your industry." defaultValue="">
        {options}
      </Select>,
    );
    const select = screen.getByRole("combobox", { name: "Industry" });
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("Choose your industry.");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <form>
        <Select label="Industry" hint="Pick the closest." defaultValue="">
          {options}
        </Select>
        <Select label="Plan" error="Required." required defaultValue="a">
          {options}
        </Select>
      </form>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Card", () => {
  it("renders an h2 title by default and supports other levels", async () => {
    const { container } = render(
      <main>
        <h1>Page</h1>
        <Card>
          <CardHeader>
            <CardTitle>Agent</CardTitle>
            <CardDescription>Published</CardDescription>
          </CardHeader>
          <CardContent>Body</CardContent>
          <CardFooter>
            <Button>Open</Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle as="h3">Nested</CardTitle>
          </CardHeader>
        </Card>
      </main>,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Agent" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 3, name: "Nested" }),
    ).toBeVisible();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Table", () => {
  it("renders a captioned table with column headers", async () => {
    const { container } = render(
      <Table>
        <TableCaption>Conversations</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Visitor</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Visitor 1</TableCell>
            <TableCell>Answered</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByRole("table", { name: "Conversations" })).toBeVisible();
    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(2);
    expect(headers[0]).toHaveAttribute("scope", "col");
    expect(screen.getByRole("cell", { name: "Answered" })).toBeVisible();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("EmptyState", () => {
  it("shows title, description and action, with a decorative icon", async () => {
    const { container } = render(
      <EmptyState
        icon={<svg data-testid="icon" />}
        title="No agents yet"
        description="Create your first agent."
        action={<Button>Create agent</Button>}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "No agents yet" }),
    ).toBeVisible();
    expect(screen.getByText("Create your first agent.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Create agent" })).toBeVisible();
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
