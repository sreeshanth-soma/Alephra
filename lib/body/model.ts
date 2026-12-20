// The 3D body on Home: which organ each body system lights, and where each organ sits in the two models. No three.js
// here, so server code and the page's first load can use it; the drawing is in ./view.ts, loaded after the page.
//
// The models are the Human Reference Atlas (HuBMAP) united female and male bodies, simplified for the web, in
// public/body/f.glb and m.glb. The atlas has no thyroid gland, so Thyroid is a glow under the thyroid cartilage.
import type { SystemKey } from "@/lib/reports/systems";

export type Sex = "f" | "m";

/** Kept in this browser only: Alephra doesn't store anyone's sex. */
export const BODY_KEY = "alephra.body";
/** Sent on window when the choice changes in the account menu, so Home redraws without a reload. */
export const BODY_EVENT = "alephra:body";

export const readBody = (): Sex => {
  try {
    return localStorage.getItem(BODY_KEY) === "m" ? "m" : "f";
  } catch {
    return "f";
  }
};

export function saveBody(sex: Sex) {
  try {
    localStorage.setItem(BODY_KEY, sex);
  } catch {}
  window.dispatchEvent(new CustomEvent(BODY_EVENT, { detail: sex }));
}

/** Where a system shows on the body. "body" tints the whole skin, for systems that aren't one organ. */
export type Organ = "kidneys" | "heart" | "liver" | "pancreas" | "blood" | "thyroid" | "body";

export const ORGAN_OF: Record<SystemKey, Organ> = {
  kidneys: "kidneys",
  heart: "heart",
  blood: "blood",
  liver: "liver",
  sugar: "pancreas",
  pancreas: "pancreas",
  thyroid: "thyroid",
  vitamins: "body",
  hormones: "body",
  infection: "body",
  tumour: "body",
  other: "body",
  entered: "body",
};

/** The meshes in the models that a lit organ colours. Thyroid and the whole body have none of their own. */
export const MESHES_OF: Record<Organ, string[]> = {
  kidneys: ["kidneys"],
  heart: ["heart"],
  liver: ["liver"],
  pancreas: ["pancreas"],
  blood: ["vessels"],
  thyroid: [],
  body: [],
};

/** The systems a tapped mesh can open, in order of preference: the pancreas opens Blood sugar when there is one. */
export const SYSTEMS_OF_MESH: Record<string, SystemKey[]> = {
  kidneys: ["kidneys"],
  heart: ["heart"],
  liver: ["liver"],
  pancreas: ["sugar", "pancreas"],
  vessels: ["blood"],
};

type Point = [number, number, number];

/** Each model's height in metres, and a point on each organ (where its label line starts). */
export const BODY: Record<Sex, { height: number; anchors: Record<Organ, Point> }> = {
  f: {
    height: 1.6578,
    anchors: {
      kidneys: [0.084, 1.031, -0.045],
      heart: [0.042, 1.237, 0],
      pancreas: [0.038, 1.058, -0.014],
      liver: [-0.055, 1.14, -0.008],
      thyroid: [-0.003, 1.393, 0.035],
      blood: [0.004, 1.273, -0.024],
      body: [0, 0.995, 0],
    },
  },
  m: {
    height: 1.8243,
    anchors: {
      kidneys: [0.077, 1.206, -0.017],
      heart: [0.022, 1.389, 0.043],
      pancreas: [0.025, 1.253, 0.014],
      liver: [-0.073, 1.28, 0.016],
      thyroid: [0.001, 1.536, 0.046],
      blood: [0.002, 1.452, 0.01],
      body: [0, 1.095, 0],
    },
  },
};

/** The organs drawn on the body, each tappable; the thyroid is a dot at the neck. */
export const ORGANS = ["kidneys", "heart", "liver", "pancreas", "blood", "thyroid"] as const;
export type BodyOrgan = (typeof ORGANS)[number];

/** The organ a tapped mesh belongs to. */
export const ORGAN_OF_MESH: Record<string, BodyOrgan> = { kidneys: "kidneys", heart: "heart", liver: "liver", pancreas: "pancreas", vessels: "blood" };

/** The systems each organ can open, in order of preference. */
export const SYSTEMS_OF_ORGAN = (organ: BodyOrgan): SystemKey[] => (organ === "thyroid" ? ["thyroid"] : SYSTEMS_OF_MESH[MESHES_OF[organ][0]]);

/** What an organ with no tests says when it is pointed at. */
export const NO_TESTS: Record<BodyOrgan, string> = {
  kidneys: "No kidney or urine tests in your reports yet",
  heart: "No heart or cholesterol tests in your reports yet",
  liver: "No liver tests in your reports yet",
  pancreas: "No blood sugar or pancreas tests in your reports yet",
  blood: "No blood count tests in your reports yet",
  thyroid: "No thyroid tests in your reports yet",
};

/**
 * How an organ shows: "out" when any latest result is outside range, "old" when one was outside range over a year
 * ago and none is now, "in" when all are in range, "plain" for tests with no printed range, null with no tests.
 */
export type Tone = "out" | "old" | "in" | "plain";

/** An organ on the body, with the system a tap opens and the words its label shows. */
export type OrganState = { organ: BodyOrgan; key: SystemKey | null; tone: Tone | null; name: string; words: string };
