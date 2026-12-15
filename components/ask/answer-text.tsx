import markdownit from "markdown-it";

// Answers come as short markdown: paragraphs, lists, bold. Raw HTML is escaped, and markdown-it refuses
// javascript:, vbscript: and file: links, so the output is safe to insert.
const md = markdownit({ html: false, linkify: true, typographer: false, breaks: false });

/** One answer, set in the answer styles from globals.css. Values are shown as written, without colouring. */
export function AnswerText({ text }: { text: string }) {
  return <div className="answer" dangerouslySetInnerHTML={{ __html: md.render(text) }} />;
}
