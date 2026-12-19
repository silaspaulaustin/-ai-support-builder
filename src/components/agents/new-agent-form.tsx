"use client";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createAgentAction } from "@/lib/agents/actions";
import { AGENT_NAME_MAX } from "@/lib/agents/config";
import { initialAgentFormState } from "@/lib/agents/form-state";
import {
  TEMPLATE_KEYS,
  TEMPLATES,
  type TemplateKey,
} from "@/lib/agents/templates";
import { useFormAction } from "@/lib/forms/use-form-action";

export function NewAgentForm({
  defaultTemplate,
}: {
  defaultTemplate: TemplateKey;
}) {
  const { state, formProps, pending } = useFormAction(
    createAgentAction,
    initialAgentFormState,
  );

  return (
    <form {...formProps} className="flex flex-col gap-6">
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">Template</legend>
        {TEMPLATE_KEYS.map((key) => (
          <label
            key={key}
            className="grid cursor-pointer grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-lg border border-input-border bg-surface p-4 text-sm has-checked:border-primary has-checked:bg-surface-muted has-focus-visible:outline-2 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name="template"
              value={key}
              defaultChecked={key === defaultTemplate}
              className="mt-1 accent-primary"
            />
            <span className="font-medium">{TEMPLATES[key].label}</span>
            <span className="col-start-2 text-muted-foreground">
              {TEMPLATES[key].description}
            </span>
          </label>
        ))}
      </fieldset>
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
