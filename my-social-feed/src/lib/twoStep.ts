import api from "./api";

export type LoginResult = {
  access_token: string;
  email_verified: boolean;
  deletion_cancelled: boolean;
  second_step_pass: string | null;
};

export type TwoStepStatus = {
  on: boolean;
  backup_codes_left: number;
  required: boolean;
};

export type TwoStepSetup = {
  setup_link: string;
  key: string;
};

type BackupCodes = {
  codes: string[];
};

export async function loginWithCode(
  secondStepPass: string,
  code: string,
): Promise<LoginResult> {
  const { data } = await api.post<LoginResult>("/auth/login/code", {
    second_step_pass: secondStepPass,
    code,
  });
  return data;
}

export async function getTwoStep(): Promise<TwoStepStatus> {
  const { data } = await api.get<TwoStepStatus>("/auth/two-step");
  return data;
}

export async function startTwoStep(password: string): Promise<TwoStepSetup> {
  const { data } = await api.post<TwoStepSetup>("/auth/two-step/start", {
    password,
  });
  return data;
}

export async function confirmTwoStep(code: string): Promise<string[]> {
  const { data } = await api.post<BackupCodes>("/auth/two-step/confirm", {
    code,
  });
  return data.codes;
}

export async function makeBackupCodes(
  password: string,
  code: string,
): Promise<string[]> {
  const { data } = await api.post<BackupCodes>("/auth/two-step/backup-codes", {
    password,
    code,
  });
  return data.codes;
}

export async function turnOffTwoStep(
  password: string,
  code: string,
): Promise<string> {
  const { data } = await api.post<{ message: string }>("/auth/two-step/off", {
    password,
    code,
  });
  return data.message;
}
