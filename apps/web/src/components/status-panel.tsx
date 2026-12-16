import type { ReactNode } from "react";

export function StatusPanel({
  title,
  children,
  kind = "empty",
}: {
  title: string;
  children?: ReactNode;
  kind?: "empty" | "loading" | "error";
}) {
  return (
    <div
      className="view-message"
      data-kind={kind}
      role={kind === "error" ? "alert" : "status"}
    >
      <p className="view-message-title">{title}</p>
      {children}
    </div>
  );
}
