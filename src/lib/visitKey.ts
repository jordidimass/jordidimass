import { createHash, timingSafeEqual } from "node:crypto";

export const KEY_COOKIE = "jd-visits";

const digest = (text: string) => createHash("sha256").update(text).digest();
const secret = () => process.env.VISITS_KEY ?? "";

export function isKey(given: string): boolean {
  return secret().length >= 16 && timingSafeEqual(digest(given), digest(secret()));
}

export const passFor = () => digest(`pass:${secret()}`).toString("hex");

export function isPass(given: string | undefined): boolean {
  return !!given && secret().length >= 16 && timingSafeEqual(digest(given), digest(passFor()));
}
