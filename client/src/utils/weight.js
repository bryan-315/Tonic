// Body weight helpers for the diary. Tested in weight.test.js.
//
// Each weight is saved EXACTLY as typed, with its unit: { value: 182.4, unit: "lbs" }.
// When showing it, we convert it to the unit chosen in Settings. So switching
// lbs <-> kg changes how weights LOOK, never what was saved.

export const WEIGHT_UNITS = ['lbs', 'kg'];
export const MAX_WEIGHT = 1500; // a safety limit to catch typos like "18240", not a judgment

// The official definition: 1 lb = 0.45359237 kg
const KG_PER_LB = 0.45359237;

// Convert a weight between units: (180, "lbs", "kg") -> 81.646...
export const convertWeight = (value, from, to) => {
    if (from === to) return value;
    return from === 'lbs' ? value * KG_PER_LB : value / KG_PER_LB;
};

// Round to 1 decimal for showing: 81.6466 -> 81.6, 182 -> 182
export const roundWeight = (value) => Math.round(value * 10) / 10;

// A saved weight, as text in the chosen unit: ({ value: 180, unit: "lbs" }, "kg") -> "81.6"
export const weightText = (weight, unit) => String(roundWeight(convertWeight(weight.value, weight.unit, unit)));
