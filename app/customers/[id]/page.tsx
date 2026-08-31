import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import CustomerForm from "@/components/CustomerForm";
import { getCustomerDetail, getMasterData } from "@/lib/queries";
import { addCareLog, deleteCustomer, deleteOrder } from "@/lib/actions";
import { formatCurrency, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [customer, master] = await Promise.all([getCustomerDetail(id), getMasterData()]);
  if (!customer) notFound();

  const totalOrders = customer.orders.length;
  const closedOrders = customer.orders.filter((o) => o.isClosed);
  const totalValue = closedOrders.reduce((s, o) => s + (o.value ?? 0), 0);

  return (
    <div>
      <PageHeader
        title={`${customer.code} · ${customer.name}`}
        subtitle={customer.careStatus?.name ?? "Chưa có trạng thái"}
        actions={
          <form action={deleteCustomer.bind(null, customer.id)}>
            <button type="submit" className="rounded-lg border border-rose-200 px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50">
              Xoá khách hàng
            </button>
          </form>
        }
      />
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Tổng số đơn hàng</div>
            <div className="text-xl font-semibold mt-1">{totalOrders}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Đơn hàng đã chốt</div>
            <div className="text-xl font-semibold mt-1">{closedOrders.length}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Giá trị đơn hàng</div>
            <div className="text-xl font-semibold mt-1 text-indigo-600">{formatCurrency(totalValue)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">Thông tin khách hàng</h2>
            <CustomerForm customer={customer} master={master} />
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">Thêm lịch sử chăm sóc</h2>
              <form action={addCareLog} className="space-y-3">
                <input type="hidden" name="customerId" value={customer.id} />
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Ngày liên hệ</label>
                  <input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Ngày / Nội dung trao đổi</label>
                  <textarea name="content" rows={2} className="input" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Phản hồi / Góp ý / Vấn đề</label>
                  <textarea name="feedback" rows={2} className="input" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Phương án xử lý</label>
                  <textarea name="resolution" rows={2} className="input" />
                </div>
                <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                  Lưu lịch sử chăm sóc
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">Lịch sử chăm sóc khách hàng</h2>
              {customer.careLogs.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">Chưa có lịch sử chăm sóc</p>
              ) : (
                <ul className="space-y-3 max-h-96 overflow-auto pr-1">
                  {customer.careLogs.map((log) => (
                    <li key={log.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                      <div className="text-xs text-slate-400">{formatDate(log.date)}</div>
                      {log.content && <div className="text-slate-700 whitespace-pre-line">{log.content}</div>}
                      {log.feedback && <div className="text-slate-500 whitespace-pre-line">Phản hồi: {log.feedback}</div>}
                      {log.resolution && <div className="text-slate-500 whitespace-pre-line">Xử lý: {log.resolution}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <h2 className="text-sm font-semibold text-slate-800 px-5 pt-4 pb-2">Lịch sử đơn hàng / doanh số</h2>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">Ngày</th>
                <th className="text-left font-medium px-4 py-2.5">Nhóm hàng</th>
                <th className="text-left font-medium px-4 py-2.5">Nhân viên</th>
                <th className="text-left font-medium px-4 py-2.5">Trạng thái</th>
                <th className="text-right font-medium px-4 py-2.5">Giá trị</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {customer.orders.map((o) => (
                <tr key={o.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 text-slate-600">{formatDate(o.date)}</td>
                  <td className="px-4 py-2.5 text-slate-700">{o.productGroup?.name ?? "-"}</td>
                  <td className="px-4 py-2.5 text-slate-500">{o.employee?.name ?? "-"}</td>
                  <td className="px-4 py-2.5 text-slate-500">{o.careStatus?.name ?? "-"}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{o.isClosed ? formatCurrency(o.value) : "-"}</td>
                  <td className="px-4 py-2.5 text-right">
                    <form action={deleteOrder.bind(null, o.id)}>
                      <button type="submit" className="text-xs text-slate-400 hover:text-rose-600">
                        Xoá
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {customer.orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Chưa có đơn hàng nào
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
