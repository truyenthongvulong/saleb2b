import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import MonthPicker from "@/components/MonthPicker";
import RevenueVsKpiChart from "@/components/charts/RevenueVsKpiChart";
import StatusFunnelChart from "@/components/charts/StatusFunnelChart";
import SimpleBarChart from "@/components/charts/SimpleBarChart";
import { getAvailableMonths, getDashboardData } from "@/lib/queries";
import { formatCurrency, formatDate, formatNumber, formatPercent, monthValue } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const sp = await searchParams;
  const months = await getAvailableMonths();
  const currentMonth = monthValue(new Date());
  const month = sp.month && months.includes(sp.month) ? sp.month : months.includes(currentMonth) ? currentMonth : months.at(-1)!;
  const data = await getDashboardData(month);

  const t = data.totals;
  const kpiRate = t.kpiTarget > 0 ? t.revenue / t.kpiTarget : null;

  return (
    <div>
      <PageHeader
        title="📊 Tổng quan bán hàng"
        subtitle="Công ty cổ phần ABC"
        actions={<MonthPicker months={months} current={month} />}
      />
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard label="Tổng khách hàng" value={formatNumber(t.totalCustomers)} accent="indigo" />
          <StatCard label="KH mới trong tháng" value={formatNumber(t.newCustomersThisMonth)} accent="emerald" />
          <StatCard label="Khách hàng cũ" value={formatNumber(t.oldCustomers)} />
          <StatCard label="Số đơn tương tác" value={formatNumber(t.orderCount)} hint={`${formatNumber(t.closedCount)} đã chốt`} />
          <StatCard label="Doanh thu tháng" value={formatCurrency(t.revenue)} accent="indigo" />
          <StatCard
            label="Tỷ lệ đạt KPI"
            value={kpiRate == null ? "-" : formatPercent(kpiRate)}
            hint={t.kpiTarget ? `Mục tiêu ${formatCurrency(t.kpiTarget)}` : "Chưa thiết lập KPI"}
            accent={kpiRate == null ? "slate" : kpiRate >= 1 ? "emerald" : kpiRate >= 0.7 ? "amber" : "rose"}
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-2">Doanh thu thực tế so với KPI theo tháng</h2>
            <RevenueVsKpiChart data={data.revenueVsKpiByMonth} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-2">Số khách hàng theo trạng thái chăm sóc</h2>
            <StatusFunnelChart data={data.customersByStatus} />
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">🏆 Top nhân viên bán hàng trong tháng</h2>
            {data.topSales.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">Chưa có dữ liệu bán hàng</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                    <th className="py-1.5 font-medium">Top</th>
                    <th className="py-1.5 font-medium">Nhân viên</th>
                    <th className="py-1.5 font-medium text-right">SL</th>
                    <th className="py-1.5 font-medium text-right">Doanh thu</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topSales.map((s, i) => (
                    <tr key={s.name} className="border-b border-slate-50 last:border-0">
                      <td className="py-1.5">{["🥇", "🥈", "🥉"][i] ?? i + 1}</td>
                      <td className="py-1.5 text-slate-700">{s.name}</td>
                      <td className="py-1.5 text-right text-slate-600">{s.qty}</td>
                      <td className="py-1.5 text-right font-medium text-slate-900">{formatCurrency(s.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-2">Doanh thu theo nhóm sản phẩm</h2>
            <SimpleBarChart data={data.revenueByProduct} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-2">Lượt tương tác theo nguồn</h2>
            <SimpleBarChart data={data.interactionsBySource} dataKey="count" valueType="count" horizontal />
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-2">Doanh thu theo Tỉnh/Thành phố</h2>
            <SimpleBarChart data={data.revenueByProvince} horizontal />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">🎂 Sinh nhật khách hàng tháng này</h2>
            {data.birthdays.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">Không có khách hàng nào</p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-auto pr-1">
                {data.birthdays.map((c) => (
                  <li key={c.id}>
                    <Link href={`/customers/${c.id}`} className="flex items-center justify-between text-sm hover:bg-slate-50 rounded px-1.5 py-1 -mx-1.5">
                      <span className="text-slate-700">
                        {c.code} · {c.name}
                      </span>
                      <span className="text-slate-400 text-xs">{formatDate(c.dob)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
