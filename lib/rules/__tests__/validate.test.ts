// lib/rules/__tests__/validate.test.ts
import { describe, it, expect } from "vitest";
import { validateInput } from "../validate";

describe("validateInput", () => {
  it("유효한 입력을 통과시킨다", () => {
    const result = validateInput({
      message: "오늘까지 가능?",
      relation: "work",
      tone: "professional",
    });
    expect(result.valid).toBe(true);
  });

  it("빈 메시지를 거부한다", () => {
    const result = validateInput({
      message: "",
      relation: "work",
      tone: "soft",
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("메시지");
  });

  it("500자 초과 메시지를 거부한다", () => {
    const result = validateInput({
      message: "가".repeat(501),
      relation: "work",
      tone: "soft",
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("500");
  });

  it("200자 초과 의도를 거부한다", () => {
    const result = validateInput({
      message: "테스트",
      intention: "가".repeat(201),
      relation: "work",
      tone: "soft",
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("200");
  });

  it("잘못된 relation을 거부한다", () => {
    const result = validateInput({
      message: "테스트",
      relation: "invalid" as any,
      tone: "soft",
    });
    expect(result.valid).toBe(false);
  });

  it("잘못된 tone을 거부한다", () => {
    const result = validateInput({
      message: "테스트",
      relation: "work",
      tone: "invalid" as any,
    });
    expect(result.valid).toBe(false);
  });
});
