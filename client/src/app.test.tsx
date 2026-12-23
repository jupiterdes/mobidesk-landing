import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerSchema } from "../../shared/schemas";
import { TIERS } from "../../shared/ranks";
import { BoardTable } from "./components/board";
import { CookieNotice } from "./components/layout";
import { BeforeAfter } from "./components/project";
import { SkillEditor } from "./components/skills";
import { Button, Field, FormError, Input, Load, VerifiedTag } from "./components/ui";
import { api, ApiError, query } from "./lib/api";
import { ToastProvider, useForm } from "./lib/hooks";
import type { BoardRow } from "./lib/types";

const show = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}><ToastProvider><MemoryRouter>{ui}</MemoryRouter></ToastProvider></QueryClientProvider>);
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const row = (rank: number, more: Partial<BoardRow> = {}): BoardRow => ({ rank, username: `user-${rank}`, name: `Person ${rank}`, headline: "", track: "DEVELOPER", batch: 2027, college: "Test College", avatar: null, isSample: false, accounts: [], score: 100 - rank, delta: null, tier: TIERS[0]!, ...more });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("api", () => {
  it("fetches a new CSRF token and retries once", async () => {
    const f = vi.fn().mockResolvedValueOnce(reply(403, { error: { code: "CSRF", message: "x" } })).mockResolvedValueOnce(reply(200, { csrf: "fresh", user: null })).mockResolvedValueOnce(reply(200, { ok: true }));
    vi.stubGlobal("fetch", f);
    await expect(api.post("/x", { a: 1 })).resolves.toEqual({ ok: true });
    expect(f.mock.calls[2]![1].headers["x-csrf-token"]).toBe("fresh");
  });
  it("explains blocked cookies after the retry fails too", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/auth/me") ? reply(200, { csrf: "fresh", user: null }) : reply(403, { error: { code: "COOKIES", message: "x" } })));
    show(<CookieNotice />);
    expect(screen.queryByRole("alert")).toBeNull();
    await expect(api.post("/auth/demo")).rejects.toMatchObject({ code: "COOKIES" });
    expect((await screen.findByRole("alert")).textContent).toContain("blocking cookies");
  });
  it("turns network failures into a readable error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError()));
    await expect(api.get("/x")).rejects.toMatchObject({ code: "OFFLINE" });
  });
  it("leaves empty values out of query strings", () => expect(query({ a: "", b: undefined, c: 2 })).toBe("?c=2"));
});

function Signup({ send }: { send: () => Promise<unknown> }) {
  const f = useForm(registerSchema, { name: "", email: "", password: "" }, send);
  return <form {...f.form}>{(["name", "email", "password"] as const).map((k) => <Field key={k} label={k} error={f.error(k)}><Input value={f.values[k]} onChange={(e) => f.set(k, e.target.value)} /></Field>)}<FormError error={f.problem} /><Button type="submit" busy={f.busy}>Go</Button></form>;
}
describe("forms", () => {
  it("focuses the first problem on submit and never while typing", async () => {
    const send = vi.fn();
    show(<Signup send={send} />);
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(document.activeElement).toBe(screen.getByLabelText("name"));
    await userEvent.type(screen.getByLabelText("name"), "Asha Nair");
    expect((screen.getByLabelText("name") as HTMLInputElement).value).toBe("Asha Nair");
    expect(send).not.toHaveBeenCalled();
  });
  it("shows field errors from the server", async () => {
    show(<Signup send={() => Promise.reject(new ApiError(409, "CONFLICT", "x", { email: "Already used" }))} />);
    await userEvent.type(screen.getByLabelText("name"), "Asha"); await userEvent.type(screen.getByLabelText("email"), "a@example.com"); await userEvent.type(screen.getByLabelText("password"), "long enough password");
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    await screen.findByText("Already used");
    expect(screen.getByLabelText("email").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("components", () => {
  it("is a real table that marks the current user, sample data and platforms", () => {
    show(<BoardTable rows={[1, 2, 3, 4, 5].map((n) => row(n, { isSample: true, accounts: [{ provider: "codeforces", value: 1500, points: 110 }] }))} me="user-5" />);
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(6);
    expect(rows[5]!.textContent).toContain("(you)");
    expect(within(rows[1]!).getAllByText("Codeforces").length).toBeGreaterThan(0);
    expect(screen.getByText("Sample")).toBeTruthy();
  });
  it("shows the platform's own number when ranking by one platform", () => {
    show(<BoardTable rows={[row(1, { accounts: [{ provider: "kaggle", value: 3, points: 200 }] })]} platform="kaggle" />);
    expect(screen.getAllByText("Master").length).toBeGreaterThan(0);
    expect(screen.getByRole("columnheader", { name: "Level on Kaggle" })).toBeTruthy();
  });
  it("pins the current user's row when it is on another page", () => {
    show(<BoardTable rows={[row(1)]} me="user-40" pinned={row(40)} />);
    expect(screen.getByText("Your position")).toBeTruthy();
  });
  it("separates verified from self-reported", () => {
    show(<><VerifiedTag v={{ by: "Dr. Rao", at: "2026-03-04T00:00:00Z" }} /><VerifiedTag v={null} /></>);
    expect(screen.getByText(/Verified by Dr. Rao, 4 Mar 2026/)).toBeTruthy();
    expect(screen.getByText("Self-reported")).toBeTruthy();
  });
  it("offers a retry when loading fails", async () => {
    const refetch = vi.fn();
    show(<Load q={{ error: new Error("No connection"), refetch }}>{() => null}</Load>);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });
  it("compares images with a keyboard-friendly slider", () => {
    show(<BeforeAfter before="/a.png" after="/b.png" title="Form" />);
    expect(screen.getByRole("slider", { name: "Compare before and after" }).getAttribute("aria-valuetext")).toBe("50% before");
  });
  it("refuses to add the same skill twice", async () => {
    const change = vi.fn();
    show(<SkillEditor value={[{ name: "React", level: 60 }]} onChange={change} />);
    await userEvent.type(screen.getByLabelText("New skill"), "react{Enter}");
    expect(change).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText("New skill")); await userEvent.type(screen.getByLabelText("New skill"), "Go{Enter}");
    await waitFor(() => expect(change).toHaveBeenCalledWith([{ name: "React", level: 60 }, { name: "Go", level: 50 }]));
  });
});
