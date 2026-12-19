/** Staying signed in: renewing tokens early, once, and only giving up when the server says so. */

const post = jest.fn();
jest.mock("axios", () => ({
  __esModule: true,
  default: { post: (...args: unknown[]) => post(...args), isAxiosError: (e: { isAxiosError?: boolean }) => Boolean(e?.isAxiosError) },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://api.test" }));

import { accountOf, expiryOf, freshToken, renewToken, storeSignIn } from "@/lib/session";

const NOW = 1_800_000_000_000;

function token(secondsLeft: number, name = "ann"): string {
  const body = btoa(JSON.stringify({ sub: name, exp: NOW / 1000 + secondsLeft }));
  return `h.${body.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}.s`;
}

const answer = (access_token: string) => ({ data: { access_token, email_verified: true } });
const refusal = (status?: number) => ({ isAxiosError: true, response: status ? { status } : undefined });

beforeEach(() => {
  jest.spyOn(Date, "now").mockReturnValue(NOW);
  post.mockReset();
  localStorage.clear();
});

test("reads when a token runs out, and 0 for one it can't read", () => {
  expect(expiryOf(token(60))).toBe(NOW + 60_000);
  expect(expiryOf("tok")).toBe(0);
});

test("knows whose token it is, before and after a renewal", () => {
  expect(accountOf(token(5))).toBe("ann");
  expect(accountOf(token(900))).toBe("ann");
  expect(accountOf("tok")).toBe("tok");
});

test("a token with time left is used as it is", async () => {
  storeSignIn(token(600), true);
  await expect(freshToken()).resolves.toBe(token(600));
  expect(post).not.toHaveBeenCalled();
});

test("one about to run out is renewed, with the cookie", async () => {
  storeSignIn(token(5), true);
  post.mockResolvedValue(answer("new"));
  await expect(freshToken()).resolves.toBe("new");
  expect(post).toHaveBeenCalledWith("http://api.test/auth/refresh", null, { withCredentials: true });
  expect(localStorage.getItem("token")).toBe("new");
});

test("signed-out visitors never ask", async () => {
  await expect(freshToken()).resolves.toBeNull();
  expect(post).not.toHaveBeenCalled();
});

test("requests at the same time share one renewal", async () => {
  storeSignIn(token(-60), true);
  post.mockResolvedValue(answer("new"));
  await expect(Promise.all([freshToken(), freshToken(), renewToken()])).resolves.toEqual(["new", "new", "new"]);
  expect(post).toHaveBeenCalledTimes(1);
});

test("null once the server says the sign-in is over", async () => {
  storeSignIn(token(-60), true);
  post.mockRejectedValue(refusal(401));
  await expect(renewToken()).resolves.toBeNull();
});

test.each([undefined, 500, 429])("trouble reaching the server (%s) keeps the sign-in", async (status) => {
  storeSignIn(token(-60), true);
  post.mockRejectedValue(refusal(status));
  await expect(renewToken()).rejects.toBeDefined();
  await expect(freshToken()).resolves.toBe(token(-60));
  expect(localStorage.getItem("token")).toBe(token(-60));
});

test("a renewal that arrives after signing out doesn't sign back in", async () => {
  storeSignIn(token(-60), true);
  let arrive: (value: unknown) => void = () => {};
  post.mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
  const renewal = renewToken();
  localStorage.clear();
  arrive(answer("new"));
  await expect(renewal).resolves.toBeNull();
  expect(localStorage.getItem("token")).toBeNull();
});
