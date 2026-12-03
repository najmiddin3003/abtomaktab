import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { QuestionEditor } from "@/features/admin/question-editor";
import { editorOptions } from "@/features/admin/editor-data";

export const metadata: Metadata = { title: "Yangi savol — admin" };

export default async function NewQuestion() {
  const opts = await editorOptions();
  return (
    <div>
      <PageHeader eyebrow="Savollar" title="Yangi savol" description="Yangi savol tekshiruv holatida yaratiladi. Rasmiy manba bilan solishtirilgach tasdiqlang." />
      <QuestionEditor
        initial={{ code: "", text: "", options: ["", "", ""], correctIndex: 0, explanation: "", category: opts.categories[0]?.slug ?? "", difficulty: 2, ruleRef: "", source: opts.sources[0]?.name ?? "", signCode: "", imageUrl: "", scene: "", animated: false, status: "REVIEW", ticketNo: null, ticketPos: null }}
        {...opts}
        reports={[]}
        history={[]}
      />
    </div>
  );
}
