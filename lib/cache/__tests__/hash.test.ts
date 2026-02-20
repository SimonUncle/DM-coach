// lib/cache/__tests__/hash.test.ts
import { describe, it, expect } from "vitest";
import { generateInputHash } from "../index";

describe("generateInputHash", () => {
  it("같은 입력에 같은 해시를 생성한다", () => {
    const hash1 = generateInputHash("메시지", "work", "soft", "의도");
    const hash2 = generateInputHash("메시지", "work", "soft", "의도");
    expect(hash1).toBe(hash2);
  });

  it("다른 입력에 다른 해시를 생성한다", () => {
    const hash1 = generateInputHash("메시지1", "work", "soft");
    const hash2 = generateInputHash("메시지2", "work", "soft");
    expect(hash1).not.toBe(hash2);
  });

  it("intention 없어도 동작한다", () => {
    const hash = generateInputHash("메시지", "work", "soft");
    expect(hash).toBeTruthy();
    expect(typeof hash).toBe("string");
  });
});
