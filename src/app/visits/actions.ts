"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkRateLimit } from "@/lib/rateLimit";
import { isKey, KEY_COOKIE, passFor } from "@/lib/visitKey";

export async function enterKey(form: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const given = String(form.get("key") ?? "").trim().slice(0, 200);
  if (!checkRateLimit(`visits:${ip}`) || !isKey(given)) redirect("/visits?wrong=1");
  (await cookies()).set(KEY_COOKIE, passFor(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/visits",
    maxAge: 60 * 60 * 24 * 90,
  });
  redirect("/visits");
}
