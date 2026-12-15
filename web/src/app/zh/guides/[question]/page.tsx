import { notFound } from "next/navigation";
import { isQuestion, questionMetadata, questionSlugs } from "@/lib/fee-questions";
import { FeeQuestionView } from "@/components/views/FeeQuestionView";

type Props = { params: Promise<{ question: string }> };

export function generateStaticParams() {
  return questionSlugs.map((question) => ({ question }));
}

export async function generateMetadata({ params }: Props) {
  return questionMetadata((await params).question, "zh");
}

export default async function Page({ params }: Props) {
  const { question } = await params;
  if (!isQuestion(question)) notFound();
  return <FeeQuestionView slug={question} locale="zh" />;
}
