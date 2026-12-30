// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serializeConsent, type ConsentConfig } from "../src/index.js";
import {
  ConsentDialog,
  ConsentGate,
  ConsentProvider,
  ConsentSettingsButton,
  type ConsentDialogProps,
  type ConsentProviderProps,
} from "../src/react.js";

const config: ConsentConfig = {
  categories: [
    { id: "analytics", title: "Analytics", description: "How the site is used." },
    { id: "marketing", title: "Marketing", description: "How our campaigns do." },
  ],
};

beforeEach(() => {
  document.cookie = "consent=; Path=/; Max-Age=0";
  // jsdom has no showModal. The real behaviour is checked in a browser.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

function site(
  provider: Partial<ConsentProviderProps> = {},
  dialog: Partial<ConsentDialogProps> = {},
) {
  return (
    <ConsentProvider config={config} {...provider}>
      <ConsentGate category="analytics" fallback="blocked">
        tracking
      </ConsentGate>
      <ConsentSettingsButton />
      <ConsentDialog policyHref="/cookies" {...dialog} />
    </ConsentProvider>
  );
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const saved = () => decodeURIComponent(document.cookie);

describe("the first visit", () => {
  it("asks, and allows nothing until there is an answer", () => {
    render(site());
    expect(screen.getByRole("dialog", { name: "Your cookie preferences" })).toBeTruthy();
    expect(screen.queryByText("tracking")).toBeNull();
    const analytics = screen.getByRole<HTMLInputElement>("switch", { name: "Analytics" });
    expect(analytics.checked).toBe(false);
  });

  it("accept allows and is remembered", () => {
    render(site());
    click("Accept all");
    expect(screen.getByText("tracking", { exact: false })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    render(site());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("tracking", { exact: false })).toBeTruthy();
  });

  it("reject blocks and is remembered", () => {
    render(site());
    click("Reject all");
    expect(screen.queryByText("tracking", { exact: false })).toBeNull();
    expect(saved()).toContain('"analytics":false');
    cleanup();
    render(site());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("saves a mixed choice and reports it", () => {
    const onSave = vi.fn();
    render(site({ onSave }));
    fireEvent.click(screen.getByRole("switch", { name: "Marketing" }));
    click("Save my choices");
    expect(onSave).toHaveBeenCalledWith({ analytics: false, marketing: true });
  });

  it("stays out of the way when paused", () => {
    render(site({}, { paused: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    click("Cookie settings");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("ignores Escape until a choice is made", () => {
    render(site({}, { firstVisit: "modal" }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });
});

describe("changing your mind", () => {
  it("opens with the saved choices, and closes without changing them", () => {
    document.cookie = `consent=${serializeConsent({ analytics: true }, config)}; Path=/`;
    const before = document.cookie;
    render(site());
    click("Cookie settings");
    const analytics = screen.getByRole<HTMLInputElement>("switch", { name: "Analytics" });
    expect(analytics.checked).toBe(true);
    fireEvent.click(analytics);
    click("Close");
    expect(document.cookie).toBe(before);
    click("Cookie settings");
    expect(screen.getByRole<HTMLInputElement>("switch", { name: "Analytics" }).checked).toBe(true);
  });
});

it("hydrates cleanly with and without the state from the server", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  for (const initialState of [undefined, { status: "undecided" } as const]) {
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(site({ initialState }));
    expect(container.textContent).not.toContain("tracking");
    const root = await act(async () => hydrateRoot(container, site({ initialState })));
    expect(container.querySelector("dialog")?.hasAttribute("open")).toBe(true);
    act(() => root.unmount());
    container.remove();
  }
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});
