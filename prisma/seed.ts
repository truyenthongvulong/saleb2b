// Seeds the database with sample data derived from the source CRM sales-report
// spreadsheet (master lists, customers, sales transactions, monthly KPI targets).
// Re-run any time with `npm run db:seed` — it wipes and reloads all tables.
import { PrismaClient } from "@prisma/client";
import customerRows from "./seed-data/customer.json";
import saleRows from "./seed-data/sale.json";
import kpiRows from "./seed-data/kpi.json";

const prisma = new PrismaClient();

// Deterministic PRNG (mulberry32) so re-seeding produces the same demo data.
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);

// Fixed "today" this whole app is built around (see AGENTS/system context: 2026-08-31),
// so demo tasks land as a realistic mix of overdue / due-soon / upcoming / done.
const TODAY = new Date(2026, 7, 31);

const TASK_TEMPLATES = [
  "Gọi điện tư vấn lại {name}",
  "Gửi báo giá cho {name}",
  "Hẹn gặp demo sản phẩm với {name}",
  "Follow up sau buổi tư vấn với {name}",
  "Chốt hợp đồng với {name}",
  "Xử lý phản hồi/khiếu nại của {name}",
  "Gửi tài liệu giới thiệu sản phẩm cho {name}",
  "Chăm sóc định kỳ khách hàng {name}",
];

const CARE_STATUSES: { name: string; sortOrder: number; color: string }[] = [
  { name: "Không quan tâm", sortOrder: 0, color: "#94a3b8" },
  { name: "Quan tâm", sortOrder: 1, color: "#60a5fa" },
  { name: "Đang chăm sóc", sortOrder: 2, color: "#fbbf24" },
  { name: "Tiềm năng", sortOrder: 3, color: "#fb923c" },
  { name: "Thành công", sortOrder: 4, color: "#34d399" },
];

// Months the synthetic sales/KPI history is replicated across, matching the
// "today" reference date used throughout the app (Aug 31, 2026).
const HISTORY_MONTHS = [
  "2026-01-01",
  "2026-02-01",
  "2026-03-01",
  "2026-04-01",
  "2026-05-01",
  "2026-06-01",
  "2026-07-01",
  "2026-08-01",
];

function empCode(name: string) {
  const digits = name.match(/\d+/)?.[0] ?? "000";
  return `NV${digits}`;
}
function productCode(name: string) {
  const digits = name.match(/\d+/)?.[0] ?? "000";
  return `SP${digits}`;
}
function shiftToMonth(dateStr: string, monthStr: string) {
  const d = new Date(dateStr);
  const m = new Date(monthStr);
  const lastDay = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const day = Math.min(d.getDate(), lastDay);
  return new Date(m.getFullYear(), m.getMonth(), day);
}

type CustomerRow = [
  number | null,
  string,
  string,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  number | null,
  number | null,
  number | null,
  number | null,
];
type SaleRow = [
  string,
  string,
  string | null,
  string,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  number | null,
];
type KpiRow = [string, string, string, number, number, number, null];

async function main() {
  console.log("Clearing existing data...");
  await prisma.task.deleteMany();
  await prisma.kpiTarget.deleteMany();
  await prisma.order.deleteMany();
  await prisma.careLog.deleteMany();
  await prisma.customerDocument.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.province.deleteMany();
  await prisma.productGroup.deleteMany();
  await prisma.source.deleteMany();
  await prisma.careStatus.deleteMany();

  const sales = saleRows as unknown as SaleRow[];
  const customers = customerRows as unknown as CustomerRow[];
  const kpis = kpiRows as unknown as KpiRow[];

  const employeeNames = new Set<string>();
  const productNames = new Set<string>();
  const provinceNames = new Set<string>();
  const sourceNames = new Set<string>();
  for (const r of sales) {
    if (r[14]) employeeNames.add(r[14]);
    if (r[7]) productNames.add(r[7]);
    if (r[5]) provinceNames.add(r[5]);
    if (r[8]) sourceNames.add(r[8]);
  }
  for (const r of customers) if (r[6]) provinceNames.add(r[6]);
  // Ensure the full Nhân viên 001..010 / Sản phẩm 001..005 rosters from "Set up" exist,
  // even if a particular one has no transactions yet.
  for (let i = 1; i <= 10; i++) employeeNames.add(`Nhân viên ${String(i).padStart(3, "0")}`);
  for (let i = 1; i <= 5; i++) productNames.add(`Sản phẩm ${String(i).padStart(3, "0")}`);

  console.log("Seeding master data...");
  await prisma.employee.createMany({
    data: [...employeeNames].sort().map((name) => ({ code: empCode(name), name })),
  });
  await prisma.productGroup.createMany({
    data: [...productNames].sort().map((name) => ({ code: productCode(name), name })),
  });
  await prisma.province.createMany({
    data: [...provinceNames].sort().map((name) => ({ name })),
  });
  await prisma.source.createMany({
    data: [...sourceNames].sort().map((name) => ({ name })),
  });
  await prisma.careStatus.createMany({ data: CARE_STATUSES });

  const employees = await prisma.employee.findMany();
  const products = await prisma.productGroup.findMany();
  const provinces = await prisma.province.findMany();
  const sources = await prisma.source.findMany();
  const statuses = await prisma.careStatus.findMany();
  const empByName = new Map(employees.map((e) => [e.name, e]));
  const prodByName = new Map(products.map((p) => [p.name, p]));
  const provByName = new Map(provinces.map((p) => [p.name, p]));
  const srcByName = new Map(sources.map((s) => [s.name, s]));
  const statusByName = new Map(statuses.map((s) => [s.name, s]));

  console.log("Seeding customers + care logs...");
  // Latest sales interaction per customer code drives the CRM-facing fields
  // (assigned rep, source, funnel status, new/old) that only live in Data SALE.
  const latestSaleByCustomer = new Map<string, SaleRow>();
  for (const r of sales) {
    const code = r[1];
    const prev = latestSaleByCustomer.get(code);
    if (!prev || new Date(r[0]) >= new Date(prev[0])) latestSaleByCustomer.set(code, r);
  }

  for (const r of customers) {
    const [, code, name, gender, dob, phone, provinceName, district, lastContact, content, feedback, resolution] = r;
    const latest = latestSaleByCustomer.get(code);
    const customer = await prisma.customer.create({
      data: {
        code,
        name,
        gender: gender ?? undefined,
        dob: dob ? new Date(dob) : undefined,
        phone: phone ?? undefined,
        provinceId: (latest ? provByName.get(latest[5] ?? "") : provByName.get(provinceName ?? ""))?.id,
        district: latest?.[6] ?? district ?? undefined,
        sourceId: latest?.[8] ? srcByName.get(latest[8])?.id : undefined,
        employeeId: latest?.[14] ? empByName.get(latest[14])?.id : undefined,
        careStatusId: latest?.[11] ? statusByName.get(latest[11])?.id : undefined,
        isNew: latest ? latest[2] === "Mới" : true,
        latestContactDate: lastContact ? new Date(lastContact) : undefined,
        storeName: latest?.[9] ?? undefined,
        storeAddress: latest?.[10] ?? undefined,
      },
    });
    if (content || feedback || resolution) {
      await prisma.careLog.create({
        data: {
          customerId: customer.id,
          date: lastContact ? new Date(lastContact) : new Date(),
          content: content ?? undefined,
          feedback: feedback ?? undefined,
          resolution: resolution ?? undefined,
        },
      });
    }
  }
  // Sales referencing a customer code absent from the Customer sheet — create a
  // minimal record so the transaction still links to a real customer.
  for (const r of sales) {
    const code = r[1];
    const exists = await prisma.customer.findUnique({ where: { code } });
    if (exists) continue;
    await prisma.customer.create({
      data: {
        code,
        name: r[3],
        phone: r[4] ?? undefined,
        provinceId: r[5] ? provByName.get(r[5])?.id : undefined,
        district: r[6] ?? undefined,
        sourceId: r[8] ? srcByName.get(r[8])?.id : undefined,
        employeeId: r[14] ? empByName.get(r[14])?.id : undefined,
        careStatusId: r[11] ? statusByName.get(r[11])?.id : undefined,
        isNew: r[2] === "Mới",
        storeName: r[9] ?? undefined,
        storeAddress: r[10] ?? undefined,
      },
    });
  }
  const customerByCode = new Map((await prisma.customer.findMany()).map((c) => [c.code, c]));

  console.log("Seeding sales transactions across the Jan-Aug 2026 history window...");
  const orderData: {
    date: Date;
    customerId?: string;
    employeeId?: string;
    productGroupId?: string;
    provinceId?: string;
    sourceId?: string;
    careStatusId?: string;
    storeName?: string;
    storeAddress?: string;
    isClosed: boolean;
    value: number | null;
  }[] = [];
  for (const month of HISTORY_MONTHS) {
    for (const r of sales) {
      const [date, code, , , , province, , product, source, storeName, storeAddress, careStatus, , , employee, value] = r;
      const scale = 0.7 + rand() * 0.6;
      const scaledValue = value != null ? Math.round((value * scale) / 1000) * 1000 : null;
      orderData.push({
        date: shiftToMonth(date, month),
        customerId: customerByCode.get(code)?.id,
        employeeId: employee ? empByName.get(employee)?.id : undefined,
        productGroupId: product ? prodByName.get(product)?.id : undefined,
        provinceId: province ? provByName.get(province)?.id : undefined,
        sourceId: source ? srcByName.get(source)?.id : undefined,
        careStatusId: careStatus ? statusByName.get(careStatus)?.id : undefined,
        storeName: storeName ?? undefined,
        storeAddress: storeAddress ?? undefined,
        isClosed: careStatus === "Thành công" && scaledValue != null,
        value: scaledValue,
      });
    }
  }
  // createMany in chunks (SQLite has a bound-variable limit)
  for (let i = 0; i < orderData.length; i += 100) {
    await prisma.order.createMany({ data: orderData.slice(i, i + 100) });
  }

  console.log("Seeding monthly KPI targets...");
  const kpiData: { employeeId: string; month: Date; productGroupId: string; targetRevenue: number }[] = [];
  for (const month of HISTORY_MONTHS) {
    for (const r of kpis) {
      const [employee, , product, target] = r;
      const emp = empByName.get(employee);
      const prod = product ? prodByName.get(product) : undefined;
      if (!emp || !prod) continue;
      const scale = 0.85 + rand() * 0.3;
      kpiData.push({
        employeeId: emp.id,
        month: new Date(month),
        productGroupId: prod.id,
        targetRevenue: Math.round((target * scale) / 1000) * 1000,
      });
    }
  }
  // Some (employee, month, product) combos repeat in the source sheet — keep the last one.
  const dedup = new Map<string, (typeof kpiData)[number]>();
  for (const k of kpiData) dedup.set(`${k.employeeId}|${k.month.toISOString()}|${k.productGroupId}`, k);
  await prisma.kpiTarget.createMany({ data: [...dedup.values()] });

  console.log("Seeding employee tasks on the sale pipeline...");
  const pipelineCustomers = [...customerByCode.values()].filter((c) => c.employeeId);
  const taskData: {
    title: string;
    employeeId: string;
    customerId: string;
    status: string;
    priority: string;
    dueDate: Date;
    completedAt: Date | null;
  }[] = [];
  for (const c of pipelineCustomers) {
    const taskCount = rand() < 0.55 ? (rand() < 0.5 ? 1 : 2) : 0;
    for (let i = 0; i < taskCount; i++) {
      const template = TASK_TEMPLATES[Math.floor(rand() * TASK_TEMPLATES.length)];
      const statusRoll = rand();
      const status = statusRoll < 0.4 ? "Cần làm" : statusRoll < 0.7 ? "Đang làm" : "Hoàn thành";
      const dueOffsetDays = Math.floor(rand() * 26) - 10; // -10..+15 days around "today"
      const dueDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + dueOffsetDays);
      const completedAt =
        status === "Hoàn thành"
          ? new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - Math.floor(rand() * 10))
          : null;
      taskData.push({
        title: template.replace("{name}", c.name),
        employeeId: c.employeeId!,
        customerId: c.id,
        status,
        priority: rand() < 0.2 ? "Cao" : rand() < 0.6 ? "Bình thường" : "Thấp",
        dueDate,
        completedAt,
      });
    }
  }
  for (let i = 0; i < taskData.length; i += 100) {
    await prisma.task.createMany({ data: taskData.slice(i, i + 100) });
  }

  console.log(
    `Done. ${employees.length} employees, ${customerByCode.size} customers, ${orderData.length} orders, ${dedup.size} KPI targets, ${taskData.length} tasks.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
