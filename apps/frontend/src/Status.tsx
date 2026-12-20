import { useEffect, useState } from "react";
import type { Health } from "../../../packages/contracts";
export function Status() {
  const [status, set] = useState("Conectando…");
  useEffect(() => {
    const check = () =>
      fetch("/api/v1/health", { signal: AbortSignal.timeout(4000) })
        .then((r) => r.json())
        .then((h: Health) =>
          set(
            h.schema_version === 1 && h.status === "ok"
              ? "API online"
              : "API incompatível",
          ),
        )
        .catch(() => set("API offline"));
    void check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span
      role="status"
      style={{ color: status === "API online" ? "#55c9a5" : "#eba44a" }}
    >
      {status}
    </span>
  );
}
