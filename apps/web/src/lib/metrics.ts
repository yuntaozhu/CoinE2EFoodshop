export function recordMetric(
  metricName: string,
  attributes: Record<string, string | number | boolean>
) {
  console.info(
    JSON.stringify({
      type: 'halaitrade_metric',
      metric: metricName,
      ts: new Date().toISOString(),
      ...attributes,
    })
  );
}
