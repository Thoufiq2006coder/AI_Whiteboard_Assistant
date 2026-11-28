// StepChecklist – real honest step tracker for the processing screen
import { Check, Loader2 } from 'lucide-react';

export type StepStatus = 'pending' | 'active' | 'done';

export interface Step {
  label: string;
  status: StepStatus;
}

interface Props {
  steps: Step[];
}

export function StepChecklist({ steps }: Props) {
  return (
    <ol className="space-y-3" aria-label="Processing steps">
      {steps.map((step, i) => (
        <li key={i} className="flex items-center gap-3">
          <span
            className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
              step.status === 'done'
                ? 'bg-emerald-500'
                : step.status === 'active'
                ? 'bg-primary'
                : 'bg-border'
            }`}
            aria-hidden="true"
          >
            {step.status === 'done' ? (
              <Check className="w-3.5 h-3.5 text-white" />
            ) : step.status === 'active' ? (
              <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-text-secondary/40" />
            )}
          </span>
          <span
            className={`text-sm font-medium ${
              step.status === 'done'
                ? 'text-emerald-700'
                : step.status === 'active'
                ? 'text-text'
                : 'text-text-secondary'
            }`}
          >
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
