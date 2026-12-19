"use client";

import { useEffect, useRef } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveAgentAction } from "@/lib/agents/actions";
import {
  AGENT_NAME_MAX,
  DESCRIPTION_MAX,
  FALLBACK_MAX,
  GREETING_MAX,
  INSTRUCTIONS_MAX,
  KEYWORDS_MAX,
  TONES,
  WIDGET_POSITIONS,
  type AgentDraft,
} from "@/lib/agents/config";
import { initialAgentFormState } from "@/lib/agents/form-state";
import { useFormAction } from "@/lib/forms/use-form-action";

/** Edits an agent's draft. "Publish" saves the form first, then goes live. */
export function AgentEditor({
  agentId,
  draft,
  readOnly,
}: {
  agentId: string;
  draft: AgentDraft;
  readOnly: boolean;
}) {
  const { state, formProps, pending } = useFormAction(
    saveAgentAction,
    initialAgentFormState,
  );
  const errors = state.fieldErrors ?? {};
  const { config } = draft;

  // The form is long: after a failed save, jump to the first problem.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.fieldErrors) {
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
    }
  }, [state]);

  return (
    <form {...formProps} ref={formRef} className="flex flex-col gap-6">
      <input type="hidden" name="agentId" value={agentId} />
      {/* The key rebuilds the fields when the SAVED draft changes (e.g. an
          older version was restored), so they never show stale values. */}
      <fieldset
        key={JSON.stringify(draft)}
        disabled={readOnly}
        className="flex min-w-0 flex-col gap-6"
      >
        <legend className="sr-only">Agent settings</legend>
        <Section title="Basics">
          <Input
            label="Agent name"
            name="name"
            required
            maxLength={AGENT_NAME_MAX}
            defaultValue={draft.name}
            hint="Customers will see this name in the chat."
            error={errors.name}
          />
          <Input
            label="Description (optional)"
            name="description"
            maxLength={DESCRIPTION_MAX}
            defaultValue={draft.description}
            hint="A note for your team. Customers don't see it."
            error={errors.description}
          />
        </Section>

        <Section title="How it talks">
          <Select
            label="Tone"
            name="tone"
            required
            defaultValue={config.tone}
            error={errors.tone}
          >
            {TONES.map((tone) => (
              <option key={tone.value} value={tone.value}>
                {tone.label}: {tone.hint.toLowerCase()}
              </option>
            ))}
          </Select>
          <Textarea
            label="Greeting"
            name="greeting"
            required
            rows={2}
            maxLength={GREETING_MAX}
            defaultValue={config.greeting}
            hint="The first message a customer sees."
            error={errors.greeting}
          />
          <Textarea
            label="Instructions"
            name="instructions"
            rows={10}
            maxLength={INSTRUCTIONS_MAX}
            defaultValue={config.instructions}
            hint="What your agent should and shouldn't do, in plain words. Don't put passwords or private information here."
            error={errors.instructions}
          />
        </Section>

        <Section title="When it can't help">
          <Textarea
            label="Fallback message"
            name="fallbackMessage"
            required
            rows={2}
            maxLength={FALLBACK_MAX}
            defaultValue={config.fallbackMessage}
            hint="Sent when the agent doesn't know the answer."
            error={errors.fallbackMessage}
          />
          <Textarea
            label="Hand-off words"
            name="escalationKeywords"
            rows={2}
            defaultValue={config.escalationKeywords.join(", ")}
            hint={`If a customer uses one of these, the chat is flagged for a person. Separate with commas, up to ${KEYWORDS_MAX}.`}
            error={errors.escalationKeywords}
          />
        </Section>

        <Section title="Chat widget">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Colour"
              name="color"
              type="color"
              required
              defaultValue={config.widget.color}
              error={errors.color}
            />
            <Select
              label="Position"
              name="position"
              required
              defaultValue={config.widget.position}
              error={errors.position}
            >
              {WIDGET_POSITIONS.map((position) => (
                <option key={position.value} value={position.value}>
                  {position.label}
                </option>
              ))}
            </Select>
          </div>
        </Section>
      </fieldset>

      {!readOnly && (
        <div className="flex flex-col gap-4">
          {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
          {state.success && <FormAlert tone="info">{state.success}</FormAlert>}
          <div className="flex flex-wrap gap-3">
            {/* First in the form, so pressing Enter saves and never publishes. */}
            <Button
              type="submit"
              name="intent"
              value="save"
              variant="secondary"
              disabled={pending}
            >
              Save draft
            </Button>
            <Button
              type="submit"
              name="intent"
              value="publish"
              loading={pending}
            >
              Publish
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {title === "Chat widget" && (
          <CardDescription>
            Used when the website widget is available.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}
