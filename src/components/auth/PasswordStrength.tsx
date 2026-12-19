import { CheckCircle2, Circle } from "lucide-react";

export interface StrengthRule {
  label: string;
  test: (value: string) => boolean;
}

export function PasswordStrength({ password, rules, filledClassByScore }: {
  password: string;
  rules: StrengthRule[];
  filledClassByScore: string[];
}) {
  const passed = rules.filter((rule) => rule.test(password)).length;
  return (
    <>
      <div className="flex gap-1" role="progressbar" aria-label="Password requirements met"
        aria-valuemin={0} aria-valuemax={rules.length} aria-valuenow={passed}>
        {rules.map((rule, index) => (
          <span key={rule.label}
            className={`h-1 flex-1 rounded-full transition-colors ${index < passed ? filledClassByScore[passed] : "bg-border"}`} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Password requirements">
        {rules.map((rule) => {
          const valid = rule.test(password);
          const Icon = valid ? CheckCircle2 : Circle;
          return (
            <li key={rule.label} className={`flex items-center gap-1 ${valid ? "text-success" : "text-muted-foreground"}`}>
              <Icon className="size-3" aria-hidden="true" />
              <span className="sr-only">{valid ? "Met: " : "Required: "}</span>
              {rule.label}
            </li>
          );
        })}
      </ul>
    </>
  );
}
