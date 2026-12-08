import type { Metadata } from "next";
import { TasksView } from "@/components/views/TasksView";

export const metadata: Metadata = { title: "My Tasks" };

export default function TasksPage() {
  return <TasksView />;
}
