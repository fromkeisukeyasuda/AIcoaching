import { notFound } from "next/navigation";
import { getEssayProblem } from "@/lib/essay/problems";
import EssayPractice from "./EssayPractice";

export default async function EssayProblemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const problem = getEssayProblem(id);
  if (!problem) notFound();
  return <EssayPractice key={problem.id} problem={problem} />;
}
