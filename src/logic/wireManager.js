// Return fresh rows so editing a draft cannot change the reset values.
export function getDefaultCalculationInputs() {
  return {
    wireStandard: "DE",
    standardRows: [
      { gauge: "0.35", type: "FLRY-B", od: "", qty: "0" },
      { gauge: "0.5", type: "FLRY-B", od: "", qty: "0" },
    ],
    highSpeedRows: [{ model: "Caleb RTK-031", qty: "0" }],
    specialRows: [{ od: "2.5", qty: "0" }],
    wrapRows: [{ thick: "0.5" }],
  };
}

export const SIMULATION_PARAMETERS_KEY = "simulationParameters";

export const simulationParameterSpecs = {
  "sim-count": { key: "SIMULATION_COUNT", min: 1, max: 100, step: 1, initial: 10 },
  pi: { key: "PI", min: 3.14, max: 3.15, step: "any", initial: 3.1415926535 },
  r2r1: { key: "SNG_R2_TO_R1", min: 1, max: 1.1, step: 0.001, initial: 1.01 },
  accel: { key: "ACCELERATION", min: 1, max: 3, step: 0.1, initial: 1.6 },
  weight: { key: "WEIGHT_FACTOR", min: 1, max: 5, step: 0.1, initial: 2 },
  conv: { key: "CONVERGENCE_THRESHOLD", min: 0.0001, max: 0.01, step: 0.0001, initial: 0.0012 },
  "max-iter-run": { key: "MAX_ITERATIONS_RUNPACKING", min: 100, max: 1000, step: 10, initial: 500 },
  "max-iter-step": { key: "MAX_ITERATIONS_PACKSTEP", min: 5, max: 30, step: 1, initial: 15 },
  "container-adjust": { key: "CONTAINER_ADJUST_FACTOR", min: 0.01, max: 0.2, step: 0.01, initial: 0.05 },
};

export function normalizeSimulationParameter(value, { min, max, step, initial }) {
  const bounded = Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : initial;
  if (step === "any") return bounded;
  return Number((min + Math.round((bounded - min) / step) * step).toFixed(10));
}

export function validateSimulationParameters(params) {
  if (!params || typeof params !== "object" || Array.isArray(params)) return false;
  return Object.values(simulationParameterSpecs).every(({ key, min, max, step }) => {
    if (!Object.hasOwn(params, key)) return true;
    const value = params[key];
    return Number.isFinite(value) && value >= min && value <= max &&
      (step === "any" || step < 1 || Number.isInteger(value));
  });
}

export function getDefaultSimulationParameters() {
  return Object.fromEntries(Object.values(simulationParameterSpecs).map(({ key, initial }) => [key, initial]));
}

export function getSimulationParameters() {
  try {
    const stored = JSON.parse(localStorage.getItem(SIMULATION_PARAMETERS_KEY)) ?? {};
    return Object.fromEntries(Object.values(simulationParameterSpecs).map((spec) => [
      spec.key, normalizeSimulationParameter(stored[spec.key], spec),
    ]));
  } catch {
    return getDefaultSimulationParameters();
  }
}

export function saveSimulationParameters(params) {
  if (!validateSimulationParameters(params)) throw new TypeError("Invalid simulation parameters");
  const entries = Object.values(simulationParameterSpecs)
    .filter(({ key }) => Object.hasOwn(params, key))
    .map((spec) => [spec.key, normalizeSimulationParameter(params[spec.key], spec)]);
  localStorage.setItem(SIMULATION_PARAMETERS_KEY, JSON.stringify(Object.fromEntries(entries)));
}

export function restoreDefaultSimulationParameters() {
  localStorage.removeItem(SIMULATION_PARAMETERS_KEY);
}
