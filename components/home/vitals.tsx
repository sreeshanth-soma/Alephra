"use client";

import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CareVital } from "@/lib/care/load";
import { formatDate } from "@/lib/reports/format";
import { ConfirmDelete, Field, FormDialog, todayHere, useSave } from "@/components/care/shared";

/** Add blood pressure, pulse, SpO2, weight or temperature as measured at home. */
export function AddVitals({ className }: { className?: string }) {
  const save = useSave();
  const num = (id: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <Field label={label} htmlFor={id}>
      <Input id={id} type="number" inputMode="decimal" {...props} />
    </Field>
  );
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm" className={`gap-2 ${className ?? ""}`}>
          <Plus className="h-4 w-4" aria-hidden />
          Add vitals
        </Button>
      }
      title="Add vitals"
      description="Heart rate and SpO2 are needed; the rest are optional."
      submit="Save vitals"
      onSubmit={(form) => {
        const sys = String(form.get("systolic") ?? "").trim(),
          dia = String(form.get("diastolic") ?? "").trim();
        if (!sys !== !dia) return Promise.resolve("Enter both blood pressure numbers, or neither.");
        return save("/api/vitals", {
          method: "POST",
          json: {
            date: form.get("date"),
            heartRate: form.get("heartRate"),
            spo2: form.get("spo2"),
            systolic: sys,
            diastolic: dia,
            weight: form.get("weight"),
            temperature: form.get("temperature"),
          },
        });
      }}
    >
      <Field label="Date" htmlFor="vt-date">
        <Input id="vt-date" name="date" type="date" required defaultValue={todayHere()} max={todayHere()} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {num("vt-hr", "Heart rate, bpm", { name: "heartRate", required: true, min: 20, max: 250, step: 1, inputMode: "numeric" })}
        {num("vt-spo2", "SpO2, %", { name: "spo2", required: true, min: 50, max: 100, step: 1, inputMode: "numeric" })}
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Blood pressure, mmHg, optional</legend>
        <div className="grid grid-cols-2 gap-3">
          <Input
            name="systolic"
            type="number"
            inputMode="numeric"
            min={50}
            max={260}
            step={1}
            aria-label="Systolic, the upper number"
            placeholder="Upper, e.g. 120"
          />
          <Input
            name="diastolic"
            type="number"
            inputMode="numeric"
            min={30}
            max={160}
            step={1}
            aria-label="Diastolic, the lower number"
            placeholder="Lower, e.g. 80"
          />
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        {num("vt-weight", "Weight, kg, optional", { name: "weight", min: 1, max: 400, step: "any" })}
        {num("vt-temp", "Temperature, °C, optional", { name: "temperature", min: 30, max: 45, step: "any" })}
      </div>
    </FormDialog>
  );
}

const cell = (v: number | null, unit = "") => (v === null ? "" : `${v}${unit}`);

function downloadCsv(vitals: CareVital[]) {
  const rows = [
    ["Date", "Systolic (mmHg)", "Diastolic (mmHg)", "Heart rate (bpm)", "SpO2 (%)", "Weight (kg)", "Temperature (°C)"],
    ...vitals.map((v) => [
      v.date,
      cell(v.systolic),
      cell(v.diastolic),
      String(v.heartRate),
      String(v.spo2),
      cell(v.weight),
      cell(v.temperature),
    ]),
  ];
  // A byte order mark so Excel reads the degree sign.
  const blob = new Blob(["﻿" + rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `alephra-vitals-${todayHere()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Every vitals entry, newest first, each with Delete; and the lot as a CSV file. Folded under Measured by you. */
export function VitalsEntries({ vitals }: { vitals: CareVital[] }) {
  const newest = [...vitals].reverse();
  return (
    <details className="group mt-3 border-t border-border pt-3">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">Every vitals entry ({vitals.length})</span>
        <span className="hidden group-open:inline">Hide the entries</span>
      </summary>
      <div className="mt-2 overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[620px] text-sm tabular-nums">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-left text-[13px] text-muted-foreground">
              <th scope="col" className="px-4 py-2.5 font-medium">
                Date
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Blood pressure
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Pulse
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                SpO2
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Weight
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Temperature
              </th>
              <th scope="col" className="px-4 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {newest.map((v) => (
              <tr key={v.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-normal">
                  {formatDate(v.date)}
                </th>
                <td className="whitespace-nowrap px-4 py-2">{v.systolic !== null && v.diastolic !== null ? `${v.systolic}/${v.diastolic} mmHg` : ""}</td>
                <td className="whitespace-nowrap px-4 py-2">{v.heartRate} bpm</td>
                <td className="whitespace-nowrap px-4 py-2">{v.spo2}%</td>
                <td className="whitespace-nowrap px-4 py-2">{cell(v.weight, " kg")}</td>
                <td className="whitespace-nowrap px-4 py-2">{cell(v.temperature, " °C")}</td>
                <td className="px-4 py-1 text-right">
                  <ConfirmDelete
                    title="Delete these vitals?"
                    description={`The entry for ${formatDate(v.date)} will be removed from your account.`}
                    action="Delete entry"
                    url={`/api/vitals?id=${encodeURIComponent(v.id)}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={() => downloadCsv(newest)}>
        <Download className="h-4 w-4" aria-hidden />
        Download CSV
      </Button>
    </details>
  );
}
