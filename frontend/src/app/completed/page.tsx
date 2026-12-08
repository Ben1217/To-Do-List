import type { Metadata } from "next";
import { CompletedView } from "@/components/views/CompletedView";

export const metadata: Metadata = { title: "Completed" };

export default function CompletedPage() {
  return <CompletedView />;
}
