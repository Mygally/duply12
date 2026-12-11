import { z } from "zod";

export const aiModelIds = [
  "openai/gpt-6-sol",
  "openai/gpt-6.1-terra",
  "openai/gpt-6-luna",
  "openai/gpt-6-astra",
] as const;
export type AiModel = (typeof aiModelIds)[number];
export const defaultAiModel: AiModel = "openai/gpt-6-sol";
export const aiModelSchema = z.enum(aiModelIds).default(defaultAiModel);
export const aiModels = [
  { id: aiModelIds[0], label: "GPT-6 Sol" },
  { id: aiModelIds[1], label: "GPT-6.1 Terra" },
  { id: aiModelIds[2], label: "GPT-6 Luna" },
  { id: aiModelIds[3], label: "GPT-6 Astra" },
];