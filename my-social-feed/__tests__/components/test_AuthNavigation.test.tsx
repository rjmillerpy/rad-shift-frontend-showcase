import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AuthForm from "@/components/AuthForm";
import api from "@/lib/api";

const mockPush = jest.fn();
let mockParams = new URLSearchParams();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockParams,
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

jest.mock("@/lib/account", () => ({}));

const post = api.post as jest.MockedFunction<typeof api.post>;

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  mockParams = new URLSearchParams();
});

function credentials() {
  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: "reader" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "my-password" },
  });
}

describe("Account navigation", () => {
  test.each([
    "https://elsewhere.example/",
    "//elsewhere.example/",
    "/\\elsewhere.example/",
    "/\n/elsewhere.example/",
    "javascript:alert(1)",
    "feed",
  ])("ignores unsafe redirect %j", async (redirect) => {
    mockParams.set("redirect", redirect);
    post.mockResolvedValueOnce({ data: { access_token: "token" } });

    render(<AuthForm mode="login" />);
    expect(screen.getByRole("link", { name: "Sign Up" })).toHaveAttribute(
      "href", "/signup",
    );

    credentials();
    fireEvent.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/"));
  });

  it("preserves a local destination through both entrance links", async () => {
    const destination = "/feed?mode=chronicle&page=2";
    mockParams.set("redirect", destination);
    const encoded = encodeURIComponent(destination);

    const { unmount } = render(<AuthForm mode="signup" />);
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href", `/login?redirect=${encoded}`,
    );
    unmount();

    post.mockResolvedValueOnce({
      data: { access_token: "token", email_verified: false },
    });

    render(<AuthForm mode="login" />);
    expect(screen.getByRole("link", { name: "Sign Up" })).toHaveAttribute(
      "href", `/signup?redirect=${encoded}`,
    );
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href", "/forgot-password",
    );

    credentials();
    await userEvent.type(screen.getByLabelText("Password"), "{enter}");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(destination));
    expect(localStorage.getItem("email_verified")).toBe("false");
  });

  it("shows and hides the password without submitting", () => {
    render(<AuthForm mode="login" />);
    const password = screen.getByLabelText("Password");

    expect(password).toHaveAttribute("autocomplete", "current-password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
    expect(post).not.toHaveBeenCalled();
  });

  it("prevents duplicate requests while login is pending", () => {
    post.mockReturnValueOnce(new Promise(() => {}));
    render(<AuthForm mode="login" />);
    credentials();

    const button = screen.getByRole("button", { name: "Login" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("uses the signup autocomplete values and retains the redirect", async () => {
    mockParams.set("redirect", "/settings/account");
    post.mockResolvedValueOnce({ data: {} });

    render(<AuthForm mode="signup" />);
    expect(screen.getByLabelText("Username")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Birthdate")).toHaveAttribute("autocomplete", "bday");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");

    credentials();
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "reader@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Birthdate"), {
      target: { value: "2000-05-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign Up" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(
      "/login?redirect=%2Fsettings%2Faccount",
    ));
    expect(screen.getByRole("status")).toHaveTextContent("check your email");
  });
});
