import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export interface StrengthRule {
  label: string;
  test: (value: string) => boolean;
}

interface PasswordStrengthProps {
  password: string;
  rules: StrengthRule[];
  filledClassByScore: string[];
  emptyClassName?: string;
  showStrengthLabel?: boolean;
  strengthLabels?: string[];
  getStrengthLabelClassName?: (passedRules: number) => string;
  validIconClassName?: string;
  invalidIconClassName?: string;
}

export function PasswordStrength({
  password,
  rules,
  filledClassByScore,
  emptyClassName = "bg-muted/30",
  showStrengthLabel = false,
  strengthLabels,
  getStrengthLabelClassName,
  validIconClassName = "text-success",
  invalidIconClassName = "text-muted-foreground/70",
}: PasswordStrengthProps) {
  if (!password) return null;

  const passedRules = rules.filter((rule) => rule.test(password)).length;
  const strengthLabel = strengthLabels?.[passedRules] ?? "";

  return (
    <div className="mt-2 space-y-2">
      <div className="flex gap-1">
        {rules.map((_, index) => (
          <div
            key={index}
            className={cn(
              "h-1 flex-1 rounded-full transition-all duration-300",
              index < passedRules
                ? filledClassByScore[passedRules] ?? filledClassByScore[filledClassByScore.length - 1]
                : emptyClassName,
            )}
          />
        ))}
      </div>

      {showStrengthLabel && passedRules > 0 && strengthLabel ? (
        <p
          className={cn(
            "text-xs font-medium",
            getStrengthLabelClassName?.(passedRules),
          )}
        >
          {strengthLabel}
        </p>
      ) : null}

      <ul className="space-y-1">
        {rules.map((rule) => {
          const isValid = rule.test(password);
          return (
            <li key={rule.label} className="flex items-center gap-1.5 text-xs">
              {isValid ? (
                <CheckCircle2 className={cn("h-3.5 w-3.5", validIconClassName)} />
              ) : (
                <XCircle className={cn("h-3.5 w-3.5", invalidIconClassName)} />
              )}
              <span
                className={cn(
                  "text-muted-foreground/70",
                  isValid && "text-muted-foreground",
                )}
              >
                {rule.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}