// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://www.shop.example.com/" }
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  allChoices,
  clearCookies,
  isAllowed,
  parseConsent,
  readConsentCookie,
  serializeConsent,
  writeConsentCookie,
  type ConsentConfig,
} from "../src/index.js";

const config: ConsentConfig = {
  categories: [
    { id: "analytics", title: "Analytics", description: "", cookies: ["_ga*", "plausible"] },
    { id: "marketing", title: "Marketing", description: "" },
  ],
};

beforeEach(() => {
  for (const part of document.cookie.split("; ")) {
    const name = part.split("=")[0];
    document.cookie = `${name}=; Path=/; Max-Age=0`;
    document.cookie = `${name}=; Path=/; Max-Age=0; Domain=example.com`;
  }
});

describe("parseConsent", () => {
  it("reads back what was saved", () => {
    const value = serializeConsent({ analytics: true, marketing: false }, config);
    const expected = { status: "decided", choices: { analytics: true, marketing: false } };
    expect(parseConsent(value, config)).toEqual(expected);
    expect(parseConsent(decodeURIComponent(value), config)).toEqual(expected); // as Next gives it
  });

  it("asks again when the version or the categories change", () => {
    const value = serializeConsent(allChoices(config, true), config);
    expect(parseConsent(value, { ...config, version: 2 }).status).toBe("undecided");
    const more = [...config.categories, { id: "video", title: "", description: "" }];
    expect(parseConsent(value, { categories: more }).status).toBe("undecided");
  });

  it.each([
    undefined,
    null,
    "",
    "not json",
    "%E0%A4%A",
    "null",
    "5",
    "[]",
    "{",
    '{"v":1}',
    '{"v":1,"c":null}',
    '{"v":"1","c":{"analytics":true,"marketing":true}}',
    '{"v":1,"c":{"analytics":"true","marketing":1}}',
  ])("never reads %j as a yes", (value) => {
    const state = parseConsent(value, config);
    expect(state).toEqual({ status: "undecided" });
    expect(isAllowed(state, "analytics")).toBe(false);
  });

  it("is not fooled by built-in property names", () => {
    const odd = { categories: [{ id: "constructor", title: "", description: "" }] };
    expect(parseConsent('{"v":1,"c":{}}', odd).status).toBe("undecided");
    const state = parseConsent(serializeConsent({ analytics: true }, config), config);
    expect(isAllowed(state, "constructor")).toBe(false);
  });
});

describe("cookies", () => {
  it("writes a cookie it can read", () => {
    expect(readConsentCookie(config).status).toBe("undecided");
    writeConsentCookie({ analytics: true }, config);
    expect(readConsentCookie(config)).toEqual({
      status: "decided",
      choices: { analytics: true, marketing: false },
    });
  });

  it.each([
    ["example.com", true],
    [".example.com", true],
    ["other.com", false],
    ["ample.com", false],
  ])("with cookieDomain %s, sets Domain: %s", (cookieDomain, expected) => {
    const set = vi.spyOn(document, "cookie", "set");
    writeConsentCookie({}, { ...config, cookieDomain });
    expect(set.mock.calls[0]![0].includes("; Domain=example.com")).toBe(expected);
    expect(set.mock.calls[0]![0]).toContain("; Secure");
    set.mockRestore();
  });

  it("deletes a category's cookies, wherever they were set, and no others", () => {
    document.cookie = "_ga=1; Path=/; Domain=example.com";
    document.cookie = "_ga_ABC=1; Path=/; Domain=shop.example.com";
    document.cookie = "plausible=1; Path=/";
    document.cookie = "plausible2=1; Path=/";
    document.cookie = "basket=1; Path=/";
    clearCookies([config.categories[0]!]);
    expect(document.cookie.split("; ").sort()).toEqual(["basket=1", "plausible2=1"]);
  });
});
