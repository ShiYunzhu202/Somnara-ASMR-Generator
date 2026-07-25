import { apiFetch } from "./client.js";

export interface Subscriber {
  id: number;
  email: string;
}

export async function subscribeEmail(email: string): Promise<Subscriber> {
  return apiFetch<Subscriber>("/api/subscribe", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
