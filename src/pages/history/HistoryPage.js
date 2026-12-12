import highSpeedCatalog from "../../storage/Database/highSpeedWireCatalog.js";
import i18n from "../../i18n/index.js";
import { showToast, showConfirm } from "../../components/feedback.js";
import { getJSON, remove } from "../../services/storage.js";
import { getWireTypeLabel } from "../../utils/wireTypes.js";

const highSpeedNames = new Map(highSpeedCatalog.map((wire) => [wire.model, wire.name]));

function normalizeHistoryEntry(entry) {
  const specialWires = entry.specialWires || [];
  return {
    ...entry,
    standardWires: entry.standardWires || [],
    highSpeedWires: [...(entry.highSpeedWires || []), ...specialWires.filter((wire) => wire.model)],
    specialWires: specialWires.filter((wire) => !wire.model),
    wraps: entry.wraps || [],
  };
}

// 历史记录可能来自旧版标准体系（如已移除的查询页），其 standard 值没有对应的语言键。
// i18n.getMessage 在缺键时会原样返回键名，因此必须校验，避免界面和 CSV 直接显示 "calc_wire_standard_*"。
function getStandardLabel(standard) {
  if (!standard) return "";
  const key = "calc_wire_standard_" + standard;
  const label = i18n.getMessage(key);
  return label && label !== key ? label : "";
}

function formatWireSeries(wire) {
  return [getStandardLabel(wire.standard), getWireTypeLabel(wire.type)]
    .filter(Boolean)
    .join(" / ");
}

function formatHistorySummary(entry) {
  const date = new Date(entry.timestamp ?? NaN);
  const diameter = (value, legacy) => Number.isFinite(value)
    ? value.toFixed(3)
    : typeof legacy === "string" ? legacy.replace(/\s*mm\s*$/i, "") : "";
  return {
    time: Number.isFinite(date.getTime())
      ? date.toLocaleString(i18n.getCurrentLanguage().replace("_", "-"))
      : entry.calculationTime ?? "",
    tolerance: entry.tolerance != null ? `${entry.tolerance}%` : "",
    diameters: [
      diameter(entry.theoretical?.max, entry.maxTheoreticalDiameter),
      diameter(entry.theoretical?.min, entry.minTheoreticalDiameter),
      diameter(entry.theoretical?.avg, entry.avgTheoreticalDiameter),
      diameter(entry.final?.avg, entry.avgFinalDiameter),
    ],
  };
}

/**
 * 渲染“历史”页面并填充历史记录表与交互。
 * @param {HTMLElement} container - 页面容器根元素。
 */
export function renderHistoryPage(container) {
  container.innerHTML = `
    <div class="page-history">
      <div class="layout-history">
        <div class="group-history-list">
          <div class="group-title">
            <div class="title-container"><span class="emoji">📄</span><span data-i18n="history_title">历史记录列表</span></div>
            <div class="group-actions">
              <button class="calc-table-btn" id="export-csv-btn"><span class="emoji">📤</span><span class="text" data-i18n="common_export">导出</span></button>
              <button class="calc-table-btn btn-danger" id="clear-history-btn"><span class="emoji">🗑️</span><span class="text" data-i18n="history_button_clear">清除历史</span></button>
            </div>
          </div>
          <div class="calc-table-content" id="history-table-content">
            <div id="history-table-header-wrapper">
              <table id="main-data-table-history" class="main-data-table calc-table calc-table-fixed">
                <thead>
                  <tr>
                    <th data-i18n="history_table_header_index">序号</th>
                    <th data-i18n="history_table_header_time">时间</th>
                    <th data-i18n="history_table_header_standard_wires">标准导线</th>
                    <th data-i18n="history_table_header_high_speed_wires">高速导线</th>
                    <th data-i18n="history_table_header_special_wires">自定义线径</th>
                    <th data-i18n="history_table_header_wrapping">包裹</th>
                    <th data-i18n="history_table_header_tolerance">公差</th>
                    <th data-i18n="history_table_header_max_theoretical">理论最大直径</th>
                    <th data-i18n="history_table_header_min_theoretical">理论最小直径</th>
                    <th data-i18n="history_table_header_avg_theoretical">理论平均直径</th>
                    <th data-i18n="history_table_header_final_diameter">最终平均直径</th>
                  </tr>
                </thead>
              </table>
            </div>
            <div id="history-table-body-wrapper" class="u-scroll-y-auto u-max-h-800">
              <table id="main-data-table-history-body" class="main-data-table calc-table calc-table-fixed">
                <tbody></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const clearHistoryBtn = container.querySelector("#clear-history-btn");
  const exportCsvBtn = container.querySelector("#export-csv-btn");
  const historyTableBody = container.querySelector(
    "#main-data-table-history-body tbody",
  );

  // 加载并渲染历史记录
  function loadAndRenderHistory() {
    if (historyTableBody) {
      try {
        const history = getJSON("calculationHistory", []).map(normalizeHistoryEntry);
        historyTableBody.innerHTML = "";
        clearHistoryBtn.disabled = exportCsvBtn.disabled = history.length === 0;
        if (history.length > 0) {
          // 为了更好的可读性，后保存的记录显示在前面
          history
            .slice()
            .reverse()
            .forEach((entry, index) => {
              const tr = document.createElement("tr");
              // 将对象数组转换为更易读的字符串
              const formatWiresLines = (wires) =>
                wires.map((w) =>
                  w.gauge
                    ? `${w.gauge},${formatWireSeries(w)},${w.qty}`
                    : [highSpeedNames.get(w.model) ?? w.model, w.type, w.od, w.qty].filter((value) => value != null).join(","),
                );
              const formatWrapsLines = (wraps) => wraps.map((w) => `${w.thick}`);

              const summary = formatHistorySummary(entry);
              const cells = [
                String(history.length - index), summary.time,
                "", "", "", "", summary.tolerance, ...summary.diameters,
              ];

              cells.forEach((value, cellIdx) => {
                const td = document.createElement("td");
                if (cellIdx >= 2 && cellIdx <= 4) {
                  const wires = [entry.standardWires, entry.highSpeedWires, entry.specialWires][cellIdx - 2];
                  const lines = formatWiresLines(wires);
                  if (lines.length === 0) {
                    td.textContent = i18n.getMessage("history_text_none") || "无";
                  } else {
                    lines.forEach((line, i) => {
                      td.appendChild(document.createTextNode(line));
                      if (i !== lines.length - 1) td.appendChild(document.createElement("br"));
                    });
                  }
                } else if (cellIdx === 5) {
                  const lines = formatWrapsLines(entry.wraps);
                  if (lines.length === 0) {
                    td.textContent = i18n.getMessage("history_text_none") || "无";
                  } else {
                    lines.forEach((line, i) => {
                      td.appendChild(document.createTextNode(line));
                      if (i !== lines.length - 1) td.appendChild(document.createElement("br"));
                    });
                  }
                } else {
                  td.textContent = value;
                }
                tr.appendChild(td);
              });

              historyTableBody.appendChild(tr);
            });
        }
      } catch (e) {
        console.error("加载历史记录失败:", e);
        clearHistoryBtn.disabled = exportCsvBtn.disabled = true;
        historyTableBody.innerHTML = "";
        const trErr = document.createElement("tr");
        const tdErr = document.createElement("td");
        tdErr.colSpan = 11;
        tdErr.style.textAlign = "center";
        tdErr.style.padding = "20px";
        tdErr.setAttribute("role", "alert");
        tdErr.textContent = i18n.getMessage("history_message_load_error");
        trErr.appendChild(tdErr);
        historyTableBody.appendChild(trErr);
      }
    }

    // 调整表头以匹配可能出现的滚动条
    const bodyWrapper = container.querySelector("#history-table-body-wrapper");
    const headerWrapper = container.querySelector(
      "#history-table-header-wrapper",
    );
    if (bodyWrapper && headerWrapper) {
      const scrollbarWidth = bodyWrapper.offsetWidth - bodyWrapper.clientWidth;
      if (scrollbarWidth > 0) {
        headerWrapper.style.paddingRight = `${scrollbarWidth}px`;
      } else {
        headerWrapper.style.paddingRight = "0px";
      }
    }
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.onclick = async () => {
      const ok = await showConfirm(i18n.getMessage("history_confirm_clear"));
      if (ok) {
        try {
          if (!remove("calculationHistory")) throw new Error("Could not clear history");
          loadAndRenderHistory();
          showToast(i18n.getMessage("history_message_cleared"), "success");
        } catch (e) {
          console.error("清除历史记录失败:", e);
          showToast(i18n.getMessage("history_message_clear_error"), "error");
        }
      }
    };
  }

  if (exportCsvBtn) {
    exportCsvBtn.onclick = () => {
      try {
        const history = getJSON("calculationHistory", []).map(normalizeHistoryEntry);
        if (history.length === 0) {
          showToast(i18n.getMessage("history_message_no_records_to_export"), "warning");
          return;
        }

        // CSV头部，与表格列对应
        const headers = [
          i18n.getMessage("history_csv_header_index"),
          i18n.getMessage("history_csv_header_time"),
          i18n.getMessage("history_csv_header_standard_wires"),
          i18n.getMessage("history_csv_header_high_speed_wires"),
          i18n.getMessage("history_csv_header_special_wires"),
          i18n.getMessage("history_csv_header_wrapping"),
          i18n.getMessage("history_csv_header_tolerance"),
          i18n.getMessage("history_csv_header_max_theoretical"),
          i18n.getMessage("history_csv_header_min_theoretical"),
          i18n.getMessage("history_csv_header_avg_theoretical"),
          i18n.getMessage("history_csv_header_final_diameter"),
        ];

        // 辅助函数，处理多条目数据，将其合并到单个CSV单元格，用分号分隔
        const formatWiresForCSV = (wires) =>
          wires
            .map((w) =>
              w.gauge
                ? `${w.gauge},${formatWireSeries(w)},${w.qty}`
                : [highSpeedNames.get(w.model) ?? w.model, w.type, w.od, w.qty].filter((value) => value != null).join(","),
            )
            .join("; ") || i18n.getMessage("history_text_none");
        const formatWrapsForCSV = (wraps) =>
          wraps.map((w) => w.thick).join("; ") || i18n.getMessage("history_text_none");

        // 构建CSV内容
        let csvContent = headers.join(",") + "\r\n"; // 添加表头并换行

        history
          .slice()
          .reverse()
          .forEach((entry, index) => {
            const summary = formatHistorySummary(entry);
            const row = [
              history.length - index, // 序号
              summary.time,
              formatWiresForCSV(entry.standardWires),
              formatWiresForCSV(entry.highSpeedWires),
              formatWiresForCSV(entry.specialWires),
              formatWrapsForCSV(entry.wraps),
              summary.tolerance,
              ...summary.diameters,
            ];
            // 规范CSV字段转义：若包含逗号、分号、换行或引号，则用双引号包裹并将内部引号翻倍
            const escapeCsvField = (v) => {
              const s = String(v);
              if (/[",\r\n;]/.test(s)) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            };
            csvContent += row.map(escapeCsvField).join(",") + "\r\n";
          });

        // 创建Blob对象
        const blob = new Blob([csvContent], {
          type: "text/csv;charset=utf-8;",
        });

        // 创建下载链接
        const link = document.createElement("a");
        if (link.download !== undefined) {
          // 检测是否支持download属性
          const url = URL.createObjectURL(blob);
          link.setAttribute("href", url);
          link.setAttribute("download", "calculation_history.csv");
          link.style.visibility = "hidden";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } else {
          showToast(i18n.getMessage("history_message_download_not_supported"), "warning");
        }
      } catch (e) {
        console.error("导出CSV失败:", e);
        showToast(i18n.getMessage("history_message_export_error"), "error");
      }
    };
  }

  // 初始加载历史记录
  loadAndRenderHistory();

  // 更新国际化文本
  if (i18n && i18n.isInitialized()) {
    i18n.updatePageTexts();
  }
}
