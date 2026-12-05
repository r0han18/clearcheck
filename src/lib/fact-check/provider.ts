export type Provider =
  | {
      name: "gemini";
      apiKey: string;
      model: string;
      baseUrl: string;
    }
  | {
      name: "openai";
      apiKey: string;
      model: string;
      baseUrl: string;
    };

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_OPENAI_MODEL = "gpt-4.1-mini";

export function resolveProvider(): Provider | null {
  const requestedProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAIKey = process.env.OPENAI_API_KEY?.trim();

  if (
    requestedProvider &&
    requestedProvider !== "gemini" &&
    requestedProvider !== "openai"
  ) {
    console.error(
      `Unsupported AI_PROVIDER "${requestedProvider}". Use "gemini" or "openai".`,
    );
    return null;
  }

  const useGemini =
    requestedProvider === "gemini" ||
    (!requestedProvider && !openAIKey && Boolean(geminiKey));

  if (useGemini) {
    if (!geminiKey) {
      console.error("AI_PROVIDER=gemini requires GEMINI_API_KEY.");
      return null;
    }

    return {
      name: "gemini",
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
      baseUrl:
        process.env.GEMINI_BASE_URL?.trim().replace(/\/+$/, "") ||
        "https://generativelanguage.googleapis.com/v1beta/openai",
    };
  }

  if (!openAIKey) return null;

  return {
    name: "openai",
    apiKey: openAIKey,
    model: process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
    baseUrl:
      process.env.OPENAI_BASE_URL?.trim().replace(/\/+$/, "") ||
      "https://api.openai.com/v1",
  };
}