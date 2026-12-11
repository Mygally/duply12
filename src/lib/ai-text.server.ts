import { streamResponse, type OpenAIResponsesFields } from "@lovable.dev/ai-gateway";
import { aiModelSchema, type AiModel } from "./ai-models";

type TextRequest = Pick<OpenAIResponsesFields, "instructions" | "text"> & { input: string };

// Literal slugs let the SDK validate each model's request contract separately.
export function streamSelectedText(model: AiModel, request: TextRequest) {
  const reasoning = { effort: "low" } as const;
  switch (aiModelSchema.parse(model)) {
    case "openai/gpt-6-sol":
      return streamResponse({ ...request, reasoning, model: "openai/gpt-6-sol" });
    case "openai/gpt-6.1-terra":
      return streamResponse({ ...request, reasoning, model: "openai/gpt-6.1-terra" });
    case "openai/gpt-6-luna":
      return streamResponse({ ...request, reasoning, model: "openai/gpt-6-luna" });
    case "openai/gpt-6-astra":
      return streamResponse({ ...request, reasoning, model: "openai/gpt-6-astra" });
  }
}