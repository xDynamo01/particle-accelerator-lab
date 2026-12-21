export async function task(mode: string, inputs: unknown) {
  const base = "/api/v1/jobs/";
  const res = await fetch(base + mode, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(inputs),
  });
  let job = await res.json();
  if (!res.ok)
    throw Error(
      typeof job.detail === "string"
        ? job.detail
        : (job.detail?.[0]?.msg ?? "Entradas inválidas."),
    );
  while (["queued", "running", "saving"].includes(job.state)) {
    await new Promise((resolve) => setTimeout(resolve, 160));
    const response = await fetch(base + job.id);
    job = await response.json();
  }
  if (!job.result)
    throw Error(job.error || job.detail || "Execução interrompida.");
  const response = await fetch(
    "/api/v1/" +
      (["refine", "run"].includes(mode) ? "runs/" : "studies/") +
      job.result,
  );
  const result = await response.json();
  if (!response.ok) throw Error(result.detail);
  return result;
}
