import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runSingleSimulation } from "../src/logic/simulationEngine.js";
import { getDefaultSimulationParameters } from "../src/logic/wireManager.js";
import { collectAndValidateInputs } from "../src/pages/calc/inputCollector.js";

const params = getDefaultSimulationParameters();
const catalog = JSON.parse(readFileSync(new URL("../src/storage/Database/WireCatalog.json", import.meta.url)));

function simulate(radii, seed, simulationParams = params) {
  const originalRandom = Math.random;
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  try {
    return runSingleSimulation(radii, simulationParams);
  } finally {
    Math.random = originalRandom;
  }
}

function assertValidPacking(result, radii, simulationParams = params) {
  assert.equal(result.converged, true, `Failed to converge for ${radii.length} wires`);
  assert.ok(Number.isFinite(result.containerRadius) && result.containerRadius > 0);
  if (radii.length > 2) {
    assert.ok(result.finalAvgPenetration <= simulationParams.CONVERGENCE_THRESHOLD);
    assert.ok(result.iterations <= simulationParams.MAX_ITERATIONS_RUNPACKING);
  }
  const wires = result.finalCircles.slice(2);
  assert.deepEqual(wires.map((wire) => wire.r), radii);
  assert.equal(result.finalCircles[1].r, result.containerRadius);
  for (let i = 0; i < wires.length; i++) {
    const a = wires[i];
    assert.ok(Math.hypot(a.x, a.y) + a.r <= result.containerRadius * (1 + 1e-10));
    for (const b of wires.slice(i + 1)) {
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= (a.r + b.r) * (1 - 1e-10));
    }
  }
}

test("FLRY-B 0.35 and other wire counts produce valid results for every sample", () => {
  for (const diameter of [catalog.DE["FLRY-B"]["0.35"], 0.35, 1.6, 2.5, 20.4]) {
    for (let count = 1; count <= 25; count++) {
      const radii = Array(count).fill(diameter / 2);
      for (let seed = 1; seed <= 10; seed++) {
        const result = simulate(radii, seed);
        assertValidPacking(result, radii);
        if (count <= 2) assert.equal(result.containerRadius * 2, diameter * count);
        if (count === 3) {
          const minimumDiameter = diameter * (1 + 2 / Math.sqrt(3));
          assert.ok(result.containerRadius * 2 >= minimumDiameter * (1 - 1e-10));
          assert.ok(result.containerRadius * 2 <= minimumDiameter * 1.02);
        }
      }
    }
  }
});

test("mixed standard, high-speed and custom inputs converge with default and stricter thresholds", () => {
  const inputs = collectAndValidateInputs({
    standardRows: [{ od: 1.4, qty: 3 }, { od: 1.6, qty: 2 }],
    highSpeedRows: [{ od: 3.1, qty: 2 }],
    specialRows: [{ od: 0.35, qty: 3 }],
    wrapRows: [{ thick: 0.5 }],
    toleranceValue: 110,
    scoreValue: 10,
  });
  assert.equal(inputs.ok, true);
  assert.equal(inputs.wireRadii.length, 10);
  assert.equal(inputs.totalWrappingThickness, 0.5);
  assert.equal(inputs.toleranceFactor, 1.1);
  for (const simulationParams of [params, { ...params, CONVERGENCE_THRESHOLD: 0.0001 }]) {
    for (let seed = 1; seed <= inputs.numSimulations; seed++) {
      assertValidPacking(simulate(inputs.wireRadii, seed, simulationParams), inputs.wireRadii, simulationParams);
    }
  }
});

test("supported minimum and maximum diameters preserve packing proportions", () => {
  for (const count of [3, 4, 5, 6, 7, 9, 20]) {
    const reference = simulate(Array(count).fill(0.5), 22).containerRadius;
    for (const diameter of [1e-8, 1e-6, 1e-4, 1e12]) {
      const radii = Array(count).fill(diameter / 2);
      const result = simulate(radii, 22);
      assertValidPacking(result, radii);
      assert.ok(Math.abs(result.containerRadius / diameter - reference) < 1e-9);
    }
  }
});
