import api from "./api";
import { clearSignIn } from "./session";

/** Every account screen talks to the API through these. Errors are Axios errors. */

export type Account = { username: string; email: string | null; email_verified: boolean };

/** One sign-in. Times are Unix seconds; `device` is a short label like "Firefox on Linux". */
export type SignIn = {
  id: number;
  device: string;
  created_at: number;
  last_used_at: number;
  current: boolean;
};

type Message = { message: string };

export async function getAccount(): Promise<Account> {
  return (await api.get<Account>("/auth/account")).data;
}

export async function listSignIns(): Promise<SignIn[]> {
  return (await api.get<{ sessions: SignIn[] }>("/auth/sessions")).data.sessions;
}

export async function endSignIn(id: number): Promise<void> {
  await api.delete(`/auth/sessions/${id}`);
}

/** Always answers the same, whether or not anyone has this address. */
export async function requestPasswordReset(email: string): Promise<string> {
  return (await api.post<Message>("/auth/forgot-password", { email })).data.message;
}

/** Signs the account out everywhere. */
export async function resetPassword(token: string, password: string): Promise<string> {
  return (await api.post<Message>("/auth/reset-password", { token, password })).data.message;
}

/** Signs out every other device; this one stays in. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
  const body = { current_password: currentPassword, new_password: newPassword };
  return (await api.put<Message>("/auth/password", body)).data.message;
}

/** Sends a link to the new address. Nothing changes until it is opened. */
export async function requestEmailChange(email: string, password: string): Promise<string> {
  return (await api.post<Message>("/auth/email", { email, password })).data.message;
}

export async function confirmEmail(token: string): Promise<string> {
  return (await api.post<Message>("/auth/email/confirm", { token })).data.message;
}

/** Ends this sign-in on the server too. Signed out here even if the server can't be reached. */
export async function signOut(): Promise<void> {
  try {
    await Promise.all([api.post("/auth/logout"), clearSignIn()]);
  } catch {
    clearSignIn();
  }
}

export async function signOutEverywhere(): Promise<void> {
  await api.post("/auth/logout-everywhere");
  clearSignIn();
}
