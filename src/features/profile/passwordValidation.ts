export type PasswordField = "current" | "next" | "confirm";

export type PasswordRule = {
  label: string;
  met: boolean;
};

export function getPasswordRules(current: string, next: string): PasswordRule[] {
  return [
    { label: "At least 8 characters", met: next.length >= 8 },
    { label: "Contains a number", met: /\d/.test(next) },
    {
      label: "Different from your current password",
      met: next.length > 0 && next !== current,
    },
  ];
}

export function validatePasswordChange(
  current: string,
  next: string,
  confirm: string,
): Partial<Record<PasswordField, string>> {
  const errors: Partial<Record<PasswordField, string>> = {};

  if (!current) {
    errors.current = "Enter your current password";
  }

  if (!getPasswordRules(current, next).every((rule) => rule.met)) {
    errors.next = "New password does not meet the rules below";
  }

  if (confirm !== next) {
    errors.confirm = "Passwords do not match";
  }

  return errors;
}
