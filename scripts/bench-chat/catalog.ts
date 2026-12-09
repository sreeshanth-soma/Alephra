// Lab tests for the synthetic patients in the chat benchmark (docs/benchmarks.md, "Chat context").
// Three made-up labs print the same test under different names, sections and sometimes units, as Indian labs do,
// so an approach that groups tests by printed name has to cope with "Hb" vs "Haemoglobin" and lakh vs /cumm.

import type { StandardTestKey } from "../../lib/ai/standard-tests";

export type Sex = "M" | "F";
export type LabIndex = 0 | 1 | 2;

export const LABS = ["Sunrise Diagnostics", "MedPoint Labs", "CityCare Pathology"] as const;

type Three<T> = readonly [T, T, T];

export type NumericTest = {
  kind: "num";
  key: string;
  names: Three<string>;
  units: Three<string>;
  /** Printed value = canonical value x mult (canonical unit is lab 0's unless noted). */
  mult?: Three<number>;
  decimals: Three<number>;
  /** Canonical reference interval; Infinity for "> lo" tests, 0 for "< hi" tests. */
  range: Record<Sex, readonly [number, number]>;
  /** Answer-checking pattern: any way a patient or model might name the test. */
  match: string;
};

export type QualitativeTest = {
  kind: "qual";
  key: string;
  names: Three<string>;
  unit: string;
  normal: string;
  ref: string;
  match: string;
};

export type TestDef = NumericTest | QualitativeTest;

const same = <T,>(x: T): Three<T> => [x, x, x];
const both = (lo: number, hi: number) => ({ M: [lo, hi] as const, F: [lo, hi] as const });

const num = (
  key: string,
  names: Three<string>,
  units: Three<string> | string,
  decimals: Three<number> | number,
  range: Record<Sex, readonly [number, number]>,
  match: string,
  mult?: Three<number>,
): NumericTest => ({
  kind: "num",
  key,
  names,
  units: typeof units === "string" ? same(units) : units,
  decimals: typeof decimals === "number" ? same(decimals) : decimals,
  range,
  match,
  mult,
});

const qual = (key: string, names: Three<string>, normal: string, ref: string, match: string, unit = ""): QualitativeTest => ({
  kind: "qual",
  key,
  names,
  unit,
  normal,
  ref,
  match,
});

export const TESTS: Record<string, TestDef> = Object.fromEntries(
  [
    // Complete blood count
    num("hb", ["Haemoglobin", "Hemoglobin", "Hb"], "g/dL", 1, { M: [13, 17], F: [12, 15.5] }, "ha?emoglobin|\\bhb\\b|\\bhgb\\b"),
    num("rbc", ["Total RBC Count", "RBC Count", "Red Blood Cell Count"], ["mill/cumm", "x10^6/µL", "million/cumm"], 2, { M: [4.5, 5.5], F: [3.8, 4.8] }, "\\brbc\\b|red (blood )?cell count"),
    num("pcv", ["Packed Cell Volume (PCV)", "Hematocrit (HCT)", "PCV"], "%", 1, { M: [40, 50], F: [36, 46] }, "\\bpcv\\b|ha?ematocrit|\\bhct\\b|packed cell"),
    num("mcv", ["MCV", "Mean Corpuscular Volume", "MCV"], "fL", 1, both(83, 101), "\\bmcv\\b|mean corpuscular volume"),
    num("mch", ["MCH", "Mean Corpuscular Hb", "MCH"], "pg", 1, both(27, 32), "\\bmch\\b|mean corpuscular h(b|a?emoglobin)\\b(?! conc)"),
    num("mchc", ["MCHC", "Mean Corpuscular Hb Concentration", "MCHC"], "g/dL", 1, both(31.5, 34.5), "\\bmchc\\b|concentration"),
    num("rdw", ["RDW-CV", "Red Cell Distribution Width", "RDW"], "%", 1, both(11.6, 14), "\\brdw\\b|distribution width"),
    num("wbc", ["Total WBC Count", "Total Leucocyte Count (TLC)", "WBC Count"], ["cells/cumm", "x10^3/µL", "/cumm"], [0, 2, 0], { M: [4000, 10000], F: [4000, 10000] }, "\\bwbc\\b|\\btlc\\b|leu[ck]ocyte|white (blood )?cell", [1, 0.001, 1]),
    num("neut", ["Neutrophils", "Polymorphs", "Neutrophils %"], "%", 0, both(40, 80), "neutrophil|polymorph"),
    num("lymph", ["Lymphocytes", "Lymphocytes", "Lymphocytes %"], "%", 0, both(20, 40), "lymphocyte"),
    num("eos", ["Eosinophils", "Eosinophils", "Eosinophils %"], "%", 0, both(1, 6), "eosinophil"),
    num("mono", ["Monocytes", "Monocytes", "Monocytes %"], "%", 0, both(2, 10), "monocyte"),
    num("baso", ["Basophils", "Basophils", "Basophils %"], "%", 0, both(0, 2), "basophil"),
    num("anc", ["Absolute Neutrophil Count", "Abs. Neutrophils", "ANC"], ["cells/µL", "x10^3/µL", "cells/µL"], [0, 2, 0], both(2000, 7000), "absolute neutrophil|abs\\.? neutrophil|\\banc\\b", [1, 0.001, 1]),
    num("alc", ["Absolute Lymphocyte Count", "Abs. Lymphocytes", "ALC"], ["cells/µL", "x10^3/µL", "cells/µL"], [0, 2, 0], both(1000, 3000), "absolute lymphocyte|abs\\.? lymphocyte|\\balc\\b", [1, 0.001, 1]),
    num("aec", ["Absolute Eosinophil Count", "Abs. Eosinophils", "AEC"], "cells/µL", 0, both(20, 500), "absolute eosinophil|abs\\.? eosinophil|\\baec\\b"),
    num("plt", ["Platelet Count", "Platelets", "PLT"], ["lakh/cumm", "x10^3/µL", "/cumm"], [2, 0, 0], both(1.5, 4.1), "platelet|\\bplt\\b", [1, 100, 100000]),
    num("mpv", ["MPV", "Mean Platelet Volume", "MPV"], "fL", 1, both(7.5, 11.5), "\\bmpv\\b|mean platelet volume"),
    num("esr", ["ESR", "Erythrocyte Sedimentation Rate", "ESR (Westergren)"], "mm/hr", 0, { M: [0, 15], F: [0, 20] }, "\\besr\\b|sedimentation"),
    // Lipid profile
    num("tc", ["Total Cholesterol", "Cholesterol, Total", "S. Cholesterol"], "mg/dL", 0, both(0, 200), "total cholesterol|cholesterol,? total|s\\. cholesterol"),
    num("tg", ["Triglycerides", "Serum Triglycerides", "TG"], "mg/dL", 0, both(0, 150), "triglyceride|\\btg\\b"),
    num("hdl", ["HDL Cholesterol", "HDL-C", "Cholesterol HDL"], "mg/dL", 0, { M: [40, Infinity], F: [50, Infinity] }, "\\bhdl\\b"),
    num("ldl", ["LDL Cholesterol", "LDL-C (Calculated)", "Cholesterol LDL"], "mg/dL", 0, both(0, 130), "\\bldl\\b"),
    num("vldl", ["VLDL Cholesterol", "VLDL", "Cholesterol VLDL"], "mg/dL", 0, both(5, 40), "\\bvldl\\b"),
    num("nonhdl", ["Non-HDL Cholesterol", "Non HDL-C", "Non-HDL Cholesterol"], "mg/dL", 0, both(0, 160), "non[- ]?hdl"),
    num("tchdl", ["TC/HDL Ratio", "Chol/HDL Ratio", "Total Cholesterol/HDL Ratio"], "", 1, both(0, 5), "(tc|chol|cholesterol)\\s*/\\s*hdl"),
    // Thyroid
    num("t3", ["Total T3", "T3, Total", "Triiodothyronine (T3)"], "ng/dL", 0, both(80, 200), "\\bt3\\b|triiodothyronine"),
    num("t4", ["Total T4", "T4, Total", "Thyroxine (T4)"], "µg/dL", 1, both(5.1, 14.1), "\\bt4\\b|thyroxine"),
    num("tsh", ["TSH", "Thyroid Stimulating Hormone", "TSH (Ultrasensitive)"], "µIU/mL", 2, both(0.27, 4.2), "\\btsh\\b|thyroid stimulating"),
    // Liver
    num("tbil", ["Bilirubin, Total", "Total Bilirubin", "S. Bilirubin Total"], "mg/dL", 2, both(0.3, 1.2), "total bilirubin|bilirubin,? total"),
    num("dbil", ["Bilirubin, Direct", "Direct Bilirubin", "Conjugated Bilirubin"], "mg/dL", 2, both(0, 0.3), "direct bilirubin|bilirubin,? direct|conjugated"),
    num("ibil", ["Bilirubin, Indirect", "Indirect Bilirubin", "Unconjugated Bilirubin"], "mg/dL", 2, both(0.2, 0.9), "indirect bilirubin|bilirubin,? indirect|unconjugated"),
    num("ast", ["SGOT (AST)", "Aspartate Aminotransferase (AST)", "AST"], "U/L", 0, both(5, 40), "\\bsgot\\b|\\bast\\b|aspartate"),
    num("alt", ["SGPT (ALT)", "Alanine Aminotransferase (ALT)", "ALT"], "U/L", 0, both(7, 56), "\\bsgpt\\b|\\balt\\b|alanine"),
    num("alp", ["Alkaline Phosphatase", "ALP", "Alk. Phosphatase"], "U/L", 0, both(44, 147), "alkaline phosphatase|alk\\.? phosphatase|\\balp\\b"),
    num("ggt", ["GGT", "Gamma GT", "Gamma Glutamyl Transferase"], "U/L", 0, { M: [8, 61], F: [5, 36] }, "\\bggt\\b|gamma"),
    num("tp", ["Total Protein", "Protein, Total", "S. Total Protein"], "g/dL", 1, both(6.4, 8.3), "total protein|protein,? total"),
    num("alb", ["Albumin", "S. Albumin", "Albumin"], "g/dL", 1, both(3.5, 5.2), "albumin(?!\\s*/)"),
    num("glob", ["Globulin", "Globulin", "S. Globulin"], "g/dL", 1, both(2, 3.5), "globulin(?!\\s*ratio)"),
    num("ag", ["A/G Ratio", "Albumin/Globulin Ratio", "A:G Ratio"], "", 1, both(1.1, 2.2), "a\\s*[/:]\\s*g|albumin\\s*/\\s*globulin"),
    // Kidney
    num("urea", ["Blood Urea", "Urea", "S. Urea"], "mg/dL", 0, both(15, 40), "\\burea\\b(?! nitrogen)"),
    num("bun", ["Blood Urea Nitrogen (BUN)", "BUN", "Urea Nitrogen"], "mg/dL", 1, both(7, 20), "\\bbun\\b|urea nitrogen"),
    num("creat", ["Serum Creatinine", "Creatinine", "S. Creatinine"], "mg/dL", 2, { M: [0.7, 1.3], F: [0.5, 1.1] }, "creatinine"),
    num("uric", ["Uric Acid", "Serum Uric Acid", "S. Uric Acid"], "mg/dL", 1, { M: [3.5, 7.2], F: [2.6, 6] }, "uric acid"),
    num("na", ["Sodium", "Sodium (Na+)", "S. Sodium"], "mmol/L", 0, both(135, 145), "sodium|\\bna\\+?"),
    num("k", ["Potassium", "Potassium (K+)", "S. Potassium"], "mmol/L", 1, both(3.5, 5.1), "potassium|\\bk\\+"),
    num("cl", ["Chloride", "Chloride (Cl-)", "S. Chloride"], "mmol/L", 0, both(98, 107), "chloride"),
    num("egfr", ["eGFR", "Estimated GFR", "eGFR (CKD-EPI)"], "mL/min/1.73m²", 0, both(90, Infinity), "\\begfr\\b|\\bgfr\\b|glomerular"),
    num("ca", ["Calcium", "Serum Calcium", "S. Calcium"], "mg/dL", 1, both(8.6, 10.2), "calcium"),
    // Diabetes
    num("fbs", ["Fasting Blood Sugar (FBS)", "Glucose, Fasting", "Fasting Plasma Glucose"], "mg/dL", 0, both(70, 100), "fasting|\\bfbs\\b|\\bfpg\\b"),
    num("ppbs", ["Post Prandial Blood Sugar (PPBS)", "Glucose, Post Prandial", "PP Plasma Glucose"], "mg/dL", 0, both(70, 140), "post[- ]?prandial|\\bppbs\\b|\\bpp\\b"),
    num("hba1c", ["HbA1c", "Glycated Haemoglobin (HbA1c)", "Glycosylated Hemoglobin"], "%", 1, both(4, 5.6), "hba1c|a1c|glyca?ted|glycosylated"),
    num("eag", ["Estimated Average Glucose", "Mean Blood Glucose", "eAG"], "mg/dL", 0, both(70, 126), "average glucose|mean blood glucose|\\beag\\b"),
    // Vitamins and iron
    num("vitd", ["25-OH Vitamin D (Total)", "Vitamin D, 25-Hydroxy", "Vit D3 (25-OH)"], "ng/mL", 1, both(30, 100), "vitamin d|vit\\.? d"),
    num("b12", ["Vitamin B12", "Vitamin B12 (Cyanocobalamin)", "Vit B12"], "pg/mL", 0, both(211, 911), "b12|cobalamin"),
    num("iron", ["Serum Iron", "Iron", "S. Iron"], "µg/dL", 0, { M: [65, 175], F: [50, 170] }, "(serum |s\\. )?iron(?! binding)"),
    num("tibc", ["TIBC", "Total Iron Binding Capacity", "TIBC"], "µg/dL", 0, both(250, 450), "\\btibc\\b|iron binding"),
    num("tsat", ["Transferrin Saturation", "% Saturation", "Transferrin Sat."], "%", 0, both(20, 50), "transferrin|saturation"),
    num("ferritin", ["Ferritin", "Serum Ferritin", "S. Ferritin"], "ng/mL", 0, { M: [30, 400], F: [13, 150] }, "ferritin"),
    // Urine routine
    qual("u_color", ["Colour", "Color", "Colour"], "Pale Yellow", "Pale Yellow", "colou?r"),
    qual("u_app", ["Appearance", "Clarity", "Appearance"], "Clear", "Clear", "appearance|clarity"),
    num("u_ph", ["pH", "Reaction (pH)", "pH"], "", 1, both(4.6, 8), "\\bph\\b"),
    num("u_sg", ["Specific Gravity", "Sp. Gravity", "Specific Gravity"], "", 3, both(1.005, 1.03), "specific gravity|sp\\.? gravity"),
    qual("u_prot", ["Protein", "Urine Protein", "Albumin"], "Negative", "Negative", "(urine )?protein|albumin"),
    qual("u_glu", ["Glucose", "Urine Sugar", "Sugar"], "Negative", "Negative", "(urine )?(glucose|sugar)"),
    qual("u_ket", ["Ketone Bodies", "Ketones", "Ketones"], "Negative", "Negative", "ketone"),
    qual("u_bil", ["Bilirubin", "Bile Pigments", "Bilirubin"], "Negative", "Negative", "bilirubin|bile"),
    qual("u_pus", ["Pus Cells", "Pus Cells (WBC)", "Leukocytes"], "2-3", "0-5", "pus cells|leu[ck]ocytes", "/hpf"),
    qual("u_rbc", ["RBCs", "Red Blood Cells", "Erythrocytes"], "Nil", "Nil", "\\brbcs?\\b|red blood cells|erythrocytes", "/hpf"),
    qual("u_epi", ["Epithelial Cells", "Epithelial cells", "Squamous Epithelial Cells"], "1-2", "0-5", "epithelial", "/hpf"),
    // Infections and inflammation (rare, single reports)
    qual("ns1", ["Dengue NS1 Antigen", "Dengue NS1 Ag", "NS1 Antigen (Dengue)"], "Negative", "Negative", "ns1|dengue"),
    qual("dengue_igm", ["Dengue IgM Antibody", "Dengue IgM", "Dengue Antibody IgM"], "Negative", "Negative", "dengue igm|igm"),
    qual("malaria", ["Malaria Antigen (Pf/Pv)", "Malarial Parasite (Rapid)", "MP Antigen"], "Negative", "Negative", "malaria"),
    qual("widal", ["Widal Test (S. Typhi O)", "Typhoid Widal (TO)", "Widal Slide Agglutination (TO)"], "1:40", "< 1:80", "widal|typhoid"),
    num("crp", ["CRP", "C-Reactive Protein", "CRP (Quantitative)"], "mg/L", 1, both(0, 5), "\\bcrp\\b|c-?reactive"),
  ].map((t) => [t.key, t]),
);

/** The app's standard name (lib/ai/standard-tests.ts) for each catalog test: what upload would set as standardName. */
export const STANDARD: Record<string, StandardTestKey> = {
  hb: "haemoglobin", rbc: "rbc_count", pcv: "pcv_haematocrit", mcv: "mcv", mch: "mch",
  mchc: "mchc", rdw: "rdw_cv", wbc: "wbc_count", neut: "neutrophils_percent", lymph: "lymphocytes_percent",
  eos: "eosinophils_percent", mono: "monocytes_percent", baso: "basophils_percent", anc: "absolute_neutrophil_count", alc: "absolute_lymphocyte_count",
  aec: "absolute_eosinophil_count", plt: "platelet_count", mpv: "mpv", esr: "esr", tc: "total_cholesterol",
  tg: "triglycerides", hdl: "hdl_cholesterol", ldl: "ldl_cholesterol", vldl: "vldl_cholesterol", nonhdl: "non_hdl_cholesterol",
  tchdl: "cholesterol_hdl_ratio", t3: "total_t3", t4: "total_t4", tsh: "tsh", tbil: "bilirubin_total",
  dbil: "bilirubin_direct", ibil: "bilirubin_indirect", ast: "ast_sgot", alt: "alt_sgpt", alp: "alkaline_phosphatase",
  ggt: "ggt", tp: "total_protein", alb: "albumin", glob: "globulin", ag: "albumin_globulin_ratio",
  urea: "urea", bun: "blood_urea_nitrogen", creat: "creatinine", uric: "uric_acid", na: "sodium",
  k: "potassium", cl: "chloride", egfr: "egfr", ca: "calcium", fbs: "glucose_fasting",
  ppbs: "glucose_post_prandial", hba1c: "hba1c", eag: "estimated_average_glucose", vitd: "vitamin_d_25oh", b12: "vitamin_b12",
  iron: "serum_iron", tibc: "tibc", tsat: "transferrin_saturation", ferritin: "ferritin", u_color: "urine_colour",
  u_app: "urine_appearance", u_ph: "urine_ph", u_sg: "urine_specific_gravity", u_prot: "urine_protein", u_glu: "urine_glucose",
  u_ket: "urine_ketones", u_bil: "urine_bilirubin", u_pus: "urine_pus_cells", u_rbc: "urine_rbc", u_epi: "urine_epithelial_cells",
  ns1: "dengue_ns1", dengue_igm: "dengue_igm", malaria: "malaria_antigen", widal: "widal_o", crp: "crp",
};
for (const key of Object.keys(TESTS)) if (!STANDARD[key]) throw new Error(`catalog test ${key} has no standard name`);

/** Tests no synthetic patient ever has, for "never tested" questions. */
export const NEVER_TESTED = {
  psa: { label: "PSA (prostate-specific antigen)", match: "\\bpsa\\b|prostate" },
  troponin: { label: "troponin", match: "troponin" },
  hiv: { label: "HIV", match: "\\bhiv\\b" },
  hbsag: { label: "hepatitis B (HBsAg)", match: "hbsag|hepatitis b" },
  ca125: { label: "CA-125", match: "ca-?125" },
} as const;

export type PanelKey = keyof typeof PANELS;

export const PANELS = {
  cbc: {
    sections: ["COMPLETE BLOOD COUNT (CBC)", "Haematology", "CBC (Complete Haemogram)"],
    tests: ["hb", "rbc", "pcv", "mcv", "mch", "mchc", "rdw", "wbc", "neut", "lymph", "eos", "mono", "baso", "anc", "alc", "aec", "plt", "mpv"],
    label: "Complete blood count",
  },
  esr: { sections: ["ESR", "Haematology", "ESR"], tests: ["esr"], label: "ESR" },
  lipid: {
    sections: ["LIPID PROFILE", "Lipid Profile", "Lipid Panel"],
    tests: ["tc", "tg", "hdl", "ldl", "vldl", "nonhdl", "tchdl"],
    label: "Lipid profile",
  },
  thyroid: {
    sections: ["THYROID PROFILE (T3, T4, TSH)", "Thyroid Function Test", "Thyroid Profile"],
    tests: ["t3", "t4", "tsh"],
    label: "Thyroid profile",
  },
  lft: {
    sections: ["LIVER FUNCTION TEST", "Liver Function Tests (LFT)", "Hepatic Panel"],
    tests: ["tbil", "dbil", "ibil", "ast", "alt", "alp", "ggt", "tp", "alb", "glob", "ag"],
    label: "Liver function test",
  },
  kft: {
    sections: ["KIDNEY FUNCTION TEST", "Renal Function Test (RFT)", "Kidney Panel"],
    tests: ["urea", "bun", "creat", "uric", "na", "k", "cl", "egfr", "ca"],
    label: "Kidney function test",
  },
  diabetes: {
    sections: ["DIABETES PROFILE", "Glucose & HbA1c", "Diabetic Panel"],
    tests: ["fbs", "ppbs", "hba1c", "eag"],
    label: "Diabetes panel",
  },
  vitamins: { sections: ["VITAMINS", "Vitamin Profile", "Vitamin Assay"], tests: ["vitd", "b12"], label: "Vitamin D and B12" },
  vitd: { sections: ["VITAMIN D", "Vitamin Profile", "Vitamin Assay"], tests: ["vitd"], label: "Vitamin D" },
  b12: { sections: ["VITAMIN B12", "Vitamin Profile", "Vitamin Assay"], tests: ["b12"], label: "Vitamin B12" },
  iron: {
    sections: ["IRON STUDIES", "Iron Profile", "Anaemia Panel"],
    tests: ["iron", "tibc", "tsat", "ferritin"],
    label: "Iron studies",
  },
  urine: {
    sections: ["URINE ROUTINE EXAMINATION", "Urine Analysis", "Complete Urine Examination (CUE)"],
    tests: ["u_color", "u_app", "u_ph", "u_sg", "u_prot", "u_glu", "u_ket", "u_bil", "u_pus", "u_rbc", "u_epi"],
    label: "Urine routine",
  },
  dengue: {
    sections: ["FEVER PANEL", "Fever Profile", "Fever Panel"],
    tests: ["ns1", "dengue_igm", "malaria", "crp"],
    label: "Fever panel (dengue)",
  },
  typhoid: {
    sections: ["FEVER PANEL", "Fever Profile", "Fever Panel"],
    tests: ["widal", "malaria", "crp"],
    label: "Fever panel (typhoid)",
  },
} as const;

/** The yearly full-body checkup: about 70 tests in one report. */
export const FULL_BODY: PanelKey[] = ["cbc", "esr", "lipid", "thyroid", "lft", "kft", "diabetes", "vitamins", "iron", "urine"];
