import {
  getSimulationParameters,
  saveSimulationParameters,
  restoreDefaultSimulationParameters,
  simulationParameterSpecs,
  normalizeSimulationParameter,
} from "../../logic/wireManager.js";
import i18n from "../../i18n/index.js";
import { showToast, showConfirm } from "../../components/feedback.js";
import { actionIcon, createIconButton } from "../../components/actionIcons.js";
import { remove } from "../../services/storage.js";
import { parseDimension } from "../calc/inputCollector.js";
import { isSupportedWireDiameter } from "../../utils/mathUtils.js";
import { loadUserCustomWires, saveUserCustomWires, importUserConfig, STORAGE_KEY } from "./wiresStore.js";

// 当前配置页的导线草稿
let currentDisplayData = null;
const simulationDraft = new Map();


// 用于存储当前重复的线规值 (存储的是 gauge 字符串)
let duplicateGaugeValues = new Set();

// 辅助函数：检查并更新重复的线规
function updateDuplicateGaugeState() {
  duplicateGaugeValues.clear();
  const gaugeCounts = new Map(); // key: gauge 字符串, value: count
  currentDisplayData.forEach((wire) => {
    const gaugeStr = String(wire.gauge ?? "").trim();
    if (gaugeStr !== "") {
      gaugeCounts.set(gaugeStr, (gaugeCounts.get(gaugeStr) || 0) + 1);
    }
  });
  for (const [gaugeStr, count] of gaugeCounts) {
    if (count > 1) {
      duplicateGaugeValues.add(gaugeStr);
    }
  }
  document.querySelectorAll('#main-data-table-config-body [data-field="gauge"]').forEach((input) => {
    const duplicate = duplicateGaugeValues.has(input.value.trim());
    input.classList.toggle("input-error", duplicate);
    if (duplicate) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  });
}

/**
 * 渲染“配置”页面，绑定表格与模拟参数区的逻辑与事件。
 * @param {HTMLElement} container - 页面容器根元素。
 */
export function renderConfigPage(container) {
  container.innerHTML = `
    <div class="page-config">
      <div class="layout-left">
        <!-- 左侧：自定义标准导线配置区 -->
        <div class="group-config-table" id="group-config-table">
          <div class="group-title">
            <div class="title-container"><span data-i18n="config_standard_wires_title">自定义标准导线</span></div>
            <div class="group-actions">
              <button type="button" class="calc-table-btn icon-action" id="add-new-wire-btn-cfg" data-i18n-title="common_add" title="新增">${actionIcon("add")}</button>
              <button type="button" class="calc-table-btn icon-action" id="save-config-btn-cfg" data-i18n-title="common_save" title="保存">${actionIcon("save")}</button>
              <button type="button" class="calc-table-btn btn-danger icon-action" id="restore-defaults-btn-cfg" data-i18n-title="config_standard_wires_button_restore_defaults" title="恢复默认">${actionIcon("reset")}</button>
            </div>
          </div>
          <div class="calc-table-content" id="config-table-content">
            <div id="config-table-header-wrapper">
              <table id="main-data-table-config" class="main-data-table calc-table calc-table-fixed">
                <thead>
                  <tr>
                    <th data-i18n="common_index">序号</th>
                    <th data-i18n="common_gauge">线规</th>
                    <th data-i18n="config_wire_diameter">线径 (mm)</th>
                    <th data-i18n="config_standard_wires_table_header_operations">操作</th>
                  </tr>
                </thead>
              </table>
            </div>
            <div id="actual-table-display-area">
              <table id="main-data-table-config-body" class="main-data-table calc-table calc-table-fixed">
                <tbody>
                  <tr>
                    <td colspan="4" class="u-text-center u-p-20" data-i18n="config_standard_wires_table_loading">正在加载配置...</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div class="layout-right">
        <!-- 右侧：模拟参数配置区域 -->
        <div class="group-simulation-params" id="layout-simulation-params">
          <div class="group-title">
            <div class="title-container"><span data-i18n="config_simulation_params_title">模拟参数配置</span></div>
            <div class="group-actions">
              <button type="button" class="calc-table-btn icon-action" id="save-sim-params-btn" data-i18n-title="config_simulation_params_button_save" title="保存">${actionIcon("save")}</button>
              <button type="button" class="calc-table-btn btn-danger icon-action" id="restore-sim-params-btn" data-i18n-title="config_simulation_params_button_restore_defaults" title="恢复默认">${actionIcon("reset")}</button>
            </div>
          </div>
          <div class="simulation-params-content">
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="sim-count-label" data-i18n="config_simulation_params_params_sim_count_title">计算次数</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_sim_count_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="sim-count" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="sim-count-label" type="range" id="sim-count-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="sim-count-label" type="text" id="sim-count-input" class="drag-area-input">
                </div>
              </div>
            </div>
            <!-- PI 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="pi-label" data-i18n="config_simulation_params_params_pi_title">π (PI)</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_pi_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="pi" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="pi-label" type="range" id="pi-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="pi-label" type="text" id="pi-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- SNG_R2_TO_R1 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="r2r1-label" data-i18n="config_simulation_params_params_r2r1_title">容器半径比 (R2/R1)</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_r2r1_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="r2r1" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="r2r1-label" type="range" id="r2r1-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="r2r1-label" type="text" id="r2r1-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- ACCELERATION 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="accel-label" data-i18n="config_simulation_params_params_acceleration_title">加速系数</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_acceleration_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="accel" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="accel-label" type="range" id="accel-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="accel-label" type="text" id="accel-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- WEIGHT_FACTOR 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="weight-label" data-i18n="config_simulation_params_params_weight_factor_title">质量因子</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_weight_factor_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="weight" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="weight-label" type="range" id="weight-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="weight-label" type="text" id="weight-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- CONVERGENCE_THRESHOLD 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="conv-label" data-i18n="config_simulation_params_params_convergence_threshold_title">收敛阈值</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_convergence_threshold_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="conv" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="conv-label" type="range" id="conv-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="conv-label" type="text" id="conv-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- MAX_ITERATIONS_RUNPACKING 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="max-iter-run-label" data-i18n="config_simulation_params_params_max_iterations_run_title">主循环最大迭代次数</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_max_iterations_run_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="max-iter-run" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="max-iter-run-label" type="range" id="max-iter-run-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="max-iter-run-label" type="text" id="max-iter-run-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- MAX_ITERATIONS_PACKSTEP 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="max-iter-step-label" data-i18n="config_simulation_params_params_max_iterations_step_title">单步最大迭代次数</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_max_iterations_step_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="max-iter-step" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="max-iter-step-label" type="range" id="max-iter-step-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="max-iter-step-label" type="text" id="max-iter-step-input" class="drag-area-input">
                </div>
              </div>
            </div>

            <!-- CONTAINER_ADJUST_FACTOR 参数配置 -->
            <div class="param-group">
              <div class="param-header">
                <div class="param-title" id="container-adjust-label" data-i18n="config_simulation_params_params_container_adjust_title">容器调整系数</div>
                <details class="inline-help">
                  <summary data-i18n-title="sidebar_tooltip_help" title="帮助"></summary>
                  <p data-i18n="config_simulation_params_params_container_adjust_description"></p>
                </details>
                <button type="button" class="param-reset-btn icon-action" data-param="container-adjust" data-i18n-title="config_simulation_params_reset_button_title" title="恢复此参数为默认值">${actionIcon("reset")}</button>
              </div>
              <div class="drag-area-content">
                <input aria-labelledby="container-adjust-label" type="range" id="container-adjust-range" class="drag-area-range">
                <div class="input-with-unit-wrapper">
                  <input aria-labelledby="container-adjust-label" type="text" id="container-adjust-input" class="drag-area-input">
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="config-bottom-bar">
      <div class="history-save-option">
        <!-- 占位元素-->
      </div>
      <button type="button" class="action-bar-btn icon-action" id="import-config-btn-cfg" data-i18n-title="config_standard_wires_button_import" title="导入配置">${actionIcon("upload")}</button>
      <button type="button" class="action-bar-btn icon-action" id="export-config-btn-cfg" data-i18n-title="config_standard_wires_button_export" title="导出配置">${actionIcon("download")}</button>
    </div>
  `;

  // 更新样式
  const oldStyleSheet = document.getElementById("config-page-styles");
  if (oldStyleSheet) oldStyleSheet.remove();

  const tableContainer = container.querySelector("#group-config-table");
  const tableDisplayArea = container.querySelector(
    "#actual-table-display-area",
  );
  const actionsContainer = tableContainer.querySelector(".group-actions");
  const addNewWireBtn = actionsContainer.querySelector("#add-new-wire-btn-cfg");
  const saveBtn = actionsContainer.querySelector("#save-config-btn-cfg");
  const restoreDefaultsBtn = actionsContainer.querySelector(
    "#restore-defaults-btn-cfg",
  );

  // --- 核心渲染和状态管理函数 ---
  function renderTable() {
    const tableBody = document.querySelector(
      "#actual-table-display-area table tbody",
    );
    if (!tableBody) return;
    tableBody.innerHTML = "";
    currentDisplayData.forEach((wireData, index) => {
      const tr = document.createElement("tr");
      // 序号单元格
      const thIndex = tr.insertCell();
      thIndex.textContent = index + 1;
      // 线规单元格（仅输入框，自动匹配参数）
      const gaugeTd = tr.insertCell();
      const gaugeInput = document.createElement("input");
      gaugeInput.type = "text";
      gaugeInput.className = "config-input";
      gaugeInput.dataset.index = index;
      gaugeInput.dataset.field = "gauge";
      gaugeInput.placeholder = i18n.getMessage(
        "config_input_placeholder_gauge",
      );
      gaugeInput.value = wireData.gauge ?? "";
      gaugeInput.setAttribute("aria-label", i18n.getMessage("common_gauge"));
      gaugeInput.addEventListener("input", () => {
        wireData.gauge = gaugeInput.value;
        updateDuplicateGaugeState();
      });
      gaugeInput.addEventListener("blur", () => {
        wireData.gauge = gaugeInput.value = gaugeInput.value.trim();
        updateDuplicateGaugeState();
      });
      gaugeInput.addEventListener("keydown", formatOnEnter);
      gaugeTd.appendChild(gaugeInput);
      // OD 单元格
      const diameterTd = tr.insertCell();
      const diameterInput = document.createElement("input");
      diameterInput.type = "number";
      diameterInput.step = "any";
      diameterInput.min = "0";
      diameterInput.dataset.index = index;
      diameterInput.dataset.field = "od";
      diameterInput.className = "config-input";
      diameterInput.setAttribute("aria-label", i18n.getMessage("config_wire_diameter"));
      diameterInput.value = wireData.od ?? "";
      diameterInput.addEventListener("input", () => { wireData.od = diameterInput.value; });
      diameterInput.addEventListener("blur", () => {
        if (diameterInput.value !== "") diameterInput.value = String(Number(diameterInput.value));
        wireData.od = diameterInput.value;
      });
      diameterInput.addEventListener("keydown", formatOnEnter);
      diameterTd.appendChild(diameterInput);
      // 操作单元格
      const actionTd = tr.insertCell();
      const deleteBtn = createIconButton("delete", "config_standard_wires_table_delete_row", "btn-icon btn-danger");
      deleteBtn.dataset.index = index;
      deleteBtn.addEventListener("click", () => {
        currentDisplayData.splice(index, 1);
        renderTable();
        const next = tableBody.rows[Math.min(index, tableBody.rows.length - 1)];
        (next?.querySelector("button") ?? addNewWireBtn).focus();
      });
      actionTd.appendChild(deleteBtn);
      tableBody.appendChild(tr);
    });
    // 滚动条宽度调整逻辑
    const bodyWrapper = document.querySelector("#actual-table-display-area");
    const headerWrapper = document.querySelector(
      "#config-table-header-wrapper",
    );
    if (bodyWrapper && headerWrapper) {
      const scrollbarWidth = bodyWrapper.offsetWidth - bodyWrapper.clientWidth;
      headerWrapper.style.paddingRight =
        scrollbarWidth > 0 ? `${scrollbarWidth}px` : "0px";
    }
    updateDuplicateGaugeState();
  }

  function formatOnEnter(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.currentTarget.blur();
  }

  function loadInitialData() {
    // 配置界面只显示自定义内容
    currentDisplayData ??= loadUserCustomWires();
    renderTable();
  }

  // --- 按钮事件监听器 ---
  addNewWireBtn.addEventListener("click", () => {
    // 新增的参数放在最上方
    currentDisplayData.unshift({
      gauge: null,
      od: null,
    });
    renderTable();
    container.querySelector('#main-data-table-config-body [data-field="gauge"]')?.focus();
  });

  saveBtn.addEventListener("click", () => {
    const validList = currentDisplayData.map((wire) => ({
      gauge: String(wire.gauge ?? "").trim(),
      od: parseDimension(wire.od),
    }));
    const gauges = new Set();
    for (const [index, wire] of validList.entries()) {
      if (!wire.gauge || !isSupportedWireDiameter(wire.od)) {
        showToast(i18n.getMessage("config_standard_wires_message_invalid_od_error", {
          index: index + 1, gauge: wire.gauge,
        }), "error");
        return;
      }
      if (gauges.has(wire.gauge)) {
        showToast(i18n.getMessage("config_standard_wires_message_duplicate_gauge_error"), "error");
        return;
      }
      gauges.add(wire.gauge);
    }

    // 8. 保存到存储层
    try {
      // 只保存与标准库不同或新增的自定义条目
      saveUserCustomWires(validList);
      currentDisplayData = validList;
      showToast(i18n.getMessage("config_standard_wires_message_saved"), "success");
      renderTable();
    } catch (error) {
      console.error("保存配置到存储层失败:", error);
      showToast(i18n.getMessage("config_standard_wires_message_save_fail", { error: error.message }), "error");
    }
  });

  restoreDefaultsBtn.addEventListener("click", async () => {
    const ok = await showConfirm(i18n.getMessage("config_standard_wires_message_confirm_restore"));
    if (ok) {
      try {
        if (!remove(STORAGE_KEY)) throw new Error("Could not clear custom wires");
        currentDisplayData = [];
        renderTable();
      } catch (error) {
        console.error("恢复默认配置失败:", error);
        showToast(i18n.getMessage("config_standard_wires_message_restore_fail", { error: error.message }), "error");
      }
    }
  });

  // --- 初始加载 ---
  loadInitialData();

  // 加载初始数据
  bindSimulationParams(container);

  // 更新国际化文本
  i18n.updatePageTexts();

  // 添加导入导出功能
  const importConfigBtn = container.querySelector("#import-config-btn-cfg");
  const exportConfigBtn = container.querySelector("#export-config-btn-cfg");

  if (importConfigBtn) {
    importConfigBtn.addEventListener("click", () => handleImportConfig(container, renderTable));
  }

  if (exportConfigBtn) {
    exportConfigBtn.addEventListener("click", handleExportConfig);
  }
}

// 导入配置功能
function handleImportConfig(container, renderTable) {
  const configTable = container.querySelector("#group-config-table");
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";

  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (event) {
      try {
        const configData = JSON.parse(event.target.result);

        const result = importUserConfig(configData);
        if (!result) {
          showToast(i18n.getMessage("config_import_invalid_format"), "error");
          return;
        }

        currentDisplayData = result;
        simulationDraft.clear();
        if (container.querySelector("#group-config-table") === configTable) {
          renderTable();
          loadSimulationParams();
        } else if (container.querySelector("#group-config-table")) {
          renderConfigPage(container);
        }
        showToast(i18n.getMessage("config_import_success"), "success");
      } catch (error) {
        console.error("导入配置失败:", error);
        showToast(i18n.getMessage("config_import_error", { error: error.message }), "error");
      }
    };
    reader.onerror = () => showToast(i18n.getMessage("config_import_error", { error: reader.error.message }), "error");
    reader.readAsText(file);
  };

  input.click();
}

// 导出配置功能
function handleExportConfig() {
  try {
    // 获取当前自定义导线数据
    const customWires = loadUserCustomWires();

    // 获取当前模拟参数
    const simulationParams = getSimulationParameters();

    // 构建导出数据
    const exportData = {
      version: "1.0",
      exportTime: new Date().toISOString(),
      customWires: customWires,
      simulationParameters: simulationParams,
    };

    // 创建并下载文件
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `wire-config-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    console.error("导出配置失败:", error);
    showToast(i18n.getMessage("config_export_error", { error: error.message }), "error");
  }
}

// --- 模拟参数区逻辑 ---

function loadSimulationParams() {
  const params = getSimulationParameters();
  for (const [id, { key }] of Object.entries(simulationParameterSpecs)) {
    document.getElementById(id + "-range").value = params[key];
    document.getElementById(id + "-input").value = params[key];
  }
}

function bindSimulationParams(container) {
  const readParams = [];
  const params = getSimulationParameters();
  for (const [id, spec] of Object.entries(simulationParameterSpecs)) {
    const range = container.querySelector("#" + id + "-range");
    const input = container.querySelector("#" + id + "-input");
    range.min = spec.min;
    range.max = spec.max;
    range.step = spec.step;
    const read = () => normalizeSimulationParameter(parseDimension(input.value), spec);
    const display = (value) => { range.value = input.value = value; };
    const editValue = (value) => {
      display(value);
      simulationDraft.set(spec.key, input.value);
    };
    display(params[spec.key]);
    if (simulationDraft.has(spec.key)) {
      input.value = simulationDraft.get(spec.key);
      range.value = read();
    }
    range.addEventListener("input", () => editValue(Number(range.value)));
    input.addEventListener("input", () => {
      range.value = read();
      simulationDraft.set(spec.key, input.value);
    });
    input.addEventListener("blur", () => editValue(read()));
    container.querySelector('.param-reset-btn[data-param="' + id + '"]')
      .addEventListener("click", () => editValue(spec.initial));
    readParams.push(() => [spec.key, read()]);
  }

  container.querySelector("#save-sim-params-btn").addEventListener("click", () => {
    try {
      saveSimulationParameters(Object.fromEntries(readParams.map((read) => read())));
      simulationDraft.clear();
      loadSimulationParams();
      showToast(i18n.getMessage("config_simulation_params_message_saved"), "success");
    } catch (error) {
      showToast(i18n.getMessage("config_standard_wires_message_save_fail", { error: error.message }), "error");
    }
  });

  const restoreButton = container.querySelector("#restore-sim-params-btn");
  restoreButton.addEventListener("click", async () => {
    const ok = await showConfirm(i18n.getMessage("config_simulation_params_message_confirm_restore"));
    if (ok) {
      restoreDefaultSimulationParameters();
      simulationDraft.clear();
      if (restoreButton.isConnected) loadSimulationParams();
      showToast(i18n.getMessage("config_simulation_params_message_restored"), "success");
    }
  });
}
