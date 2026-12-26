# ProviderForm

Add a provider: pick one, paste its key, Test and save. Used on the Providers page and on home when nothing is set up.

- The choices (Anthropic, OpenAI, OpenRouter, Ollama, Other; `lib/providerPresets.ts`) are a radio group and stay put. The picked one's form unfolds under them (`variants.banner`) and a click moves focus to its first empty field; arrow keys move the choice and keep focus there.
- A known provider asks only for its key; name, base URL and "free" fold under "Name and address". Ollama and Other show them from the start.

- URL and key in mono. Help text promises the key is encrypted at rest. Test before Save; Save is the one primary.
