import i18n from "../../i18n/index.js";
import { isSupportedWireDiameter } from "../../utils/mathUtils.js";

// —— 数量上限（防止 UI 粘贴/DevTools/localStorage 恢复绕过 maxLength=4 造成冻结） ——
export const MAX_QTY_PER_ROW = 10000;
export const MAX_TOTAL_WIRES = 50000;

export function parseWholeNumber(value) {
  const text = String(value ?? "").trim();
  return /^\d+$/.test(text) ? Number(text) : NaN;
}

export function parseDimension(value) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return NaN;
  const dimension = Number(text);
  return Number.isFinite(dimension) ? dimension : NaN;
}

/**
 * 统一的输入收集与校验流程，返回标准化状态与警告信息。
 * 与 UI 解耦：通过参数传入页面的行数据与输入值。
 *
 * @param {Object} params
 * @param {Array} params.standardRows - 标准导线行 [{ gauge, type, od, qty }, ...]
 * @param {Array} params.specialRows - 自定义线径行 [{ od, qty }, ...]
 * @param {Array} params.wrapRows - 覆盖物层 [{ thick }, ...]
 * @param {string|number} params.toleranceValue - 容差值（100-200）
 * @param {string|number} params.scoreValue - 模拟次数（1-100）
 * @returns {{ ok: boolean, wireRadii: number[], totalWrappingThickness: number, numSimulations: number, toleranceFactor: number, warnings: string[] }}
 */
export function collectAndValidateInputs({
  standardRows,
  highSpeedRows,
  specialRows,
  wrapRows,
  toleranceValue,
  scoreValue,
}) {
  const warnings = [];

  // 收集导线半径 —— 收集前做单行 qty 上限 + 累计总数上限校验，
  // 校验失败立即返回，不将超限行按 qty 展开推入数组，避免内存暴涨/UI 冻结。
  const wireRadii = [];
  let limitError = null;
  let totalWrappingThickness = 0;

  function processRows(rows, kindMsgKey, kindFallback) {
    if (limitError) return;
    const list = rows || [];
    for (let idx = 0; idx < list.length; idx++) {
      const row = list[idx];
      if (String(row.qty ?? "").trim() === "") continue;
      const qty = parseWholeNumber(row.qty);
      if (qty === 0) continue;
      const od = parseDimension(row.od);
      if (Number.isNaN(qty) || !isSupportedWireDiameter(od)) {
        limitError = i18n.getMessage("calc_message_invalid_wire_row", {
          kind: i18n.getMessage(kindMsgKey),
          row: String(idx + 1),
        });
        return;
      }

      // 单行上限
      if (qty > MAX_QTY_PER_ROW) {
        const kind = i18n.getMessage(kindMsgKey) || kindFallback;
        limitError =
          i18n.getMessage("calc_message_qty_row_exceeded", {
            kind,
            row: String(idx + 1),
            qty: String(qty),
            max: String(MAX_QTY_PER_ROW),
          }) ||
          `${kind}第 ${idx + 1} 行数量 ${qty} 超过单行上限 ${MAX_QTY_PER_ROW}`;
        return;
      }

      // 累计上限（在展开前判定；若超限则不推入本行）
      if (wireRadii.length + qty > MAX_TOTAL_WIRES) {
        const projected = wireRadii.length + qty;
        limitError =
          i18n.getMessage("calc_message_total_wires_exceeded", {
            max: String(MAX_TOTAL_WIRES),
            total: String(projected),
          }) ||
          `总导线数量 ${projected} 超过累计上限 ${MAX_TOTAL_WIRES}`;
        return;
      }

      const radius = od / 2;
      for (let i = 0; i < qty; i++) wireRadii.push(radius);
    }
  }
  processRows(standardRows, "calc_qty_kind_standard", "标准导线");
  processRows(highSpeedRows, "calc_high_speed_title", "高速导线");
  processRows(specialRows, "calc_qty_kind_special", "自定义线径");

  if (!limitError) {
    for (const [index, row] of (wrapRows || []).entries()) {
      if (String(row.thick ?? "").trim() === "") continue;
      const thick = parseDimension(row.thick);
      totalWrappingThickness += thick;
      if (!Number.isFinite(4 * totalWrappingThickness)) {
        limitError = i18n.getMessage("calc_message_invalid_wrap_row", {
          row: String(index + 1),
        });
        break;
      }
    }
  }

  if (limitError) {
    warnings.push(limitError);
    return {
      ok: false,
      wireRadii: [],
      totalWrappingThickness: 0,
      numSimulations: 0,
      toleranceFactor: 0,
      warnings,
    };
  }

  if (wireRadii.length === 0) {
    warnings.push(i18n.getMessage("calc_message_no_valid_wires"));
    return {
      ok: false,
      wireRadii,
      totalWrappingThickness: 0,
      numSimulations: 10,
      toleranceFactor: 1.1,
      warnings,
    };
  }

  // 容差（100-200）
    const toleranceVal = parseWholeNumber(toleranceValue);
  let toleranceFactor;
    if (isNaN(toleranceVal) || toleranceVal < 100 || toleranceVal > 200) {
      warnings.push(
      i18n.getMessage("calc_message_invalid_tolerance") ||
        "Invalid tolerance",
      );
      return {
        ok: false,
        wireRadii,
        totalWrappingThickness,
        numSimulations: 0,
        toleranceFactor: 0,
        warnings,
      };
    }
  const useWireDiameter = wireRadii.length === 1 && totalWrappingThickness === 0;
  toleranceFactor = useWireDiameter ? 1 : toleranceVal / 100;

  // 计算次数（1-100）
    const scoreVal = parseWholeNumber(scoreValue);
  let numSimulations;
    if (isNaN(scoreVal) || scoreVal < 1 || scoreVal > 100) {
      warnings.push(
      i18n.getMessage("calc_message_invalid_score") || "Invalid simulation count",
      );
      return {
        ok: false,
        wireRadii,
        totalWrappingThickness,
        numSimulations: 0,
        toleranceFactor,
        warnings,
      };
    }
  numSimulations = scoreVal;

  return {
    ok: true,
    wireRadii,
    totalWrappingThickness,
    numSimulations,
    toleranceFactor,
    warnings,
  };
}
