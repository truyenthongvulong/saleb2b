import { prisma } from "./prisma";
import { monthRange } from "./format";

export async function getMasterData() {
  const [employees, provinces, productGroups, sources, careStatuses] = await Promise.all([
    prisma.employee.findMany({ orderBy: { name: "asc" } }),
    prisma.province.findMany({ orderBy: { name: "asc" } }),
    prisma.productGroup.findMany({ orderBy: { name: "asc" } }),
    prisma.source.findMany({ orderBy: { name: "asc" } }),
    prisma.careStatus.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return { employees, provinces, productGroups, sources, careStatuses };
}

export async function getAvailableMonths() {
  const [orders, kpis] = await Promise.all([
    prisma.order.findMany({ select: { date: true }, distinct: ["date"] }),
    prisma.kpiTarget.findMany({ select: { month: true }, distinct: ["month"] }),
  ]);
  const set = new Set<string>();
  for (const o of orders) set.add(`${o.date.getFullYear()}-${String(o.date.getMonth() + 1).padStart(2, "0")}`);
  for (const k of kpis) set.add(`${k.month.getFullYear()}-${String(k.month.getMonth() + 1).padStart(2, "0")}`);
  return [...set].sort();
}

export async function getDashboardData(monthStr: string) {
  const { start, end } = monthRange(monthStr);

  const [totalCustomers, oldCustomers, monthOrders, allOrders, statuses, firstOrderPerCustomer] = await Promise.all([
    prisma.customer.count(),
    prisma.customer.count({ where: { isNew: false } }),
    prisma.order.findMany({
      where: { date: { gte: start, lt: end } },
      include: { employee: true, productGroup: true, province: true, source: true, careStatus: true },
    }),
    prisma.order.findMany({
      where: { date: { gte: new Date(start.getFullYear(), 0, 1), lt: new Date(start.getFullYear() + 1, 0, 1) } },
      select: { date: true, value: true, isClosed: true },
    }),
    prisma.careStatus.findMany({ orderBy: { sortOrder: "asc" }, include: { customers: { select: { id: true } } } }),
    prisma.order.groupBy({ by: ["customerId"], where: { customerId: { not: null } }, _min: { date: true } }),
  ]);
  // "Khách hàng mới trong tháng": customers whose earliest recorded interaction falls in this month.
  const newCustomersThisMonth = firstOrderPerCustomer.filter(
    (f) => f._min.date && f._min.date >= start && f._min.date < end,
  ).length;

  const closedMonthOrders = monthOrders.filter((o) => o.isClosed && o.value != null);
  const revenue = closedMonthOrders.reduce((s, o) => s + (o.value ?? 0), 0);
  const orderCount = monthOrders.length;
  const closedCount = closedMonthOrders.length;

  const kpiTargets = await prisma.kpiTarget.aggregate({
    where: { month: start },
    _sum: { targetRevenue: true },
  });

  // revenue by month for the year (actual vs KPI)
  const monthsInYear = Array.from({ length: 12 }, (_, i) => i);
  const revenueByMonthMap = new Map<number, number>();
  for (const o of allOrders) {
    if (!o.isClosed || o.value == null) continue;
    const m = o.date.getMonth();
    revenueByMonthMap.set(m, (revenueByMonthMap.get(m) ?? 0) + o.value);
  }
  const kpiByMonth = await prisma.kpiTarget.groupBy({
    by: ["month"],
    where: { month: { gte: new Date(start.getFullYear(), 0, 1), lt: new Date(start.getFullYear() + 1, 0, 1) } },
    _sum: { targetRevenue: true },
  });
  const kpiByMonthMap = new Map(kpiByMonth.map((k) => [k.month.getMonth(), k._sum.targetRevenue ?? 0]));
  const revenueVsKpiByMonth = monthsInYear.map((m) => ({
    month: `Th${m + 1}`,
    actual: revenueByMonthMap.get(m) ?? 0,
    kpi: kpiByMonthMap.get(m) ?? 0,
  }));

  // top sales this month
  const salesByEmployee = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of closedMonthOrders) {
    if (!o.employee) continue;
    const cur = salesByEmployee.get(o.employee.id) ?? { name: o.employee.name, qty: 0, revenue: 0 };
    cur.qty += 1;
    cur.revenue += o.value ?? 0;
    salesByEmployee.set(o.employee.id, cur);
  }
  const topSales = [...salesByEmployee.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  // revenue by product group this month
  const byProduct = new Map<string, number>();
  for (const o of closedMonthOrders) {
    if (!o.productGroup) continue;
    byProduct.set(o.productGroup.name, (byProduct.get(o.productGroup.name) ?? 0) + (o.value ?? 0));
  }
  const revenueByProduct = [...byProduct.entries()].map(([name, revenue]) => ({ name, revenue }));

  // revenue by source this month
  const bySource = new Map<string, number>();
  for (const o of monthOrders) {
    if (!o.source) continue;
    bySource.set(o.source.name, (bySource.get(o.source.name) ?? 0) + 1);
  }
  const interactionsBySource = [...bySource.entries()].map(([name, count]) => ({ name, count }));

  // revenue by province this month
  const byProvince = new Map<string, number>();
  for (const o of closedMonthOrders) {
    if (!o.province) continue;
    byProvince.set(o.province.name, (byProvince.get(o.province.name) ?? 0) + (o.value ?? 0));
  }
  const revenueByProvince = [...byProvince.entries()]
    .map(([name, revenue]) => ({ name, revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // customers by funnel status (overall)
  const customersByStatus = statuses.map((s) => ({ name: s.name, count: s.customers.length, color: s.color }));

  // birthdays this month
  const monthNum = start.getMonth() + 1;
  const allCustomers = await prisma.customer.findMany({ where: { dob: { not: null } }, select: { id: true, code: true, name: true, dob: true } });
  const birthdays = allCustomers
    .filter((c) => c.dob && c.dob.getMonth() + 1 === monthNum)
    .sort((a, b) => (a.dob!.getDate() - b.dob!.getDate()));

  return {
    totals: {
      totalCustomers,
      newCustomersThisMonth,
      oldCustomers,
      orderCount,
      closedCount,
      revenue,
      kpiTarget: kpiTargets._sum.targetRevenue ?? 0,
    },
    revenueVsKpiByMonth,
    topSales,
    revenueByProduct,
    interactionsBySource,
    revenueByProvince,
    customersByStatus,
    birthdays,
  };
}

export async function getCustomers(filters: { q?: string; statusId?: string; employeeId?: string; provinceId?: string }) {
  return prisma.customer.findMany({
    where: {
      AND: [
        filters.q
          ? { OR: [{ name: { contains: filters.q } }, { code: { contains: filters.q } }, { phone: { contains: filters.q } }] }
          : {},
        filters.statusId ? { careStatusId: filters.statusId } : {},
        filters.employeeId ? { employeeId: filters.employeeId } : {},
        filters.provinceId ? { provinceId: filters.provinceId } : {},
      ],
    },
    include: { province: true, employee: true, careStatus: true, source: true },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getCustomerDetail(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      province: true,
      employee: true,
      careStatus: true,
      source: true,
      careLogs: { orderBy: { date: "desc" } },
      orders: { orderBy: { date: "desc" }, include: { productGroup: true, employee: true, careStatus: true } },
      tasks: { orderBy: [{ status: "asc" }, { dueDate: "asc" }], include: { employee: true } },
    },
  });
  return customer;
}

export async function getOrders(filters: { month?: string; employeeId?: string; productGroupId?: string; statusId?: string }) {
  const where: Record<string, unknown> = {};
  if (filters.month) {
    const { start, end } = monthRange(filters.month);
    where.date = { gte: start, lt: end };
  }
  if (filters.employeeId) where.employeeId = filters.employeeId;
  if (filters.productGroupId) where.productGroupId = filters.productGroupId;
  if (filters.statusId) where.careStatusId = filters.statusId;

  return prisma.order.findMany({
    where,
    include: { customer: true, employee: true, productGroup: true, careStatus: true, province: true },
    orderBy: { date: "desc" },
    take: 300,
  });
}

export async function getPipelineBoard(employeeId?: string) {
  const [statuses, employees, customers] = await Promise.all([
    prisma.careStatus.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.employee.findMany({ orderBy: { name: "asc" } }),
    prisma.customer.findMany({
      where: employeeId ? { employeeId } : {},
      include: {
        employee: true,
        orders: { where: { isClosed: true }, select: { value: true } },
        tasks: { where: { status: { not: "Hoàn thành" } }, select: { id: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const columns = statuses.map((status) => {
    const items = customers
      .filter((c) => c.careStatusId === status.id)
      .map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        phone: c.phone,
        employeeName: c.employee?.name ?? null,
        openTaskCount: c.tasks.length,
        latestContactDate: c.latestContactDate,
        revenue: c.orders.reduce((s, o) => s + (o.value ?? 0), 0),
      }));
    return {
      status,
      items,
      totalRevenue: items.reduce((s, i) => s + i.revenue, 0),
    };
  });
  // Customers without any care status yet still need a home column so nothing on the
  // board silently disappears.
  const uncategorized = customers.filter((c) => !c.careStatusId);

  return { columns, uncategorized, employees, statuses };
}

export async function getTasks(filters: { employeeId?: string; status?: string }) {
  return prisma.task.findMany({
    where: {
      employeeId: filters.employeeId || undefined,
      status: filters.status || undefined,
    },
    include: { employee: true, customer: true },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });
}

export async function getTaskProgressByEmployee() {
  const [employees, tasks] = await Promise.all([
    prisma.employee.findMany({ orderBy: { name: "asc" } }),
    prisma.task.findMany({ select: { employeeId: true, status: true, dueDate: true } }),
  ]);
  const now = new Date();
  return employees
    .map((e) => {
      const own = tasks.filter((t) => t.employeeId === e.id);
      const done = own.filter((t) => t.status === "Hoàn thành").length;
      const overdue = own.filter((t) => t.status !== "Hoàn thành" && t.dueDate && t.dueDate < now).length;
      return { id: e.id, name: e.name, total: own.length, done, overdue, rate: own.length > 0 ? done / own.length : 0 };
    })
    .filter((e) => e.total > 0);
}

export async function getKpiTable(monthStr: string) {
  const { start, end } = monthRange(monthStr);
  const [targets, employees, productGroups] = await Promise.all([
    prisma.kpiTarget.findMany({
      where: { month: start },
      include: { employee: true, productGroup: true },
      orderBy: [{ employee: { name: "asc" } }, { productGroup: { name: "asc" } }],
    }),
    prisma.employee.findMany({ orderBy: { name: "asc" } }),
    prisma.productGroup.findMany({ orderBy: { name: "asc" } }),
  ]);

  const actuals = await prisma.order.groupBy({
    by: ["employeeId", "productGroupId"],
    where: { date: { gte: start, lt: end }, isClosed: true },
    _sum: { value: true },
  });
  const actualMap = new Map(actuals.map((a) => [`${a.employeeId}|${a.productGroupId}`, a._sum.value ?? 0]));

  const rows = targets.map((t) => {
    const actual = actualMap.get(`${t.employeeId}|${t.productGroupId}`) ?? 0;
    return {
      id: t.id,
      employeeId: t.employeeId,
      employeeName: t.employee.name,
      productGroupId: t.productGroupId,
      productGroupName: t.productGroup?.name ?? "Tất cả nhóm hàng",
      target: t.targetRevenue,
      actual,
      rate: t.targetRevenue > 0 ? actual / t.targetRevenue : 0,
    };
  });

  const byEmployee = new Map<string, { name: string; target: number; actual: number }>();
  for (const r of rows) {
    const cur = byEmployee.get(r.employeeId) ?? { name: r.employeeName, target: 0, actual: 0 };
    cur.target += r.target;
    cur.actual += r.actual;
    byEmployee.set(r.employeeId, cur);
  }
  const employeeSummary = [...byEmployee.values()]
    .map((e) => ({ ...e, rate: e.target > 0 ? e.actual / e.target : 0 }))
    .sort((a, b) => b.actual - a.actual);

  return { rows, employeeSummary, employees, productGroups };
}
