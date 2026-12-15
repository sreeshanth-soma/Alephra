"use client";

import { useEffect, useState } from "react";

/** An instant in the viewer's own time zone. The server doesn't know it, so this fills in after load. */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(
      new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
    );
  }, [iso]);
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}
