import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import ProgressBar from "@/components/ProgressBar";
import TaskStatusSelect from "@/components/TaskStatusSelect";
import { getTasks, getTaskProgressByEmployee, getMasterData } from "@/lib/queries";
import { prisma } from "@/lib/prisma";
import { createTask, deleteTask } from "@/lib/actions";
import { formatDate } from "@/lib/format";
import clsx from "clsx";

export const dynamic = "force-dynamic";

const STATUSES = ["Cần làm", "Đang làm", "Hoàn thành"] as const;

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ employeeId?: string }>;
}) {
  const sp = await searchParams;
  const [tasks, progress, master, customers] = await Promise.all([
    getTasks({ employeeId: sp.employeeId }),
    getTaskProgressByEmployee(),
    getMasterData(),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, code: true, name: true } }),
  ]);

  const now = new Date();
  const byStatus = (status: string) => tasks.filter((t) => t.status === status);

  return (
    <div>
      <PageHeader
        title="✅ Công việc nhân viên"
        subtitle="Theo dõi tiến trình xử lý từng khách hàng trên Sale Pipeline theo từng nhân viên"
        actions={
          <form className="flex items-center gap-2">
            <select name="employeeId" defaultValue={sp.employeeId ?? ""} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
              <option value="">Tất cả nhân viên</option>
              {master.employees.map((e) => (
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
      <div className="p-6 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">Tiến trình công việc theo nhân viên</h2>
          {progress.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">Chưa có công việc nào</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {progress.map((p) => (
                <Link
                  key={p.id}
                  href={`/tasks?employeeId=${p.id}`}
                  className="rounded-lg border border-slate-100 p-3 hover:border-indigo-200 hover:bg-indigo-50/40 transition-colors"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{p.name}</span>
                    <span className="text-xs text-slate-400">
                      {p.done}/{p.total} hoàn thành
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar rate={p.rate} />
                  </div>
                  {p.overdue > 0 && <div className="mt-1 text-xs text-rose-600">{p.overdue} việc quá hạn</div>}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
            {STATUSES.map((status) => (
              <div key={status} className="rounded-xl border border-slate-200 bg-white flex flex-col">
                <div className="px-3 py-2.5 border-b border-slate-100 text-sm font-semibold text-slate-800 flex items-center justify-between">
                  {status}
                  <span className="text-xs text-slate-400 font-normal">({byStatus(status).length})</span>
                </div>
                <div className="p-2 space-y-2 max-h-[65vh] overflow-y-auto">
                  {byStatus(status).map((t) => {
                    const overdue = t.status !== "Hoàn thành" && t.dueDate && t.dueDate < now;
                    return (
                      <div key={t.id} className="rounded-lg border border-slate-200 p-2.5 space-y-1.5">
                        <div className="text-sm text-slate-800">{t.title}</div>
                        {t.customer && (
                          <Link href={`/customers/${t.customer.id}`} className="text-xs text-indigo-600 hover:underline block">
                            {t.customer.code} · {t.customer.name}
                          </Link>
                        )}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500">{t.employee?.name ?? "-"}</span>
                          <span
                            className={clsx(
                              "px-1.5 py-0.5 rounded-full font-medium",
                              t.priority === "Cao" ? "bg-rose-50 text-rose-600" : t.priority === "Thấp" ? "bg-slate-100 text-slate-500" : "bg-amber-50 text-amber-600",
                            )}
                          >
                            {t.priority}
                          </span>
                        </div>
                        <div className={clsx("text-xs", overdue ? "text-rose-600 font-medium" : "text-slate-400")}>
                          Hạn: {formatDate(t.dueDate)} {overdue && "· Quá hạn"}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <TaskStatusSelect taskId={t.id} status={t.status} />
                          <form action={deleteTask.bind(null, t.id)}>
                            <button type="submit" className="text-xs text-slate-400 hover:text-rose-600">
                              Xoá
                            </button>
                          </form>
                        </div>
                      </div>
                    );
                  })}
                  {byStatus(status).length === 0 && <p className="text-center text-xs text-slate-400 py-6">Trống</p>}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 h-fit">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">Giao việc mới</h2>
            <form action={createTask} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Tên công việc</label>
                <input name="title" required placeholder="VD: Gọi điện tư vấn lại" className="input" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Nhân viên phụ trách</label>
                <select name="employeeId" required className="input">
                  {master.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Khách hàng liên quan</label>
                <select name="customerId" className="input">
                  <option value="">-</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hạn xử lý</label>
                <input type="date" name="dueDate" className="input" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Mức độ ưu tiên</label>
                <select name="priority" defaultValue="Bình thường" className="input">
                  <option value="Thấp">Thấp</option>
                  <option value="Bình thường">Bình thường</option>
                  <option value="Cao">Cao</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Ghi chú</label>
                <textarea name="description" rows={2} className="input" />
              </div>
              <button type="submit" className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                Giao việc
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
