"use client";

import { useState, useTransition, type ChangeEvent } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { initialFormState } from "@/lib/forms/form-state";
import { useFormAction } from "@/lib/forms/use-form-action";
import {
  addPageAction,
  cancelUploadAction,
  finishUploadAction,
  prepareUploadAction,
} from "@/lib/knowledge/actions";
import { checkFile, FILE_ACCEPT } from "@/lib/knowledge/limits";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

import { TextSourceForm } from "./text-source-form";

const KINDS = [
  { value: "faq", label: "A question and answer" },
  { value: "file", label: "A file (PDF, Word or text)" },
  { value: "url", label: "A web page" },
  { value: "text", label: "A text you type or paste" },
] as const;
type Kind = (typeof KINDS)[number]["value"];

export function AddSource() {
  const [kind, setKind] = useState<Kind>("faq");
  return (
    <div className="flex flex-col gap-6">
      <Select
        label="What do you want to add?"
        value={kind}
        onChange={(event) => setKind(event.target.value as Kind)}
      >
        {KINDS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      {kind === "file" && <FileForm />}
      {kind === "url" && <PageForm />}
      {(kind === "faq" || kind === "text") && (
        <TextSourceForm key={kind} type={kind} />
      )}
    </div>
  );
}

function PageForm() {
  const { state, formProps, pending } = useFormAction(
    addPageAction,
    initialFormState,
  );
  return (
    <form {...formProps} className="flex flex-col gap-4">
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      <Input
        label="Page address"
        name="url"
        required
        inputMode="url"
        autoComplete="url"
        placeholder="example.com/services"
        hint="Only this one page is read, not the rest of the website. Add pages you own or have permission to use."
        error={state.fieldErrors?.url}
      />
      <Button type="submit" loading={pending} className="sm:self-start">
        Add page
      </Button>
    </form>
  );
}

function FileForm() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0] ?? null;
    setFile(chosen);
    const check = chosen && checkFile(chosen.name, chosen.size);
    setError(check && !check.ok ? check.error : undefined);
  }

  function upload() {
    if (!file) return setError("Choose a file.");
    const check = checkFile(file.name, file.size);
    if (!check.ok) return setError(check.error);
    setError(undefined);

    startTransition(async () => {
      const prepared = await prepareUploadAction(file.name, file.size);
      if (!prepared.ok) return setError(prepared.error);

      // Straight to private storage, using the one-time permission.
      const { error: uploadError } = await createSupabaseBrowserClient()
        .storage.from("knowledge")
        .uploadToSignedUrl(
          prepared.path,
          prepared.token,
          // Browsers often don't know a file's type, so state it.
          new File([file], "upload", { type: prepared.mimeType }),
        );
      if (uploadError) {
        await cancelUploadAction(prepared.sourceId);
        return setError(
          "The upload didn't finish. Check your internet connection and try again.",
        );
      }
      const result = await finishUploadAction(prepared.sourceId);
      // On success the action has already moved to the list.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        label="File"
        type="file"
        required
        accept={FILE_ACCEPT}
        onChange={choose}
        disabled={pending}
        hint="PDF, Word (.docx) or text (.txt), up to 10 MB. Customers may see this information, so don't upload private documents."
        error={error}
      />
      <Button onClick={upload} loading={pending} className="sm:self-start">
        {pending ? "Uploading" : "Upload file"}
      </Button>
    </div>
  );
}
