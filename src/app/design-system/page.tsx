import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToastDemo } from "./toast-demo";

const swatches = [
  ["background", "bg-background"],
  ["surface-muted", "bg-surface-muted"],
  ["secondary", "bg-secondary"],
  ["border", "bg-border"],
  ["input-border", "bg-input-border"],
  ["muted-foreground", "bg-muted-foreground"],
  ["foreground", "bg-foreground"],
  ["primary", "bg-primary"],
  ["success", "bg-success"],
  ["warning", "bg-warning"],
  ["danger", "bg-danger"],
] as const;

const sampleConversations = [
  { visitor: "Visitor 4821", topic: "Delivery times", status: "Answered" },
  { visitor: "Visitor 4820", topic: "Refund for order", status: "Needs human" },
  { visitor: "Visitor 4819", topic: "Opening hours", status: "Answered" },
];

export default function DesignSystemPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Design system</h1>
        <p className="text-muted-foreground">
          The building blocks every dashboard screen is made from. Sample data
          only.
        </p>
      </div>

      <Section title="Colour tokens">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {swatches.map(([name, cls]) => (
            <li key={name} className="flex items-center gap-2 text-sm">
              <span
                aria-hidden="true"
                className={`size-8 shrink-0 rounded-md border border-border ${cls}`}
              />
              <code className="font-mono text-xs">{name}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typography">
        <div className="flex flex-col gap-3">
          <p className="text-3xl font-semibold tracking-tight">
            Page title · 30px semibold
          </p>
          <p className="text-xl font-semibold">Section title · 20px semibold</p>
          <p className="text-lg font-semibold">Card title · 18px semibold</p>
          <p>Body text · 16px. Used for most reading content.</p>
          <p className="text-sm text-muted-foreground">
            Secondary text · 14px muted. Hints, descriptions, metadata.
          </p>
          <p className="font-mono text-sm">Monospace · IDs and code</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid gap-6 sm:grid-cols-2">
          <Input label="Business name" placeholder="Rosa's Bakery" required />
          <Input
            label="Website"
            type="url"
            placeholder="https://example.com"
            hint="We read your public pages to train the agent."
          />
          <Input
            label="Support email"
            type="email"
            defaultValue="not-an-email"
            error="Enter an email address like name@example.com."
          />
          <Input label="Plan" defaultValue="Starter" disabled />
        </div>
      </Section>

      <Section title="Card">
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle as="h3">Website assistant</CardTitle>
            <CardDescription>Published · 128 conversations</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            Answers questions about delivery, returns and opening hours.
          </CardContent>
          <CardFooter>
            <Button size="sm">Open</Button>
            <Button size="sm" variant="ghost">
              Test
            </Button>
          </CardFooter>
        </Card>
      </Section>

      <Section title="Table">
        <Table>
          <TableCaption>Recent conversations (sample data)</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Visitor</TableHead>
              <TableHead>Topic</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sampleConversations.map((row) => (
              <TableRow key={row.visitor}>
                <TableCell className="font-medium">{row.visitor}</TableCell>
                <TableCell>{row.topic}</TableCell>
                <TableCell>{row.status}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      <Section title="Dialog">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="danger">Delete agent</Button>
          </DialogTrigger>
          <DialogContent
            title="Delete this agent?"
            description="Visitors will stop seeing it on your website. Conversations are kept."
          >
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="danger">Delete</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Section>

      <Section title="Toast">
        <ToastDemo />
      </Section>

      <Section title="Empty state">
        <EmptyState
          headingLevel="h3"
          title="No knowledge sources yet"
          description="Add your website or upload a document so your agent has something to answer from."
          action={<Button>Add a source</Button>}
        />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
