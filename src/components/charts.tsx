"use client";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
export function RevenueChart({
  data,
  bookings = false,
}: {
  data: {
    month: string;
    revenue: number;
    expenses: number;
    bookings: number;
  }[];
  bookings?: boolean;
}) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        {bookings ? (
          <BarChart data={data}>
            <CartesianGrid
              strokeDasharray="4 4"
              vertical={false}
              stroke="#edf0f3"
            />
            <XAxis
              dataKey="month"
              axisLine={false}
              tickLine={false}
              fontSize={13}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              fontSize={12}
            />
            <Tooltip />
            <Bar dataKey="bookings" fill="#6366f1" radius={[5, 5, 0, 0]} />
          </BarChart>
        ) : (
          <AreaChart
            data={data}
            margin={{ top: 15, right: 10, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6b73ee" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#6b73ee" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="4 4"
              vertical={false}
              stroke="#edf0f3"
            />
            <XAxis
              dataKey="month"
              axisLine={false}
              tickLine={false}
              tickMargin={14}
              stroke="#88909e"
              fontSize={12}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => "₹" + v / 1000 + "k"}
              stroke="#88909e"
              fontSize={12}
            />
            <Tooltip
              formatter={(v) => "₹" + Number(v).toLocaleString("en-IN")}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#6268d9"
              strokeWidth={3}
              fill="url(#revenueFill)"
            />
            <Area
              type="monotone"
              dataKey="expenses"
              stroke="#b8c1d1"
              strokeWidth={2}
              strokeDasharray="5 5"
              fill="transparent"
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
