"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeEqual } from "@/lib/auth";

export async function login(formData: FormData) {
  const password = formData.get("password");
  const { AUTH_PASSWORD, AUTH_TOKEN } = process.env;

  if (!AUTH_PASSWORD || !AUTH_TOKEN) {
    console.error("[auth] AUTH_PASSWORD or AUTH_TOKEN is not set, sign-in is off");
    redirect("/login?error=setup");
  }

  if (typeof password !== "string" || !safeEqual(password, AUTH_PASSWORD)) {
    redirect("/login?error=1");
  }

  (await cookies()).set("auth", AUTH_TOKEN, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });

  redirect("/");
}
