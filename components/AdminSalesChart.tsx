type SalesPoint = {
  label: string;
  revenue: number;
};

export default function AdminSalesChart({
  points,
}: {
  points: SalesPoint[];
}) {
  const width = 900;
  const height = 280;
  const padding = { top: 20, right: 24, bottom: 42, left: 72 };

  const values = points.map((point) => point.revenue);
  const maxValue = Math.max(...values, 1);
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const coordinates = points.map((point, index) => {
    const x =
      padding.left +
      (points.length <= 1
        ? chartWidth / 2
        : (index / (points.length - 1)) * chartWidth);

    const y =
      padding.top +
      chartHeight -
      (point.revenue / maxValue) * chartHeight;

    return { x, y };
  });

  const line = coordinates
    .map((point) => `${point.x},${point.y}`)
    .join(" ");

  const firstHalf = values.slice(0, 15).reduce((a, b) => a + b, 0);
  const secondHalf = values.slice(15).reduce((a, b) => a + b, 0);

  const trend =
    secondHalf > firstHalf
      ? "Revenue is trending upward"
      : secondHalf < firstHalf
        ? "Revenue is trending downward"
        : "Revenue is relatively unchanged";

  const total = values.reduce((a, b) => a + b, 0);

  return (
    <section className="mt-10 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            Sales Revenue Trend
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Confirmed store and Data Bundle payments over the last 30 days
          </p>
        </div>

        <div className="text-right">
          <p className="text-sm text-gray-500">30-day revenue</p>
          <p className="text-xl font-bold text-gray-900">
            GHS {total.toLocaleString("en-GH", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>

      <p className="mb-3 text-sm font-medium text-gray-700">
        {trend}
      </p>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Line chart showing daily confirmed sales revenue over the last 30 days"
          className="h-auto min-w-[620px] w-full"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
            const y = padding.top + chartHeight * (1 - fraction);

            return (
              <g key={fraction}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  stroke="currentColor"
                  opacity="0.12"
                  strokeDasharray="4 4"
                />
                <text
                  x={padding.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  opacity="0.7"
                >
                  {Math.round(maxValue * fraction).toLocaleString("en-GH")}
                </text>
              </g>
            );
          })}

          {points.map((point, index) =>
            index % 5 === 0 || index === points.length - 1 ? (
              <text
                key={point.label}
                x={coordinates[index].x}
                y={height - 12}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                opacity="0.7"
              >
                {point.label}
              </text>
            ) : null
          )}

          {coordinates.length > 1 && (
            <polyline
              points={line}
              fill="none"
              stroke="#ea580c"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coordinates.map((point, index) => (
            <circle
              key={points[index].label}
              cx={point.x}
              cy={point.y}
              r="3.5"
              fill="#ea580c"
            >
              <title>
                {points[index].label}: GHS {points[index].revenue.toFixed(2)}
              </title>
            </circle>
          ))}
        </svg>
      </div>

      <p className="mt-3 text-xs text-gray-500">
        Only payments confirmed by Paystack are included. Zero-sales days are
        displayed so you can see the actual daily pattern.
      </p>
    </section>
  );
}