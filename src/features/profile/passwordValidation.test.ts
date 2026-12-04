import { describe, test, expect } from "@jest/globals";
import { getPasswordRules, validatePasswordChange } from "./passwordValidation";

describe("Change Password validation", () => {
  test("a strong new password meets every rule", () => {
    const rules = getPasswordRules("oldPass1", "newPass99");

    expect(rules.every((rule) => rule.met)).toBe(true);
  });

  test("a short password without a number fails those two rules", () => {
    const rules = getPasswordRules("oldPass1", "abc");

    expect(rules[0].met).toBe(false);
    expect(rules[1].met).toBe(false);
  });

  test("the new password cannot be the same as the current one", () => {
    const rules = getPasswordRules("samePass1", "samePass1");

    expect(rules[2].met).toBe(false);
  });

  test("shows an error for every empty or wrong field", () => {
    const errors = validatePasswordChange("", "short", "different");

    expect(errors.current).toBe("Enter your current password");
    expect(errors.next).toBe("New password does not meet the rules below");
    expect(errors.confirm).toBe("Passwords do not match");
  });

  test("returns no errors when everything is correct", () => {
    expect(validatePasswordChange("oldPass1", "newPass99", "newPass99")).toEqual({});
  });
});
