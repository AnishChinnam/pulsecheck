import { init, use } from "echarts/core";
import { LineChart, ScatterChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
use([
  LineChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  CanvasRenderer,
]);
export function trends(el, samples) {
  const root = document.createElement("div");
  root.style.height = "233px";
  root.setAttribute(
    "aria-label",
    "Latency over time. Use the range handles to zoom. The table below lists individual checks.",
  );
  el.replaceChildren(root);
  const chart = init(root, null, { renderer: "canvas" });
  const css = getComputedStyle(el),
    muted = css.getPropertyValue("--muted").trim(),
    line = css.getPropertyValue("--line").trim();
  const green = css.getPropertyValue("--green").trim(),
    red = css.getPropertyValue("--red").trim();
  const labels = samples.map((s) =>
    new Date(s.checked_at).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  );
  chart.setOption({
    animation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    animationDuration: 480,
    grid: { top: 15, bottom: 65, left: 58, right: 22 },
    tooltip: {
      trigger: "axis",
      renderMode: "richText",
      confine: true,
      valueFormatter: (v) => (v == null ? "—" : v + " ms"),
    },
    xAxis: {
      type: "category",
      data: labels,
      axisLabel: { color: muted, hideOverlap: true },
      axisLine: { lineStyle: { color: line } },
    },
    yAxis: {
      type: "value",
      axisLabel: { formatter: "{value} ms", color: muted },
      splitLine: { lineStyle: { color: line } },
    },
    dataZoom: [
      {
        type: "slider",
        height: 22,
        bottom: 6,
        showDetail: false,
        borderColor: line,
        brushSelect: false,
        fillerColor: "#41b89638",
      },
    ],
    series: [
      {
        name: "Success",
        type: "line",
        symbolSize: 5,
        showAllSymbol: false,
        itemStyle: { color: green },
        areaStyle: { opacity: 0.09 },
        data: samples.map((s) => (s.ok ? s.latency_ms : null)),
      },
      {
        name: "Latency spike",
        type: "scatter",
        symbol: "diamond",
        symbolSize: 13,
        itemStyle: { color: "#f4af44" },
        data: samples.map((s) => (s.anomaly ? s.latency_ms : null)),
      },
      {
        name: "Failure",
        type: "scatter",
        symbolSize: 9,
        itemStyle: { color: red },
        data: samples.map((s) => (s.ok ? null : s.latency_ms)),
      },
    ],
  });
  const resize = new ResizeObserver(() => chart.resize());
  resize.observe(el);
  return () => {
    resize.disconnect();
    chart.dispose();
  };
}
