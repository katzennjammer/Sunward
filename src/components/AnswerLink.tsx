"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { usePrefs } from "@/components/PrefsProvider";

/**
 * A link to the answer form (/share). Signed out, it asks you to sign in
 * first and then opens the form, instead of letting you write an answer and
 * only asking at the end.
 */
export function AnswerLink({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const { user, accounts, openSignin } = usePrefs();
  const router = useRouter();
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (user || !accounts || e.defaultPrevented) return;
    e.preventDefault();
    openSignin({
      title: "Sign in to answer",
      cta: "Sign in",
      intro: "One person, one voice: answers come from real, signed-in people.",
      onSignedIn: () => router.push(href),
    });
  };
  return <Link href={href} onClick={click} {...rest} />;
}
