"use client";

import { useEffect, useState } from "react";

const WITH_WEEKDAY: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" };

/** An instant in the viewer's own time zone. The server doesn't know it, so this fills in after load. */
export function LocalTime({ iso, className, options = WITH_WEEKDAY }: { iso: string; className?: string; options?: Intl.DateTimeFormatOptions }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(new Date(iso).toLocaleString("en-IN", options));
  }, [iso, options]);
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}
