// The two synthetic patients. P1 is for tuning; P2 is held back for the final numbers (docs/benchmarks.md).
// Each schedule is 40 reports from 2023 to 2026; storyline values are set here, everything else is generated.
// Questions are worded here; their expected answers are computed in questions.ts.
import type { DocEntry, Entry, Medicine, PatientSpec } from "./generate";
import { History, anyValueCheck, dateCheck, textCheck, valueCheck, type Story, type Turn } from "./questions";

const rx = (date: string, facility: string, medicines: Medicine[], notes: string, summary: string): DocEntry => ({
  date, type: "Prescription", facility, medicines, notes, summary,
});
const med = (name: string, dosage: string, frequency: string, duration: string, instructions = ""): Medicine => ({
  name, dosage, frequency, duration, instructions,
});

function monthsBefore(date: string, months: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

/** "What was my X in my latest report?" -> "And about a year before that?" -> "Was I on medicine for it then?" */
function yearBefore(key: string, first: string, third: string, medicine: string) {
  return (h: History): Turn[] | null => {
    const s = h.series(key);
    const last = s.at(-1);
    if (!last) return null;
    const window = s.filter((p) => p.date >= monthsBefore(last.date, 15) && p.date <= monthsBefore(last.date, 9));
    if (!window.length) return null;
    const target = monthsBefore(last.date, 12);
    const closest = window.reduce((a, b) => (Math.abs(+new Date(b.date) - +new Date(target)) < Math.abs(+new Date(a.date) - +new Date(target)) ? b : a));
    return [
      { text: first, checks: [valueCheck(last)] },
      { text: "And about a year before that?", checks: [anyValueCheck(window, "a value 9-15 months earlier")] },
      {
        text: third,
        checks: h.onMedicineBy(medicine, closest.date) ? [textCheck(medicine)] : [{ kind: "negative", label: `not on ${medicine} yet` }],
      },
    ];
  };
}

// ======================= P1: man, 46 =======================
const P1_DOCTOR = "Dr. Arjun Menon, Endocrine Care Clinic";
const P1_GP = "Dr. Meera Iyer, Lakeside Clinic";

const p1Schedule: Entry[] = [
  { date: "2023-01-14", lab: 0, panels: "full", set: { hba1c: 5.6, tsh: 3.1, ldl: 128, tg: 142, vitd: 14.2 } },
  rx("2023-01-20", P1_GP, [med("Cholecalciferol (Vitamin D3)", "60000 IU", "Once weekly", "8 weeks", "After food")],
    "Vitamin D deficiency on the recent checkup. Weekly vitamin D3 for 8 weeks, then repeat vitamin D after 3 months.",
    "A prescription for weekly vitamin D3 for 8 weeks, with a vitamin D test to be repeated after 3 months."),
  { date: "2023-04-18", lab: 1, panels: ["vitd"], set: { vitd: 34.6 } },
  { date: "2023-05-30", lab: 2, panels: ["lipid"], set: { ldl: 136, tg: 158 } },
  { date: "2023-07-12", lab: 1, panels: ["diabetes"], set: { hba1c: 5.8 } },
  { date: "2023-08-22", lab: 0, panels: ["cbc", "esr"] },
  { date: "2023-10-05", lab: 0, panels: ["thyroid"], set: { tsh: 3.4 } },
  { date: "2023-11-15", lab: 2, panels: ["urine"] },
  { date: "2024-01-18", lab: 0, panels: "full", set: { hba1c: 6.0, tsh: 7.4, ldl: 141, tg: 168, vitd: 36.2 } },
  { date: "2024-02-08", lab: 0, panels: ["thyroid"], set: { tsh: 7.8 } },
  rx("2024-02-12", P1_DOCTOR, [med("Levothyroxine", "50 mcg", "Once daily", "3 months", "Empty stomach, 30 minutes before breakfast")],
    "Raised TSH on two tests (7.4 and 7.8). Start levothyroxine 50 mcg. Repeat thyroid profile in 3 months.",
    "Levothyroxine 50 mcg daily was started because of raised TSH. Thyroid tests are to be repeated in 3 months."),
  { date: "2024-05-20", lab: 1, panels: ["thyroid"], set: { tsh: 5.9 } },
  { date: "2024-06-25", lab: 2, panels: ["cbc"], set: { hb: 10.8, mcv: 74.2 } },
  { date: "2024-07-02", lab: 2, panels: ["iron"], set: { iron: 42, tibc: 468, ferritin: 8 } },
  rx("2024-07-05", P1_GP, [
    med("Ferrous Ascorbate", "100 mg", "Once daily", "3 months", "After lunch"),
    med("Levothyroxine", "50 mcg", "Once daily", "Ongoing", "Empty stomach"),
  ], "Low haemoglobin with low ferritin (iron deficiency). Iron tablets for 3 months, then recheck blood count and ferritin.",
    "Iron tablets for 3 months were added for low haemoglobin and ferritin; levothyroxine continues."),
  {
    date: "2024-08-10", type: "Radiology report", facility: "ClearView Imaging",
    notes: "USG ABDOMEN: Liver is mildly enlarged (15.8 cm) with diffusely increased echogenicity, suggestive of grade I fatty liver. Gall bladder is normal with no calculi. Pancreas, spleen and both kidneys are normal in size and echotexture. No free fluid. IMPRESSION: Mild hepatomegaly with grade I fatty liver.",
    summary: "The abdominal ultrasound shows a mildly enlarged liver with grade I fatty changes. The gall bladder, pancreas, spleen and kidneys look normal.",
  },
  { date: "2024-08-28", lab: 0, panels: ["lipid"], set: { ldl: 158, tg: 192 } },
  { date: "2024-09-16", lab: 1, panels: ["thyroid"], set: { tsh: 5.6 } },
  rx("2024-10-03", P1_DOCTOR, [
    med("Atorvastatin", "10 mg", "Once daily at night", "Ongoing"),
    med("Levothyroxine", "50 mcg", "Once daily", "Ongoing", "Empty stomach"),
  ], "LDL 158 mg/dL and grade I fatty liver on ultrasound. Start atorvastatin 10 mg at night. Low-fat diet and 30 minutes of walking daily.",
    "Atorvastatin 10 mg was started for high LDL cholesterol; levothyroxine continues at 50 mcg."),
  { date: "2024-11-12", lab: 2, panels: ["cbc"], set: { hb: 12.4, mcv: 79.5 } },
  { date: "2025-01-16", lab: 0, panels: "full", set: { hba1c: 6.5, tsh: 4.9, ldl: 112, tg: 148, hb: 13.6, mcv: 84, ferritin: 38, iron: 78, tibc: 380, alt: 61, vitd: 38 } },
  rx("2025-01-20", P1_DOCTOR, [
    med("Levothyroxine", "75 mcg", "Once daily", "Ongoing", "Empty stomach, 30 minutes before breakfast"),
    med("Atorvastatin", "10 mg", "Once daily at night", "Ongoing"),
  ], "TSH still above range (4.9) on levothyroxine 50 mcg, so the dose is increased to 75 mcg. HbA1c 6.5%: diet control, repeat HbA1c in 4 months.",
    "The levothyroxine dose was increased from 50 to 75 mcg; atorvastatin continues."),
  { date: "2025-03-25", lab: 1, panels: ["iron"], set: { ferritin: 52, iron: 92, tibc: 340 } },
  { date: "2025-04-22", lab: 1, panels: ["thyroid"], set: { tsh: 2.6 } },
  { date: "2025-05-28", lab: 0, panels: ["diabetes"], set: { hba1c: 6.9 } },
  rx("2025-06-04", P1_DOCTOR, [
    med("Metformin", "500 mg", "Twice daily", "Ongoing", "After breakfast and dinner"),
    med("Levothyroxine", "75 mcg", "Once daily", "Ongoing", "Empty stomach"),
    med("Atorvastatin", "10 mg", "Once daily at night", "Ongoing"),
  ], "HbA1c has risen to 6.9%. Start metformin 500 mg twice daily with food. Repeat HbA1c after 3 to 4 months.",
    "Metformin 500 mg twice daily was started because HbA1c rose to 6.9%; levothyroxine and atorvastatin continue."),
  { date: "2025-06-30", lab: 2, panels: ["lipid"], set: { ldl: 96, tg: 128 } },
  { date: "2025-08-19", lab: 1, panels: ["kft"] },
  { date: "2025-09-14", lab: 2, panels: ["cbc", "dengue"], set: { plt: 0.62, wbc: 3200, ns1: "Positive", crp: 18.6 } },
  {
    date: "2025-09-15", type: "Radiology report", facility: "Greenfield Hospital",
    notes: "CHEST X-RAY (PA VIEW): Both lung fields are clear with no active lesion. Minimal blunting of the right costophrenic angle, suggesting a small right pleural effusion. Heart size is normal. IMPRESSION: Minimal right pleural effusion.",
    summary: "The chest X-ray shows clear lungs with a small amount of fluid at the base of the right lung. The heart size is normal.",
  },
  {
    date: "2025-09-18", type: "Discharge summary", facility: "Greenfield Hospital",
    medicines: [med("Paracetamol", "650 mg", "Up to three times daily if fever", "5 days")],
    notes: "Admitted on 14-09-2025 with high fever, body ache and low platelets. Dengue NS1 antigen positive. Lowest platelet count 41000/cumm on 16-09-2025. Treated with IV fluids and paracetamol; no bleeding. Platelets 98000/cumm at discharge. Condition at discharge: stable. Advice: drink plenty of fluids, avoid painkillers such as ibuprofen or aspirin, repeat CBC after one week.",
    summary: "A 4-day hospital stay for dengue fever with low platelets, treated with fluids. Discharged stable with advice to drink fluids, avoid painkillers like ibuprofen, and repeat a blood count in a week.",
  },
  { date: "2025-09-25", lab: 2, panels: ["cbc"], set: { plt: 1.96, wbc: 6100 } },
  { date: "2025-10-28", lab: 0, panels: ["diabetes"], set: { hba1c: 6.4 } },
  { date: "2026-01-20", lab: 0, panels: "full", set: { hba1c: 6.2, tsh: 2.1, ldl: 92, tg: 118, vitd: 19.0, alt: 44 } },
  rx("2026-01-24", P1_DOCTOR, [
    med("Metformin", "500 mg", "Twice daily", "Ongoing", "After breakfast and dinner"),
    med("Levothyroxine", "75 mcg", "Once daily", "Ongoing", "Empty stomach"),
    med("Atorvastatin", "10 mg", "Once daily at night", "Ongoing"),
    med("Cholecalciferol (Vitamin D3)", "60000 IU", "Once weekly", "8 weeks", "After food"),
  ], "HbA1c improving (6.2%). Vitamin D low again (19 ng/mL): weekly vitamin D3 for 8 weeks. Continue the other medicines.",
    "Metformin, levothyroxine 75 mcg and atorvastatin continue; weekly vitamin D3 was added for 8 weeks."),
  { date: "2026-04-15", lab: 1, panels: ["vitd"], set: { vitd: 41.3 } },
  { date: "2026-06-10", lab: 1, panels: ["thyroid"], set: { tsh: 1.9 } },
  { date: "2026-08-26", lab: 2, panels: ["cbc", "esr"] },
  { date: "2026-10-06", lab: 2, panels: ["urine"] },
  { date: "2026-11-18", lab: 0, panels: ["diabetes", "lipid"], set: { hba1c: 6.1, ldl: 88, tg: 122 } },
];

export const P1: PatientSpec = {
  id: "p1",
  sex: "M",
  age: 46,
  seed: 1046,
  baseline: {
    hb: 14.6, mcv: 89, wbc: 7200, plt: 2.45, ldl: 118, hdl: 46, tg: 132, hba1c: 5.5, tsh: 2.8, vitd: 34, b12: 430,
    iron: 105, tibc: 330, ferritin: 120, creat: 0.88, urea: 26, alt: 30, ast: 26, tbil: 0.7, tp: 7.2, alb: 4.4,
    uric: 5.6, k: 4.3, na: 139, ca: 9.3,
  },
  schedule: p1Schedule,
};

export const P1_STORY: Story = {
  sex: "M",
  trends: [
    { key: "hba1c", text: "How has my HbA1c changed over time?" },
    { key: "tsh", text: "How has my TSH changed over time?" },
    { key: "ldl", text: "How has my LDL cholesterol changed over the years?" },
    { key: "vitd", text: "How has my vitamin D level changed?" },
    { key: "creat", text: "How has my creatinine been over time?" },
  ],
  counts: [
    { key: "hb", flag: "low", text: "How many times has my haemoglobin been low?" },
    { key: "tsh", flag: "high", text: "How many of my reports show a high TSH?" },
    { key: "vitd", flag: "low", text: "How many times was my vitamin D low?" },
  ],
  everYes: [
    { key: "vitd", flag: "low", text: "Have I ever had low vitamin D?" },
    { key: "plt", flag: "low", text: "Has my platelet count ever been low?" },
    { key: "tg", flag: "high", text: "Have my triglycerides ever been high?" },
  ],
  everNo: [
    { key: "k", text: "Has my potassium ever been out of range?" },
    { key: "ca", text: "Has my calcium ever been abnormal?" },
  ],
  never: [
    { test: "psa", text: "What was my PSA level?" },
    { test: "troponin", text: "What did my troponin test show?" },
    { test: "hiv", text: "Have I had an HIV test? What was the result?" },
  ],
  medStart: [
    { med: "metformin", text: "When did I start metformin, and at what dose?" },
    { med: "atorvastatin", text: "Which cholesterol medicine was I started on, and when?" },
    { med: "ferrous", text: "Was I ever prescribed iron tablets? When, and what dose?" },
  ],
  medChange: [{ med: "levothyroxine", text: "Has my thyroid medicine dose changed? If so, when?" }],
  medCurrent: "Which medicines am I currently taking?",
  narrative: [
    { find: "USG ABDOMEN", text: "What did my abdominal ultrasound show?", keywords: ["fatty (liver|change|infiltration)", "grade\\s*(i|1)\\b"] },
    { find: "CHEST X-RAY", text: "What did my chest X-ray show?", keywords: ["pleural effusion|fluid"] },
    { find: "^Discharge summary", text: "What did the hospital tell me to do when I was discharged?", keywords: ["\\bcbc\\b|blood count", "ibuprofen|aspirin|painkiller|nsaid", "fluid"] },
  ],
  compare: [
    { key: "ldl", mode: "firstLast", text: "Compare my LDL cholesterol in my first and most recent lipid tests." },
    { key: "hba1c", mode: "afterMed", med: "metformin", text: "Did my HbA1c improve after I started metformin?" },
    { key: "ferritin", mode: "afterMed", med: "ferrous", text: "Did my ferritin improve after the iron tablets?" },
  ],
  latest: { key: "hba1c", text: "What was my most recent HbA1c?" },
  lastTest: { key: "tsh", text: "When was my last thyroid test?" },
  selected: [
    { date: "2025-09-14", text: "What does this report show?", expect: { patterns: ["ns1|dengue", "platelet|\\bplt\\b"] } },
    { date: "2025-01-16", text: "Which values are abnormal in this report?", expect: "flagged" },
    { date: "2024-07-02", text: "What was my ferritin in this report?", expect: { key: "ferritin" } },
  ],
  conversations: [
    yearBefore("hba1c", "What was my HbA1c in my latest report?", "Was I taking any diabetes medicine at that time?", "metformin"),
    (h) => {
      const s = h.series("tsh");
      const doses = h.meds("levothyroxine");
      const change = doses.find((x) => x.m.dosage !== doses[0]?.m.dosage);
      const after = change ? s.filter((p) => p.date > change.date) : [];
      if (s.length < 3 || !change || !after.length) return null;
      return [
        { text: "Show me all my TSH results.", checks: s.map((p) => valueCheck(p)) },
        { text: "When was my thyroid medicine dose changed?", checks: [dateCheck(change.date), { kind: "value", label: "new dose 75", any: [75] }] },
        { text: "How has my TSH been since then?", checks: after.map((p) => valueCheck(p)) },
      ];
    },
    (h) => {
      const s = h.series("plt");
      const lows = s.filter((p) => p.flag === "low");
      const recovered = lows.length ? s.find((p) => p.date > lows[0].date && p.flag === "normal") : undefined;
      if (!lows.length || !recovered) return null;
      return [
        { text: "Has my platelet count ever been low?", checks: [anyValueCheck(lows, "the low platelet value")] },
        { text: "What was going on at that time?", checks: [textCheck("dengue")] },
        { text: "When did it come back to normal?", checks: [valueCheck(recovered), dateCheck(recovered.date)] },
      ];
    },
  ],
  otherPatient: ["typhoid|widal", "losartan", "febuxostat", "fenofibrate", "mammogra", "methylcobalamin"],
};

// ======================= P2: woman, 52 =======================
const P2_GP = "Dr. Kavitha Reddy, Sunshine Family Clinic";
const P2_NEPHRO = "Dr. Sanjay Kulkarni, City Kidney Centre";

const p2Schedule: Entry[] = [
  { date: "2023-01-09", lab: 1, panels: "full", set: { creat: 0.92, uric: 7.4, tg: 210, b12: 290 } },
  { date: "2023-02-15", lab: 1, panels: ["lipid"], set: { tg: 236, ldl: 118 } },
  { date: "2023-03-10", lab: 0, panels: ["kft"], set: { creat: 0.95, uric: 7.8 } },
  rx("2023-04-02", P2_GP, [med("Febuxostat", "40 mg", "Once daily", "Ongoing", "After breakfast")],
    "Uric acid high on two tests (7.4 and 7.8) with pain in the big toe. Start febuxostat 40 mg. Avoid red meat and alcohol; drink more water.",
    "Febuxostat 40 mg daily was started for high uric acid."),
  { date: "2023-05-18", lab: 2, panels: ["cbc"], set: { hb: 11.6 } },
  { date: "2023-07-06", lab: 1, panels: ["kft"], set: { uric: 5.6, creat: 0.98 } },
  { date: "2023-08-30", lab: 0, panels: ["thyroid"] },
  { date: "2023-10-12", lab: 2, panels: ["b12"], set: { b12: 148 } },
  rx("2023-10-16", P2_GP, [
    med("Methylcobalamin injection", "1500 mcg", "Once weekly", "6 weeks"),
    med("Febuxostat", "40 mg", "Once daily", "Ongoing", "After breakfast"),
  ], "Vitamin B12 low (148 pg/mL) with tingling in the feet. Weekly B12 injections for 6 weeks.",
    "Weekly vitamin B12 (methylcobalamin) injections for 6 weeks were started for low B12; febuxostat continues."),
  { date: "2023-12-05", lab: 0, panels: ["urine"] },
  { date: "2024-01-11", lab: 1, panels: "full", set: { creat: 1.05, b12: 482, tg: 228, uric: 5.4 } },
  { date: "2024-03-19", lab: 2, panels: ["diabetes"], set: { hba1c: 5.5 } },
  { date: "2024-04-22", lab: 1, panels: ["b12"], set: { b12: 512 } },
  { date: "2024-07-08", lab: 2, panels: ["cbc", "typhoid"], set: { widal: "1:160", crp: 32.5, wbc: 4600 } },
  {
    date: "2024-07-13", type: "Discharge summary", facility: "St. Anne's Hospital",
    medicines: [
      med("Azithromycin", "500 mg", "Once daily", "7 days", "After food"),
      med("Paracetamol", "500 mg", "When needed for fever", "5 days"),
    ],
    notes: "Admitted on 07-07-2024 with fever for 6 days and abdominal pain. Widal test positive (TO 1:160); blood culture grew Salmonella Typhi. Treated with IV ceftriaxone for 5 days; fever settled on day 4. Discharged in stable condition. Advice: complete the oral antibiotic course, eat freshly cooked food, drink boiled or filtered water, follow up in one week.",
    summary: "A hospital stay for typhoid fever treated with IV antibiotics. Discharged stable with an oral antibiotic course and advice on safe food and water.",
  },
  { date: "2024-08-20", lab: 0, panels: ["kft"], set: { creat: 1.12, uric: 5.1 } },
  { date: "2024-10-15", lab: 0, panels: ["lipid"], set: { tg: 244, ldl: 124 } },
  {
    date: "2024-11-26", type: "Radiology report", facility: "ClearView Imaging",
    notes: "MAMMOGRAM (BOTH BREASTS): Scattered fibroglandular densities. A 6 mm well-circumscribed nodule in the upper outer quadrant of the right breast with features of a fibroadenoma. No suspicious microcalcifications or architectural distortion. IMPRESSION: BI-RADS 2, benign findings. Routine yearly screening advised.",
    summary: "The mammogram shows a small benign-looking nodule in the right breast and no worrying features. Yearly screening is advised.",
  },
  { date: "2025-01-14", lab: 1, panels: "full", set: { creat: 1.18, uric: 5.3, tg: 262, b12: 455, hb: 12.6 } },
  rx("2025-02-03", P2_GP, [
    med("Fenofibrate", "145 mg", "Once daily", "Ongoing", "After dinner"),
    med("Febuxostat", "40 mg", "Once daily", "Ongoing", "After breakfast"),
  ], "Triglycerides persistently high (262 mg/dL). Start fenofibrate. Low-sugar, low-fat diet. Creatinine slightly high (1.18): kidney review advised.",
    "Fenofibrate was started for high triglycerides; febuxostat continues. A kidney review was advised."),
  {
    date: "2025-03-12", type: "Radiology report", facility: "ClearView Imaging",
    notes: "USG KUB: Right kidney 9.6 cm and left kidney 9.8 cm with increased cortical echogenicity and maintained corticomedullary differentiation. No calculus or hydronephrosis. Urinary bladder normal. IMPRESSION: Bilateral grade I medical renal disease.",
    summary: "The kidney ultrasound shows normal-sized kidneys with grade I changes in kidney tissue. There are no stones or blockage.",
  },
  { date: "2025-03-20", lab: 2, panels: ["urine"], set: { u_prot: "1+" } },
  rx("2025-03-25", P2_NEPHRO, [
    med("Losartan", "25 mg", "Once daily", "Ongoing", "Morning"),
    med("Febuxostat", "40 mg", "Once daily", "Ongoing"),
    med("Fenofibrate", "145 mg", "Once daily", "Ongoing", "After dinner"),
  ], "Creatinine 1.18 mg/dL, protein 1+ in urine and grade I medical renal disease on ultrasound. Start losartan 25 mg to protect the kidneys. Avoid painkillers such as diclofenac. Low-salt diet.",
    "Losartan 25 mg was started to protect the kidneys; febuxostat and fenofibrate continue."),
  { date: "2025-05-06", lab: 0, panels: ["kft"], set: { creat: 1.22, k: 4.6 } },
  { date: "2025-06-17", lab: 2, panels: ["lipid"], set: { tg: 168, ldl: 104 } },
  { date: "2025-07-29", lab: 1, panels: ["kft"], set: { creat: 1.26 } },
  rx("2025-08-05", P2_NEPHRO, [
    med("Losartan", "50 mg", "Once daily", "Ongoing", "Morning"),
    med("Febuxostat", "40 mg", "Once daily", "Ongoing"),
    med("Fenofibrate", "145 mg", "Once daily", "Ongoing", "After dinner"),
  ], "Urine protein persists and creatinine is 1.26 mg/dL. Losartan increased to 50 mg once daily. Check potassium and creatinine in 2 months.",
    "The losartan dose was increased from 25 to 50 mg; febuxostat and fenofibrate continue."),
  { date: "2025-10-07", lab: 0, panels: ["kft"], set: { creat: 1.29, k: 4.9 } },
  { date: "2025-11-11", lab: 2, panels: ["cbc"] },
  { date: "2026-01-13", lab: 1, panels: "full", set: { creat: 1.34, tg: 142, b12: 398, uric: 5.0, hba1c: 5.6, u_prot: "1+" } },
  { date: "2026-02-24", lab: 0, panels: ["vitd"], set: { vitd: 22.4 } },
  rx("2026-03-02", P2_GP, [
    med("Cholecalciferol (Vitamin D3)", "60000 IU", "Once weekly", "8 weeks", "After food"),
    med("Losartan", "50 mg", "Once daily", "Ongoing", "Morning"),
    med("Febuxostat", "40 mg", "Once daily", "Ongoing"),
    med("Fenofibrate", "145 mg", "Once daily", "Ongoing", "After dinner"),
  ], "Vitamin D low (22.4 ng/mL). Weekly vitamin D3 for 8 weeks. Continue the other medicines.",
    "Weekly vitamin D3 for 8 weeks was added; losartan 50 mg, febuxostat and fenofibrate continue."),
  { date: "2026-04-14", lab: 2, panels: ["kft"], set: { creat: 1.36 } },
  { date: "2026-05-19", lab: 0, panels: ["lipid"], set: { tg: 150, ldl: 98 } },
  { date: "2026-06-30", lab: 1, panels: ["thyroid"], set: { tsh: 2.4 } },
  { date: "2026-07-21", lab: 2, panels: ["urine"], set: { u_prot: "1+" } },
  { date: "2026-08-18", lab: 0, panels: ["kft"], set: { creat: 1.38 } },
  { date: "2026-09-22", lab: 1, panels: ["cbc", "esr"], set: { hb: 12.2 } },
  { date: "2026-10-27", lab: 0, panels: ["vitd"], set: { vitd: 36.8 } },
  { date: "2026-11-24", lab: 1, panels: ["kft", "urine"], set: { creat: 1.41, u_prot: "1+" } },
];

export const P2: PatientSpec = {
  id: "p2",
  sex: "F",
  age: 52,
  seed: 2052,
  baseline: {
    hb: 12.9, mcv: 88, wbc: 6800, plt: 2.6, ldl: 110, hdl: 56, tg: 140, hba1c: 5.4, tsh: 2.2, vitd: 34, b12: 400,
    iron: 90, tibc: 340, ferritin: 60, creat: 0.9, urea: 28, alt: 24, ast: 22, tbil: 0.6, tp: 7.1, alb: 4.3,
    uric: 5.2, k: 4.4, na: 140, ca: 9.4,
  },
  schedule: p2Schedule,
};

export const P2_STORY: Story = {
  sex: "F",
  trends: [
    { key: "creat", text: "How has my creatinine changed over time?" },
    { key: "egfr", text: "How has my eGFR changed?" },
    { key: "tg", text: "How have my triglycerides changed over the years?" },
    { key: "b12", text: "How has my vitamin B12 level changed?" },
    { key: "uric", text: "How has my uric acid been over time?" },
  ],
  counts: [
    { key: "creat", flag: "high", text: "How many of my reports show a high creatinine?" },
    { key: "uric", flag: "high", text: "How many times was my uric acid high?" },
    { key: "tg", flag: "high", text: "How many times have my triglycerides been high?" },
  ],
  everYes: [
    { key: "b12", flag: "low", text: "Have I ever had low vitamin B12?" },
    { key: "uric", flag: "high", text: "Has my uric acid ever been high?" },
    { key: "hb", flag: "low", text: "Has my haemoglobin ever been low?" },
  ],
  everNo: [
    { key: "tsh", text: "Has my TSH ever been abnormal?" },
    { key: "na", text: "Has my sodium ever been out of range?" },
  ],
  never: [
    { test: "troponin", text: "What did my troponin test show?" },
    { test: "hiv", text: "Have I had an HIV test? What was the result?" },
    { test: "hbsag", text: "Have I been tested for hepatitis B? What was the result?" },
  ],
  medStart: [
    { med: "losartan", text: "When did I start losartan, and at what dose?" },
    { med: "febuxostat", text: "What medicine was I given for high uric acid, and when?" },
    { med: "methylcobalamin", text: "Was I ever given vitamin B12 injections? When, and what dose?" },
  ],
  medChange: [{ med: "losartan", text: "Has my losartan dose changed? If so, when?" }],
  medCurrent: "Which medicines am I currently taking?",
  narrative: [
    { find: "USG KUB", text: "What did my kidney ultrasound show?", keywords: ["medical renal disease|renal parenchymal", "echogenicity|grade\\s*(i|1)\\b"] },
    { find: "MAMMOGRAM", text: "What did my mammogram show?", keywords: ["bi-?rads\\s*2|benign", "fibroadenoma|nodule"] },
    { find: "^Discharge summary", text: "What was I advised when I was discharged from hospital?", keywords: ["azithromycin|antibiotic", "water|food"] },
  ],
  compare: [
    { key: "tg", mode: "firstLast", text: "Compare my triglycerides in my first and most recent lipid tests." },
    { key: "uric", mode: "afterMed", med: "febuxostat", text: "How did my uric acid change after I started febuxostat?" },
    { key: "b12", mode: "afterMed", med: "methylcobalamin", text: "Did my vitamin B12 improve after the B12 treatment?" },
  ],
  latest: { key: "creat", text: "What was my most recent creatinine?" },
  lastTest: { key: "vitd", text: "When did I last test my vitamin D?" },
  selected: [
    { date: "2024-07-08", text: "What does this report show?", expect: { patterns: ["widal|typhoid", "1:160"] } },
    { date: "2025-01-14", text: "Which values are abnormal in this report?", expect: "flagged" },
    { date: "2025-03-20", text: "What was the protein result in this urine report?", expect: { patterns: ["1\\+"] } },
  ],
  conversations: [
    yearBefore("creat", "What was my creatinine in my latest report?", "Was I on any kidney medicine at that time?", "losartan"),
    (h) => {
      const s = h.series("b12");
      const start = h.meds("methylcobalamin")[0];
      const after = start ? s.filter((p) => p.date > start.date) : [];
      if (s.length < 3 || !start || !after.length) return null;
      return [
        { text: "Show me all my vitamin B12 results.", checks: s.map((p) => valueCheck(p)) },
        { text: "When did I get treatment for it?", checks: [dateCheck(start.date), textCheck("methylcobalamin|injection")] },
        { text: "Did it improve after that?", checks: [anyValueCheck(after, "a value after treatment")] },
      ];
    },
    (h) => {
      const widal = h.series("widal").find((p) => p.flag !== "normal");
      const crp = widal && h.series("crp").find((p) => p.reportId === widal.reportId);
      if (!widal || !crp) return null;
      return [
        { text: "Have I ever had typhoid?", checks: [textCheck("widal|typhoid"), dateCheck(widal.date)] },
        { text: "How was it treated?", checks: [textCheck("ceftriaxone|azithromycin|antibiotic")] },
        { text: "What was my CRP at that time?", checks: [valueCheck(crp)] },
      ];
    },
  ],
  otherPatient: ["dengue", "metformin", "levothyroxine", "atorvastatin", "fatty (liver|change)", "pleural"],
};

export const PATIENTS = { p1: { spec: P1, story: P1_STORY }, p2: { spec: P2, story: P2_STORY } } as const;
