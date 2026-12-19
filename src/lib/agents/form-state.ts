/** What the agent Server Actions return to their forms. */
export type AgentFormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

export const initialAgentFormState: AgentFormState = {};
