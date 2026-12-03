import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminSaveDeadline } from "@/lib/schulomat/admin.functions";
import { deadlinesQuery } from "@/lib/schulomat/queries";
import { states, type Level } from "@/lib/schulomat/model";

const levelLabel: Record<Level, string> = { primary: "Grundschule", secondary: "Weiterführend" };

export function DeadlineAdmin({ pin }: { pin: string }) {
  const { data: list = [] } = useQuery(deadlinesQuery);
  const queryClient = useQueryClient();
  const saveFn = useServerFn(adminSaveDeadline);
  const [state, setState] = useState("Bremen");
  const [level, setLevel] = useState<Level>("secondary");
  const [period, setPeriod] = useState("");
  const [steps, setSteps] = useState("");
  useEffect(() => {
    const hit = list.find((d) => d.state === state && d.level === level);
    setPeriod(hit?.period ?? "");
    setSteps(hit?.steps ?? "");
  }, [list, state, level]);
  const save = useMutation({
    mutationFn: () => saveFn({ data: { pin, state, level, period, steps } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["deadlines"] }),
  });
  return (
    <section className="mb-8 rounded-lg border border-border p-4">
      <h2 className="mb-1 text-lg font-bold">Anmeldefristen je Bundesland</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Nur Bundesländer mit eingetragenem Zeitraum zeigen den Frist-Stern. Leeres Feld = kein Hinweis.
      </p>
      <div className="overflow-x-auto">
        <table className="compare-table mb-4">
          <thead>
            <tr>
              <th>Bundesland</th>
              <th>Stufe</th>
              <th>Zeitraum</th>
              <th>Schritte</th>
            </tr>
          </thead>
          <tbody>
            {list.filter((d) => d.period.trim()).map((d) => (
              <tr key={d.state + d.level}>
                <th>
                  <button
                    type="button"
                    className="text-left underline"
                    onClick={() => {
                      setState(d.state);
                      setLevel(d.level);
                    }}
                  >
                    {d.state}
                  </button>
                </th>
                <td>{levelLabel[d.level]}</td>
                <td>{d.period}</td>
                <td>{d.steps.split("\n").filter(Boolean).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            Bundesland{" "}
            <select className="field w-auto" value={state} onChange={(e) => setState(e.target.value)}>
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Schulstufe{" "}
            <select
              className="field w-auto"
              value={level}
              onChange={(e) => setLevel(e.target.value as Level)}
            >
              <option value="secondary">Weiterführend</option>
              <option value="primary">Grundschule</option>
            </select>
          </label>
        </div>
        <label className="text-sm">
          Anmeldezeitraum
          <textarea className="field min-h-20" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </label>
        <label className="text-sm">
          Ablauf (ein Schritt pro Zeile)
          <textarea className="field min-h-24" value={steps} onChange={(e) => setSteps(e.target.value)} />
        </label>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={save.isPending}>
            <Save /> {save.isPending ? "Speichere …" : "Frist speichern"}
          </Button>
          {save.isSuccess && <span className="text-sm text-primary">Gespeichert.</span>}
          {save.isError && <span className="text-sm text-destructive">Speichern fehlgeschlagen.</span>}
        </div>
      </form>
    </section>
  );
}
