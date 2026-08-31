import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import StageSelect from "@/components/StageSelect";
import { getPipelineBoard } from "@/lib/queries";
import { formatCurrency, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ employeeId?: string }> }) {
  const sp = await searchParams;
  const { columns, uncategorized, employees } = await getPipelineBoard(sp.employeeId);
  const allStatuses = columns.map((c) => ({ id: c.status.id, name: c.status.name }));
  const totalDeals = columns.reduce((s, c) => s + c.items.length, 0);

  return (
    <div>
      <PageHeader
        title="🧩 Sale Pipeline"
        subtitle={
          sp.employeeId
            ? `Pipeline của ${employees.find((e) => e.id === sp.employeeId)?.name ?? ""} · ${totalDeals} khách hàng`
            : `Toàn bộ đội sale · ${totalDeals} khách hàng`
        }
        actions={
          <form className="flex items-center gap-2">
            <select
              name="employeeId"
              defaultValue={sp.employeeId ?? ""}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">Tất cả nhân viên</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <button type="submit" className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800">
              Lọc
            </button>
          </form>
        }
      />
      <div className="p-6">
        {uncategorized.length > 0 && !sp.employeeId && (
          <p className="mb-3 text-xs text-amber-600">
            {uncategorized.length} khách hàng chưa có trạng thái chăm sóc — vào trang Khách hàng để gán trạng thái.
          </p>
        )}
        <div className="flex gap-4 overflow-x-auto pb-2">
          {columns.map((col) => (
            <div key={col.status.id} className="w-72 shrink-0">
              <div className="rounded-t-xl border border-slate-200 bg-white px-3 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: col.status.color ?? "#94a3b8" }} />
                  <span className="text-sm font-semibold text-slate-800">{col.status.name}</span>
                  <span className="text-xs text-slate-400">({col.items.length})</span>
                </div>
              </div>
              <div className="px-3 py-1.5 text-xs text-slate-500 bg-slate-50 border-x border-slate-200">
                Doanh thu: {formatCurrency(col.totalRevenue)}
              </div>
              <div className="border border-t-0 border-slate-200 rounded-b-xl bg-slate-50 p-2 space-y-2 min-h-[120px] max-h-[70vh] overflow-y-auto">
                {col.items.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5 shadow-sm">
                    <Link href={`/customers/${item.id}`} className="block text-sm font-medium text-slate-800 hover:text-indigo-600">
                      {item.code} · {item.name}
                    </Link>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{item.employeeName ?? "Chưa gán NV"}</span>
                      {item.revenue > 0 && <span className="font-medium text-slate-700">{formatCurrency(item.revenue)}</span>}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Liên hệ: {formatDate(item.latestContactDate)}</span>
                      {item.openTaskCount > 0 && (
                        <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-indigo-600 font-medium">
                          {item.openTaskCount} việc
                        </span>
                      )}
                    </div>
                    <StageSelect customerId={item.id} currentStatusId={col.status.id} statuses={allStatuses} />
                  </div>
                ))}
                {col.items.length === 0 && <p className="text-center text-xs text-slate-400 py-6">Không có khách hàng</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
