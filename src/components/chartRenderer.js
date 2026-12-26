import i18n from "../i18n/index.js";

// src/components/chartRenderer.js
// Chart 获取封装：优先从全局作用域读取（由 popup.html 引入 UMD），缺失时给出明确错误
function getChartOrThrow() {
  const ChartGlobal = typeof window !== "undefined" ? window.Chart : undefined;
  if (!ChartGlobal) {
    console.error(
      "Chart.js 未加载：请确保 popup.html 中已引入 'src/vendor/chart.umd.js' 或改为模块化接入。",
    );
    throw new Error("Chart.js not available in global scope");
  }
  return ChartGlobal;
}

// 模拟历史折线图（CalcPage 使用），通过封装获取 Chart 构造器

/**
 * 渲染或更新模拟历史的折线图。
 * @param {string} canvasElementId - 用于渲染图表的HTML canvas元素的ID。
 * @param {Array<number>} diameters - 每次模拟运行的直径数组。
 * @param {Chart | null} currentChartInstance - 当前的 Chart.js 实例。
 * @returns {Chart | null} 新创建的 Chart.js 实例。
 */
export function renderSimulationHistoryChart(
  canvasElementId,
  diameters,
  currentChartInstance,
) {
  const chartCanvas = document.getElementById(canvasElementId);
  if (!chartCanvas) {
    console.error(`图表画布元素 (ID: '${canvasElementId}') 未找到。`);
    return currentChartInstance;
  }
  const chartCtx = chartCanvas.getContext("2d");
  if (!chartCtx) {
    console.error(
      `无法获取图表画布 (ID: '${canvasElementId}') 的2D渲染上下文。`,
    );
    return currentChartInstance;
  }

  if (currentChartInstance) {
    if (!diameters || diameters.length === 0) {
      const chartCtx = chartCanvas.getContext("2d");
      chartCtx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
      return null;
    }
    currentChartInstance.data.labels = diameters.map(
      (_, index) => i18n.getMessage("calc_chart_run", { index: index + 1 }),
    );
    currentChartInstance.data.datasets[0].data = diameters;
    currentChartInstance.data.datasets[0].label = i18n.getMessage("calc_chart_diameter");
    currentChartInstance.update();
    return currentChartInstance;
  }

  if (!diameters || diameters.length === 0) {
    chartCtx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
    return null;
  }

  const labels = diameters.map((_, index) => i18n.getMessage("calc_chart_run", { index: index + 1 }));

  try {
    const ChartCtor = getChartOrThrow();
    const theme = getComputedStyle(chartCanvas);
    const numericFont = { family: theme.getPropertyValue("--font-numeric").trim() };
    const tickStyle = { font: numericFont, color: theme.getPropertyValue("--color-text-muted").trim() };
    const newChartInstance = new ChartCtor(chartCtx, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          {
            label: i18n.getMessage("calc_chart_diameter"),
            data: diameters,
            borderColor: theme.getPropertyValue("--color-primary").trim(),
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { x: { ticks: tickStyle }, y: { ticks: tickStyle, beginAtZero: false } },
        plugins: { tooltip: { titleFont: numericFont, bodyFont: numericFont } },
      },
    });
    return newChartInstance;
  } catch (error) {
    console.error("创建 Chart.js 实例时出错:", error);
    chartCtx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
    return null;
  }
}
