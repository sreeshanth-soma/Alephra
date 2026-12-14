// The fixed list of standard test names the upload model picks from (`standardName` in report-schema.ts).
// Labs print the same test differently (Hb / Haemoglobin, PLT / Platelet count, S. Creatinine / Creatinine), so chat
// groups a test's history by this key, never by the printed name. In the chat benchmark, grouping by printed name
// split histories across labs and once told a dengue patient their platelets had always been normal
// (docs/benchmarks.md). Keys are descriptive because the model chooses them by reading them.
// Add a test here when real reports show it often; anything not listed is "other" and keeps its printed name.

const LIST = [
  // Complete blood count
  ["haemoglobin", "Haemoglobin", "Complete blood count"],
  ["rbc_count", "RBC count", "Complete blood count"],
  ["pcv_haematocrit", "PCV / Haematocrit", "Complete blood count"],
  ["mcv", "MCV", "Complete blood count"],
  ["mch", "MCH", "Complete blood count"],
  ["mchc", "MCHC", "Complete blood count"],
  ["rdw_cv", "RDW-CV", "Complete blood count"],
  ["rdw_sd", "RDW-SD", "Complete blood count"],
  ["wbc_count", "WBC count (total leucocytes)", "Complete blood count"],
  ["neutrophils_percent", "Neutrophils %", "Complete blood count"],
  ["lymphocytes_percent", "Lymphocytes %", "Complete blood count"],
  ["eosinophils_percent", "Eosinophils %", "Complete blood count"],
  ["monocytes_percent", "Monocytes %", "Complete blood count"],
  ["basophils_percent", "Basophils %", "Complete blood count"],
  ["absolute_neutrophil_count", "Absolute neutrophil count", "Complete blood count"],
  ["absolute_lymphocyte_count", "Absolute lymphocyte count", "Complete blood count"],
  ["absolute_eosinophil_count", "Absolute eosinophil count", "Complete blood count"],
  ["absolute_monocyte_count", "Absolute monocyte count", "Complete blood count"],
  ["absolute_basophil_count", "Absolute basophil count", "Complete blood count"],
  ["platelet_count", "Platelet count", "Complete blood count"],
  ["mpv", "MPV", "Complete blood count"],
  ["pdw", "PDW", "Complete blood count"],
  ["esr", "ESR", "Complete blood count"],
  // Lipid profile
  ["total_cholesterol", "Total cholesterol", "Lipid profile"],
  ["triglycerides", "Triglycerides", "Lipid profile"],
  ["hdl_cholesterol", "HDL cholesterol", "Lipid profile"],
  ["ldl_cholesterol", "LDL cholesterol", "Lipid profile"],
  ["vldl_cholesterol", "VLDL cholesterol", "Lipid profile"],
  ["non_hdl_cholesterol", "Non-HDL cholesterol", "Lipid profile"],
  ["cholesterol_hdl_ratio", "Total cholesterol / HDL ratio", "Lipid profile"],
  ["ldl_hdl_ratio", "LDL / HDL ratio", "Lipid profile"],
  // Thyroid
  ["tsh", "TSH", "Thyroid profile"],
  ["total_t3", "Total T3", "Thyroid profile"],
  ["total_t4", "Total T4", "Thyroid profile"],
  ["free_t3", "Free T3", "Thyroid profile"],
  ["free_t4", "Free T4", "Thyroid profile"],
  ["anti_tpo", "Anti-TPO antibodies", "Thyroid profile"],
  // Liver
  ["bilirubin_total", "Bilirubin, total", "Liver function"],
  ["bilirubin_direct", "Bilirubin, direct", "Liver function"],
  ["bilirubin_indirect", "Bilirubin, indirect", "Liver function"],
  ["ast_sgot", "AST (SGOT)", "Liver function"],
  ["alt_sgpt", "ALT (SGPT)", "Liver function"],
  ["alkaline_phosphatase", "Alkaline phosphatase", "Liver function"],
  ["ggt", "GGT", "Liver function"],
  ["total_protein", "Total protein (serum)", "Liver function"],
  ["albumin", "Albumin (serum)", "Liver function"],
  ["globulin", "Globulin", "Liver function"],
  ["albumin_globulin_ratio", "Albumin / globulin ratio", "Liver function"],
  // Kidney
  ["urea", "Urea", "Kidney function"],
  ["blood_urea_nitrogen", "Blood urea nitrogen (BUN)", "Kidney function"],
  ["creatinine", "Creatinine (serum)", "Kidney function"],
  ["egfr", "eGFR", "Kidney function"],
  ["uric_acid", "Uric acid", "Kidney function"],
  ["bun_creatinine_ratio", "BUN / creatinine ratio", "Kidney function"],
  // Electrolytes and minerals
  ["sodium", "Sodium", "Electrolytes and minerals"],
  ["potassium", "Potassium", "Electrolytes and minerals"],
  ["chloride", "Chloride", "Electrolytes and minerals"],
  ["bicarbonate", "Bicarbonate", "Electrolytes and minerals"],
  ["calcium", "Calcium (total)", "Electrolytes and minerals"],
  ["ionised_calcium", "Ionised calcium", "Electrolytes and minerals"],
  ["phosphorus", "Phosphorus", "Electrolytes and minerals"],
  ["magnesium", "Magnesium", "Electrolytes and minerals"],
  // Diabetes
  ["glucose_fasting", "Glucose, fasting", "Diabetes"],
  ["glucose_post_prandial", "Glucose, post-prandial", "Diabetes"],
  ["glucose_random", "Glucose, random", "Diabetes"],
  ["hba1c", "HbA1c", "Diabetes"],
  ["estimated_average_glucose", "Estimated average glucose", "Diabetes"],
  ["insulin_fasting", "Insulin, fasting", "Diabetes"],
  // Vitamins
  ["vitamin_d_25oh", "Vitamin D (25-OH)", "Vitamins"],
  ["vitamin_b12", "Vitamin B12", "Vitamins"],
  ["folate", "Folate", "Vitamins"],
  // Iron studies
  ["serum_iron", "Iron (serum)", "Iron studies"],
  ["tibc", "TIBC", "Iron studies"],
  ["uibc", "UIBC", "Iron studies"],
  ["transferrin_saturation", "Transferrin saturation", "Iron studies"],
  ["ferritin", "Ferritin", "Iron studies"],
  ["transferrin", "Transferrin", "Iron studies"],
  // Urine routine and microscopy
  ["urine_colour", "Urine colour", "Urine"],
  ["urine_appearance", "Urine appearance", "Urine"],
  ["urine_ph", "Urine pH", "Urine"],
  ["urine_specific_gravity", "Urine specific gravity", "Urine"],
  ["urine_protein", "Urine protein / albumin", "Urine"],
  ["urine_glucose", "Urine glucose / sugar", "Urine"],
  ["urine_ketones", "Urine ketones", "Urine"],
  ["urine_bilirubin", "Urine bilirubin", "Urine"],
  ["urine_urobilinogen", "Urine urobilinogen", "Urine"],
  ["urine_blood", "Urine blood", "Urine"],
  ["urine_nitrite", "Urine nitrite", "Urine"],
  ["urine_leukocyte_esterase", "Urine leukocyte esterase", "Urine"],
  ["urine_pus_cells", "Urine pus cells", "Urine"],
  ["urine_rbc", "Urine RBCs", "Urine"],
  ["urine_epithelial_cells", "Urine epithelial cells", "Urine"],
  ["urine_casts", "Urine casts", "Urine"],
  ["urine_crystals", "Urine crystals", "Urine"],
  ["urine_microalbumin", "Urine microalbumin", "Urine"],
  ["urine_albumin_creatinine_ratio", "Urine albumin / creatinine ratio", "Urine"],
  // Infection and inflammation
  ["crp", "CRP", "Infection and inflammation"],
  ["hs_crp", "hs-CRP", "Infection and inflammation"],
  ["procalcitonin", "Procalcitonin", "Infection and inflammation"],
  ["dengue_ns1", "Dengue NS1 antigen", "Infection and inflammation"],
  ["dengue_igm", "Dengue IgM", "Infection and inflammation"],
  ["dengue_igg", "Dengue IgG", "Infection and inflammation"],
  ["malaria_antigen", "Malaria antigen", "Infection and inflammation"],
  ["malaria_smear", "Malaria parasite smear", "Infection and inflammation"],
  ["widal_o", "Widal S. typhi O (TO)", "Infection and inflammation"],
  ["widal_h", "Widal S. typhi H (TH)", "Infection and inflammation"],
  ["widal_ah", "Widal S. paratyphi AH", "Infection and inflammation"],
  ["widal_bh", "Widal S. paratyphi BH", "Infection and inflammation"],
  ["typhoid_igm", "Typhoid IgM", "Infection and inflammation"],
  ["hbsag", "HBsAg (hepatitis B)", "Infection and inflammation"],
  ["anti_hcv", "Anti-HCV (hepatitis C)", "Infection and inflammation"],
  ["hiv", "HIV", "Infection and inflammation"],
  ["vdrl", "VDRL", "Infection and inflammation"],
  // Heart
  ["troponin", "Troponin", "Heart"],
  ["ck_mb", "CK-MB", "Heart"],
  ["cpk", "CPK (total)", "Heart"],
  ["nt_pro_bnp", "NT-proBNP", "Heart"],
  ["ldh", "LDH", "Heart"],
  ["homocysteine", "Homocysteine", "Heart"],
  // Coagulation
  ["prothrombin_time", "Prothrombin time", "Coagulation"],
  ["inr", "INR", "Coagulation"],
  ["aptt", "APTT", "Coagulation"],
  ["d_dimer", "D-dimer", "Coagulation"],
  ["fibrinogen", "Fibrinogen", "Coagulation"],
  // Hormones
  ["testosterone", "Testosterone", "Hormones"],
  ["prolactin", "Prolactin", "Hormones"],
  ["lh", "LH", "Hormones"],
  ["fsh", "FSH", "Hormones"],
  ["estradiol", "Estradiol", "Hormones"],
  ["progesterone", "Progesterone", "Hormones"],
  ["cortisol", "Cortisol", "Hormones"],
  ["amh", "AMH", "Hormones"],
  ["beta_hcg", "Beta hCG", "Hormones"],
  // Tumour markers
  ["psa_total", "PSA, total", "Tumour markers"],
  ["psa_free", "PSA, free", "Tumour markers"],
  ["cea", "CEA", "Tumour markers"],
  ["ca_125", "CA-125", "Tumour markers"],
  ["ca_19_9", "CA 19-9", "Tumour markers"],
  ["afp", "AFP", "Tumour markers"],
  // Pancreas
  ["amylase", "Amylase", "Pancreas"],
  ["lipase", "Lipase", "Pancreas"],
  // Not in the list
  ["other", "Other", "Other"],
] as const;

export type StandardTestKey = (typeof LIST)[number][0];

/** The keys, for the structured-output enum. */
export const STANDARD_TEST_KEYS = LIST.map(([key]) => key) as unknown as readonly [StandardTestKey, ...StandardTestKey[]];

/** Display name and panel for each key, for labels in chat ("Platelet count (Complete blood count)"). */
export const STANDARD_TESTS: Record<StandardTestKey, { name: string; panel: string }> = Object.fromEntries(
  LIST.map(([key, name, panel]) => [key, { name, panel }]),
) as Record<StandardTestKey, { name: string; panel: string }>;

/**
 * The key a test's results are grouped by across reports: its standard name, or "other:" plus its printed name
 * (lowercase, letters and digits only) when it has none. Chat and the report pages both group by this.
 */
export function testKey(t: { standardName?: string | null; name: string }): string {
  return t.standardName && t.standardName !== "other" && Object.prototype.hasOwnProperty.call(STANDARD_TESTS, t.standardName)
    ? t.standardName
    : `other:${t.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}
