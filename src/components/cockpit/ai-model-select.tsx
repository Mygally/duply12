import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { aiModels, aiModelSchema, type AiModel } from "@/lib/ai-models";

export function AiModelSelect({ value, onChange, disabled = false, label }: {
  value: AiModel;
  onChange: (model: AiModel) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="min-w-0 space-y-1 text-xs">
      <span>{label}</span>
      <Select value={value} disabled={disabled} onValueChange={(next) => onChange(aiModelSchema.parse(next))}>
        <SelectTrigger aria-label={label} className="w-full min-w-0 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {aiModels.map((model) => <SelectItem key={model.id} value={model.id}>{model.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}