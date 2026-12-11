import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { aiModels } from "@/lib/ai-models";
import { AiModelSelect } from "./ai-model-select";

it.each(aiModels)("transmet le choix utilisateur $id", ({ id, label }) => {
  const onChange = vi.fn();
  const { unmount } = render(<AiModelSelect value={id === "openai/gpt-6-sol" ? "openai/gpt-6-luna" : "openai/gpt-6-sol"} onChange={onChange} label="Modèle IA" />);
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Modèle IA" }), { key: "Enter" });
  fireEvent.click(screen.getByRole("option", { name: label }));
  expect(onChange).toHaveBeenCalledWith(id);
  unmount();
});