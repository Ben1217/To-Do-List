import { Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <EmptyState
      icon={<Compass size={28} />}
      title="This page doesn’t exist"
      action={
        <Link href="/" className={buttonClassName("primary")}>
          Go to the dashboard
        </Link>
      }
    >
      The link may be old or mistyped. Your tasks are safe.
    </EmptyState>
  );
}
