import axios from "axios";
import api from "./api";
import { clearSignIn } from "./session";

type DeletionResponse = {
  message: string;
  erase_at: number;
};

function readBlob(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") return blob.text();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Reading the response failed."));
    reader.onabort = () => reject(new Error("Reading the response was cancelled."));
    reader.readAsText(blob);
  });
}

async function requestExport(password: string) {
  try {
    return await api.post<Blob>(
      "/auth/export",
      { password },
      { responseType: "blob" },
    );
  } catch (reason: unknown) {
    // Axios also returns JSON error responses as blobs for this request.
    if (axios.isAxiosError(reason) && reason.response?.data instanceof Blob) {
      try {
        reason.response.data = JSON.parse(await readBlob(reason.response.data));
      } catch {
        // Preserve the original Axios error for the usual fallback message.
      }
    }
    throw reason;
  }
}

export async function downloadAccountData(
  password: string,
  username: string,
): Promise<void> {
  const response = await requestExport(password);
  const disposition = response.headers?.["content-disposition"];
  const filename = typeof disposition === "string"
    ? /filename="([^"]+)"/i.exec(disposition)?.[1]
    : undefined;

  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");

  try {
    link.href = url;
    link.download = filename || `radshift-data-${username}.zip`;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Give the browser time to start reading the download.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function deleteAccount(password: string): Promise<number> {
  const { data } = await api.post<DeletionResponse>(
    "/auth/delete-account",
    { password },
  );

  clearSignIn();
  return data.erase_at;
}
