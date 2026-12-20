"use client";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { initialFormState } from "@/lib/forms/form-state";
import { useFormAction } from "@/lib/forms/use-form-action";
import { addTextAction, updateTextAction } from "@/lib/knowledge/actions";
import { TITLE_MAX, TYPED_TEXT_MAX } from "@/lib/knowledge/limits";
import type { TypedSource } from "@/lib/knowledge/validation";

/** Adds, or with `source` edits, a question and answer or a text. */
export function TextSourceForm({
  type,
  source,
  readOnly = false,
}: {
  type: TypedSource;
  source?: { id: string; title: string; content: string };
  readOnly?: boolean;
}) {
  const { state, formProps, pending } = useFormAction(
    source ? updateTextAction : addTextAction,
    initialFormState,
  );
  const isFaq = type === "faq";

  return (
    <form {...formProps} className="flex flex-col gap-4">
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      {state.success && <FormAlert tone="info">{state.success}</FormAlert>}
      <input type="hidden" name="type" value={type} />
      {source && <input type="hidden" name="sourceId" value={source.id} />}
      <fieldset
        disabled={readOnly}
        className="flex min-w-0 flex-col gap-4 border-0"
      >
        <legend className="sr-only">
          {isFaq ? "Question and answer" : "Text"}
        </legend>
        <Input
          label={isFaq ? "Question" : "Title"}
          name="title"
          required
          maxLength={TITLE_MAX}
          placeholder={isFaq ? "Do you offer free quotes?" : "Returns policy"}
          defaultValue={source?.title}
          error={state.fieldErrors?.title}
        />
        <Textarea
          label={isFaq ? "Answer" : "Text"}
          name="content"
          required
          rows={isFaq ? 4 : 12}
          maxLength={TYPED_TEXT_MAX}
          defaultValue={source?.content}
          hint="Customers may see this information. Don't include passwords or private details."
          error={state.fieldErrors?.content}
        />
      </fieldset>
      {!readOnly && (
        <Button type="submit" loading={pending} className="sm:self-start">
          {source ? "Save changes" : "Add"}
        </Button>
      )}
    </form>
  );
}
