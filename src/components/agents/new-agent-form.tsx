"use client";

import { useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createAgentAction } from "@/lib/agents/actions";
import { AGENT_NAME_MAX } from "@/lib/agents/config";
import { initialAgentFormState } from "@/lib/agents/form-state";
import {
  isTemplateKey,
  TEMPLATE_KEYS,
  TEMPLATES,
  type TemplateKey,
} from "@/lib/agents/templates";
import { useFormAction } from "@/lib/forms/use-form-action";

export function NewAgentForm({
  defaultTemplate,
  businessName,
}: {
  defaultTemplate: TemplateKey;
  businessName: string;
}) {
  const { state, formProps, pending } = useFormAction(
    createAgentAction,
    initialAgentFormState,
  );
  const [selected, setSelected] = useState(defaultTemplate);
  const template = TEMPLATES[selected];
  const { instructions } = template.config(businessName);

  return (
    <form {...formProps} className="flex flex-col gap-6">
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      <Select
        label="Type of business"
        name="template"
        required
        hint={template.description}
        defaultValue={defaultTemplate}
        onChange={(event) => {
          const { value } = event.target;
          if (isTemplateKey(value)) setSelected(value);
        }}
      >
        {TEMPLATE_KEYS.map((key) => (
          <option key={key} value={key}>
            {TEMPLATES[key].label}
          </option>
        ))}
      </Select>
      {instructions && (
        <section
          aria-labelledby="template-preview"
          className="flex flex-col gap-2 rounded-lg border border-border bg-surface-muted p-4 text-sm"
        >
          <h2 id="template-preview" className="font-medium">
            Your agent will start with these instructions
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {instructions.split("\n").map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            You can edit them after creating the agent.
          </p>
        </section>
      )}
      <Input
        label="Agent name"
        name="name"
        required
        maxLength={AGENT_NAME_MAX}
        defaultValue="Support assistant"
        hint="Customers will see this name in the chat."
        error={state.fieldErrors?.name}
      />
      <Button type="submit" loading={pending} className="sm:self-start">
        Create agent
      </Button>
    </form>
  );
}
