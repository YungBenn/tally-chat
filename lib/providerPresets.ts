// What the add-provider form fills in for each choice, so a known provider needs only its key.
export type ProviderPreset = {
  id: string;
  label: string;
  hint: string;
  name: string;
  apiStyle: "anthropic" | "openai-compatible";
  baseUrl: string;
  keyUrl?: string; // where its keys are made
  free?: boolean;
  open?: boolean; // the name and URL need the owner's attention, so they show from the start
};

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "anthropic",
    label: "Anthropic",
    hint: "Claude",
    name: "Anthropic",
    apiStyle: "anthropic",
    baseUrl: "https://api.anthropic.com",
    keyUrl: "https://platform.claude.com/settings/keys",
  },
  {
    id: "openai",
    label: "OpenAI",
    hint: "GPT",
    name: "OpenAI",
    apiStyle: "openai-compatible",
    baseUrl: "https://api.openai.com/v1",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    hint: "Any model",
    name: "OpenRouter",
    apiStyle: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    keyUrl: "https://openrouter.ai/keys",
  },
  {
    id: "ollama",
    label: "Ollama",
    hint: "Local models",
    name: "Ollama",
    apiStyle: "openai-compatible",
    baseUrl: "http://localhost:11434/v1",
    free: true,
    open: true,
  },
  {
    id: "other",
    label: "Other",
    hint: "Custom URL",
    name: "",
    apiStyle: "openai-compatible",
    baseUrl: "",
    open: true,
  },
];
