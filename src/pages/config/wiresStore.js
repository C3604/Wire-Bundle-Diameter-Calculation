import { getJSON, setJSON } from "../../services/storage.js";
import {
  SIMULATION_PARAMETERS_KEY,
  saveSimulationParameters,
  validateSimulationParameters,
} from "../../logic/wireManager.js";
import { isSupportedWireDiameter } from "../../utils/mathUtils.js";

export const STORAGE_KEY = "userDefinedStandardWires";

export function normalizeCustomWires(wires) {
  if (!Array.isArray(wires)) throw new Error("customWires must be an array");
  return wires.flatMap((wire) => {
    if (!wire || typeof wire !== "object" || wire.gauge == null) {
      throw new Error("Each custom wire requires a gauge");
    }
    const gauge = String(wire.gauge).trim();
    if (Object.hasOwn(wire, "od")) return [{ gauge, od: wire.od }];
    const variants = Object.entries(wire.rawTypes || {
      thin: wire.thin, thick: wire.thick, ultraThin: wire.ultraThin,
    }).filter(([, od]) => od != null && String(od).trim() !== "");
    if (!variants.length) return [{ gauge, od: null }];
    const unique = new Set(variants.map(([, od]) => String(od)));
    if (unique.size === 1) return [{ gauge, od: variants[0][1] }];
    return variants.map(([type, od]) => ({ gauge: gauge + " (" + type + ")", od }));
  });
}

export function loadUserCustomWires() {
  try {
    return normalizeCustomWires(getJSON(STORAGE_KEY, []));
  } catch (error) {
    console.error("Invalid custom wire data:", error);
    return [];
  }
}

function validateCustomWires(customWires) {
  const rows = normalizeCustomWires(customWires).map(({ gauge, od }) => ({
    gauge,
    od: typeof od === "string" && od.trim() ? Number(od.replace(",", ".")) : od,
  }));
  const gauges = new Set();
  for (const { gauge, od } of rows) {
    if (!gauge || gauges.has(gauge) || !isSupportedWireDiameter(od)) {
      throw new Error("Custom wires require unique gauges and positive diameters");
    }
    gauges.add(gauge);
  }
  return rows;
}

export function saveUserCustomWires(customWires) {
  const rows = validateCustomWires(customWires);
  if (!setJSON(STORAGE_KEY, rows)) throw new Error("Could not save custom wires");
}

export function importUserConfig(data) {
  if (!data || !Array.isArray(data.customWires)) return null;
  const hasParams = Object.hasOwn(data, "simulationParameters");
  if (hasParams && !validateSimulationParameters(data.simulationParameters)) return null;

  let rows;
  try {
    rows = validateCustomWires(data.customWires);
  } catch {
    return null;
  }

  const previousParams = hasParams ? localStorage.getItem(SIMULATION_PARAMETERS_KEY) : null;
  if (hasParams) saveSimulationParameters(data.simulationParameters);
  if (!setJSON(STORAGE_KEY, rows)) {
    if (hasParams) {
      if (previousParams === null) localStorage.removeItem(SIMULATION_PARAMETERS_KEY);
      else localStorage.setItem(SIMULATION_PARAMETERS_KEY, previousParams);
    }
    throw new Error("Could not save custom wires");
  }
  return rows;
}
