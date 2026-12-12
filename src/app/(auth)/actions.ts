"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { toFieldErrors, type FieldErrors } from "@/lib/entities/validation";

export type AuthFormState = {
  status: "idle" | "error" | "check-email";
  message?: string;
  fieldErrors?: FieldErrors;
};

export const initialAuthState: AuthFormState = { status: "idle" };

const credentialsSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Use 72 characters or fewer."),
});

const signUpSchema = credentialsSchema.extend({
  displayName: z
    .string()
    .trim()
    .max(80, "Keep the name to 80 characters or fewer."),
});

function readCredentials(formData: FormData) {
  return {
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    displayName: String(formData.get("displayName") ?? "").trim(),
  };
}

function missingConfiguration(): AuthFormState {
  return {
    status: "error",
    message:
      "This deployment has no Supabase project yet. Add the two values in .env.local, then reload.",
  };
}

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return missingConfiguration();

  const parsed = credentialsSchema.safeParse(readCredentials(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  }

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      status: "error",
      message: "Email or password is not correct.",
    };
  }

  redirect("/workspace");
}

export async function signUpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return missingConfiguration();

  const parsed = signUpSchema.safeParse(readCredentials(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  }

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.displayName || undefined },
    },
  });

  if (error) {
    return {
      status: "error",
      message:
        "The account could not be created. Check the email and try again.",
    };
  }

  if (!data.session) {
    return {
      status: "check-email",
      message:
        "The account is created. Open the confirmation link in your email, then sign in.",
    };
  }

  redirect("/workspace");
}

export async function signOutAction() {
  const supabase = await getSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/sign-in");
}
