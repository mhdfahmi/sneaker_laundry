"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Search,
  X,
  Plus,
  Send,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Mail,
  QrCode,
  Copy,
  Check,
} from "lucide-react";
import {
  adminApi,
  API_URL,
  AdminOrder,
  formatDate,
  formatRupiah,
  getErrorMessage,
  getToken,
  OrderStatus,
  PAYMENT_OPTIONS,
  paymentInfo,
  PaymentStatus,
  ServiceData,
  STATUS_OPTIONS,
  statusInfo,
} from "../lib";

interface Meta {
  current_page: number;
  last_page: number;
  total: number;
}

interface InvoiceModalState {
  order: AdminOrder;
  notifications: {
    email?: { target?: string | null; sent?: boolean; driver?: string | null; message?: string };
    whatsapp?: {
      target?: string | null;
      sent?: boolean;
      driver?: string | null;
      customer_wa_url?: string | null;
      qris_attached?: boolean;
      message?: string;
    };
  };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [meta, setMeta] = useState<Meta>({ current_page: 1, last_page: 1, total: 0 });
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [paymentCounts, setPaymentCounts] = useState<Record<string, number>>({});

  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>("");
  const [paymentFilter, setPaymentFilter] = useState<"" | PaymentStatus>("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [updatingPaymentId, setUpdatingPaymentId] = useState<number | null>(null);
  const [sendingInvoiceId, setSendingInvoiceId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [detail, setDetail] = useState<AdminOrder | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<InvoiceModalState | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Create order modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [services, setServices] = useState<ServiceData[]>([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createForm, setCreateForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    service_id: "1",
    shoe_brand: "",
    shoe_model: "",
    shoe_color: "",
    shoe_size: "",
    notes: "",
    payment_status: "unpaid" as PaymentStatus,
  });

  const showNotice = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4500);
  };

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!getToken()) return;
      if (!silent) setLoading(true);
      setError("");
      try {
        const resp = await adminApi.get("/orders", {
          params: {
            page,
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(paymentFilter ? { payment_status: paymentFilter } : {}),
            ...(search ? { search } : {}),
          },
        });
        setOrders(resp.data.data);
        setMeta(resp.data.meta);
        setCounts(resp.data.counts ?? {});
        setPaymentCounts(resp.data.payment_counts ?? {});
      } catch (err) {
        setError(getErrorMessage(err, "Gagal memuat daftar pesanan."));
      } finally {
        setLoading(false);
      }
    },
    [page, statusFilter, paymentFilter, search]
  );

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    axios
      .get(`${API_URL}/api/services`)
      .then((resp) => {
        const list = resp.data?.data ?? [];
        setServices(list);
        if (list.length > 0) {
          setCreateForm((prev) => ({ ...prev, service_id: String(list[0].id) }));
        }
      })
      .catch(() => {
        // Fallback diam jika gagal
      });
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleFilter = (value: "" | OrderStatus) => {
    setPage(1);
    setStatusFilter(value);
  };

  const handlePaymentFilter = (value: "" | PaymentStatus) => {
    setPage(1);
    setPaymentFilter(value);
  };

  const handleStatusChange = async (order: AdminOrder, newStatus: OrderStatus) => {
    if (newStatus === order.status) return;

    if (newStatus === "cancelled") {
      const ok = window.confirm(`Batalkan pesanan ${order.order_code}?`);
      if (!ok) return;
    }

    setUpdatingId(order.id);
    try {
      await adminApi.patch(`/orders/${order.id}/status`, { status: newStatus });
      showNotice(
        "success",
        `Status ${order.order_code} diubah menjadi "${statusInfo(newStatus).label}".`
      );
      await fetchOrders(true);
    } catch (err) {
      showNotice("error", getErrorMessage(err, "Gagal mengubah status."));
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePaymentChange = async (order: AdminOrder, newPaymentStatus: PaymentStatus) => {
    if (newPaymentStatus === (order.payment_status ?? "unpaid")) return;

    setUpdatingPaymentId(order.id);
    try {
      const resp = await adminApi.patch(`/orders/${order.id}/payment`, {
        payment_status: newPaymentStatus,
      });
      const updatedOrder: AdminOrder = resp.data?.data;
      if (detail && detail.id === order.id && updatedOrder) {
        setDetail(updatedOrder);
      }
      showNotice(
        "success",
        newPaymentStatus === "paid"
          ? `Pembayaran ${order.order_code} ditandai SUDAH DIBAYAR.`
          : `Pembayaran ${order.order_code} diubah ke BELUM DIBAYAR.`
      );
      await fetchOrders(true);
    } catch (err) {
      showNotice("error", getErrorMessage(err, "Gagal memperbarui status pembayaran."));
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const handleSendInvoice = async (order: AdminOrder) => {
    setSendingInvoiceId(order.id);
    try {
      const resp = await adminApi.post(`/orders/${order.id}/send-invoice`);
      const updatedOrder: AdminOrder = resp.data?.data ?? order;
      const notifications = resp.data?.notifications ?? {};

      setInvoiceModal({ order: updatedOrder, notifications });
      if (detail && detail.id === order.id) {
        setDetail(updatedOrder);
      }

      if (notifications.whatsapp?.sent) {
        showNotice("success", `Kode & tagihan ${order.order_code} terkirim otomatis ke WA konsumen!`);
      } else {
        showNotice("success", `Kode & tagihan ${order.order_code} siap dikirim ke konsumen.`);
      }
      await fetchOrders(true);
    } catch (err) {
      showNotice("error", getErrorMessage(err, "Gagal memproses pengiriman tagihan."));
    } finally {
      setSendingInvoiceId(null);
    }
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const resp = await adminApi.post("/orders", {
        ...createForm,
        service_id: Number(createForm.service_id),
      });
      const createdOrder: AdminOrder = resp.data?.data;
      const notifications = resp.data?.notifications ?? {};

      setCreateOpen(false);
      setCreateForm((prev) => ({
        customer_name: "",
        customer_phone: "",
        customer_email: "",
        service_id: prev.service_id,
        shoe_brand: "",
        shoe_model: "",
        shoe_color: "",
        shoe_size: "",
        notes: "",
        payment_status: "unpaid",
      }));

      setInvoiceModal({ order: createdOrder, notifications });
      showNotice("success", `Pesanan ${createdOrder.order_code} berhasil dibuat!`);
      await fetchOrders(true);
    } catch (err) {
      setCreateError(getErrorMessage(err, "Gagal membuat pesanan baru."));
    } finally {
      setCreating(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Daftar Pesanan &amp; Tagihan</h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola pesanan, buat kode &amp; kirim tagihan (QRIS / BNI) ke WhatsApp konsumen, serta pantau status pembayaran.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white text-sm font-bold shadow-md shadow-pink-500/20 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Pesanan &amp; Kirim Tagihan</span>
        </button>
      </div>

      {notice && (
        <div
          className={`mb-4 text-sm rounded-xl px-4 py-3 border flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Filter Pembayaran */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="text-xs font-bold text-slate-500 mr-1 uppercase tracking-wider">Pembayaran:</span>
        <button
          onClick={() => handlePaymentFilter("")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
            paymentFilter === ""
              ? "bg-purple-700 text-white border-purple-700"
              : "bg-white text-slate-700 border-slate-300 hover:border-purple-400"
          }`}
        >
          Semua Pembayaran
        </button>
        <button
          onClick={() => handlePaymentFilter("unpaid")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
            paymentFilter === "unpaid"
              ? "bg-amber-600 text-white border-amber-600"
              : "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Belum Dibayar ({paymentCounts.unpaid ?? 0})</span>
        </button>
        <button
          onClick={() => handlePaymentFilter("paid")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
            paymentFilter === "paid"
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Sudah Dibayar ({paymentCounts.paid ?? 0})</span>
        </button>
      </div>

      {/* Filter status */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => handleFilter("")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
            statusFilter === ""
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-300 hover:border-slate-400"
          }`}
        >
          Semua ({totalAll})
        </button>
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s.value}
            onClick={() => handleFilter(s.value)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              statusFilter === s.value
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-300 hover:border-slate-400"
            }`}
          >
            {s.label} ({counts[s.value] ?? 0})
          </button>
        ))}
      </div>

      {/* Pencarian */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-5 max-w-md">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari kode, nama, atau nomor HP"
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 bg-white"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
        >
          Cari
        </button>
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setSearch("");
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Reset
          </button>
        )}
      </form>

      {error && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Tabel */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode</th>
                <th className="px-4 py-3 font-semibold">Pelanggan</th>
                <th className="px-4 py-3 font-semibold">Layanan &amp; Sepatu</th>
                <th className="px-4 py-3 font-semibold">Tagihan</th>
                <th className="px-4 py-3 font-semibold">Pembayaran</th>
                <th className="px-4 py-3 font-semibold">Status Kerja</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Memuat data...
                  </td>
                </tr>
              )}

              {!loading && orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada pesanan yang cocok.
                  </td>
                </tr>
              )}

              {!loading &&
                orders.map((order) => {
                  const info = statusInfo(order.status);
                  const payInfo = paymentInfo(order.payment_status);
                  const isPaid = order.payment_status === "paid";

                  return (
                    <tr key={order.id} className="hover:bg-slate-50/60 align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-purple-900">
                          {order.order_code}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {formatDate(order.created_at)}
                        </div>
                        {order.invoice_sent_at && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-semibold">
                            Tagihan terkirim
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{order.customer_name}</div>
                        <div className="text-xs text-slate-500">{order.customer_phone}</div>
                        {order.customer_email && (
                          <div className="text-[11px] text-slate-400">{order.customer_email}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800 font-medium">{order.service?.name ?? "-"}</div>
                        <div className="text-xs text-slate-500">
                          {[order.shoe_brand, order.shoe_model].filter(Boolean).join(" ") || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-900">
                        {formatRupiah(order.total_price)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.payment_status ?? "unpaid"}
                          disabled={updatingPaymentId === order.id}
                          onChange={(e) =>
                            handlePaymentChange(order, e.target.value as PaymentStatus)
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-60 ${payInfo.badge}`}
                        >
                          {PAYMENT_OPTIONS.map((p) => (
                            <option key={p.value} value={p.value}>
                              {isPaid && p.value === "paid" ? "✓ " : ""}{p.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          disabled={updatingId === order.id}
                          onChange={(e) =>
                            handleStatusChange(order, e.target.value as OrderStatus)
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-60 ${info.badge}`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={sendingInvoiceId === order.id}
                            onClick={() => handleSendInvoice(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
                            title="Kirim Kode Pesanan, Tagihan, QRIS & Rekening BNI ke WhatsApp/Email Konsumen"
                          >
                            <Send className="w-3 h-3" />
                            <span>
                              {sendingInvoiceId === order.id ? "Mengirim..." : "Kirim Tagihan"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDetail(order)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-purple-700 cursor-pointer"
                          >
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm text-slate-600">
          <span>
            {meta.total} pesanan · halaman {meta.current_page} dari {meta.last_page}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
            >
              Sebelumnya
            </button>
            <button
              disabled={page >= meta.last_page}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Detail Pesanan */}
      {detail && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDetail(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="font-mono text-xs font-bold text-purple-700">{detail.order_code}</div>
                <h2 className="text-lg font-bold text-slate-900">Detail Pesanan &amp; Pembayaran</h2>
              </div>
              <button
                onClick={() => setDetail(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusInfo(detail.status).badge}`}>
                {statusInfo(detail.status).label}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${paymentInfo(detail.payment_status).badge}`}>
                {detail.payment_status === "paid" ? "✓ Sudah Dibayar (Lunas)" : "Belum Dibayar"}
              </span>
            </div>

            <dl className="space-y-3 text-sm">
              {[
                ["Pelanggan", detail.customer_name],
                ["No. WhatsApp", detail.customer_phone],
                ["Email", detail.customer_email || "-"],
                ["Layanan", detail.service?.name ?? "-"],
                ["Merek / Model", [detail.shoe_brand, detail.shoe_model].filter(Boolean).join(" ") || "-"],
                ["Warna", detail.shoe_color || "-"],
                ["Ukuran", detail.shoe_size || "-"],
                ["Catatan", detail.notes || "-"],
                ["Total Tagihan", formatRupiah(detail.total_price)],
                ["Waktu Bayar", detail.paid_at ? formatDate(detail.paid_at) : "Belum lunas"],
                ["Tagihan Terkirim", detail.invoice_sent_at ? formatDate(detail.invoice_sent_at) : "Belum dikirim"],
                ["Estimasi Selesai", formatDate(detail.estimated_ready_at)],
                ["Dipesan", formatDate(detail.created_at)],
              ].map(([label, value]) => (
                <div key={label} className="grid grid-cols-3 gap-3">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="col-span-2 text-slate-900 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  handlePaymentChange(detail, detail.payment_status === "paid" ? "unpaid" : "paid")
                }
                disabled={updatingPaymentId === detail.id}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  detail.payment_status === "paid"
                    ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300"
                    : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300"
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>
                  {detail.payment_status === "paid" ? "Ubah ke Belum Dibayar" : "Tandai Sudah Dibayar"}
                </span>
              </button>

              <button
                type="button"
                disabled={sendingInvoiceId === detail.id}
                onClick={() => handleSendInvoice(detail)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim Kode &amp; Tagihan ke Konsumen</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Buat Pesanan Baru oleh Admin */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Buat Pesanan &amp; Kirim Tagihan</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sistem akan otomatis menerbitkan Kode Pesanan serta mengirim rincian tagihan, QRIS &amp; rekening BNI ke WA / Email konsumen.
                </p>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Konsumen *</label>
                  <input
                    type="text"
                    required
                    value={createForm.customer_name}
                    onChange={(e) => setCreateForm({ ...createForm, customer_name: e.target.value })}
                    placeholder="Budi Santoso"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={createForm.customer_phone}
                    onChange={(e) => setCreateForm({ ...createForm, customer_phone: e.target.value })}
                    placeholder="0895xxxxxxxx"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Konsumen (Opsional)</label>
                <input
                  type="email"
                  value={createForm.customer_email}
                  onChange={(e) => setCreateForm({ ...createForm, customer_email: e.target.value })}
                  placeholder="konsumen@gmail.com"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Layanan *</label>
                  <select
                    value={createForm.service_id}
                    onChange={(e) => setCreateForm({ ...createForm, service_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatRupiah(s.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Pembayaran Awal</label>
                  <select
                    value={createForm.payment_status}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, payment_status: e.target.value as PaymentStatus })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                  >
                    <option value="unpaid">Belum Dibayar</option>
                    <option value="paid">Sudah Dibayar (Lunas)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Merk Sepatu</label>
                  <input
                    type="text"
                    value={createForm.shoe_brand}
                    onChange={(e) => setCreateForm({ ...createForm, shoe_brand: e.target.value })}
                    placeholder="Nike / Adidas"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Model / Seri</label>
                  <input
                    type="text"
                    value={createForm.shoe_model}
                    onChange={(e) => setCreateForm({ ...createForm, shoe_model: e.target.value })}
                    placeholder="Dunk Low"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={createForm.notes}
                  onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                  placeholder="Catatan kondisi sepatu..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {createError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs font-bold shadow-md disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{creating ? "Membuat & Mengirim..." : "Buat Kode & Kirim Tagihan"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hasil Pembuatan / Pengiriman Tagihan ke Konsumen */}
      {invoiceModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setInvoiceModal(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  Kode &amp; Tagihan Pesanan
                </span>
                <h2 className="text-xl font-black text-slate-900 mt-0.5">
                  {invoiceModal.order.customer_name}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-sm font-bold px-2.5 py-0.5 rounded-md bg-purple-100 text-purple-900">
                    {invoiceModal.order.order_code}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(invoiceModal.order.order_code)}
                    className="inline-flex items-center gap-1 text-xs text-purple-700 font-semibold hover:underline cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? "Tersalin" : "Salin Kode"}</span>
                  </button>
                </div>
              </div>
              <button
                onClick={() => setInvoiceModal(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 flex items-center justify-between text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Total Tagihan</span>
                <span className="text-xl font-black text-purple-900">
                  {formatRupiah(invoiceModal.order.total_price)}
                </span>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${paymentInfo(invoiceModal.order.payment_status).badge}`}>
                {invoiceModal.order.payment_status === "paid" ? "✓ Sudah Dibayar" : "Belum Dibayar"}
              </span>
            </div>

            {/* Delivery Status */}
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <MessageCircle className={`w-4 h-4 shrink-0 mt-0.5 ${invoiceModal.notifications.whatsapp?.sent ? "text-emerald-600" : "text-purple-600"}`} />
                <div>
                  <div className="font-bold text-slate-900">
                    WhatsApp Konsumen ({invoiceModal.order.customer_phone}):{" "}
                    <span className={invoiceModal.notifications.whatsapp?.sent ? "text-emerald-600" : "text-amber-700"}>
                      {invoiceModal.notifications.whatsapp?.sent ? "Terkirim Otomatis" : "Siap Dikirim via WA Web"}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{invoiceModal.notifications.whatsapp?.message}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <Mail className={`w-4 h-4 shrink-0 mt-0.5 ${invoiceModal.notifications.email?.sent ? "text-emerald-600" : "text-slate-400"}`} />
                <div>
                  <div className="font-bold text-slate-900">
                    Email ({invoiceModal.order.customer_email || "Tidak ada"}):{" "}
                    <span className={invoiceModal.notifications.email?.sent ? "text-emerald-600" : "text-slate-500"}>
                      {invoiceModal.notifications.email?.sent
                        ? invoiceModal.notifications.email?.driver === "log"
                          ? "Tercatat di Log Email"
                          : "Terkirim"
                        : "Tidak Dikirim"}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{invoiceModal.notifications.email?.message}</p>
                </div>
              </div>
            </div>

            {/* QRIS + BNI Info included */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center gap-4">
              <img
                src="/images/qris-shoevive.jpg"
                alt="QRIS shoeVive"
                className="w-20 rounded-lg border border-slate-200 shrink-0"
              />
              <div className="text-xs space-y-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-purple-600" />
                  <span>Info Pembayaran di Tagihan:</span>
                </div>
                <p className="text-slate-700">
                  <strong>Bank BNI:</strong> 1790564809 (Muhammad Fahmi Abdillah Mahri)
                </p>
                <p className="text-slate-500">
                  <strong>QRIS:</strong> MAMEK STORE, GROSIR
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-2">
              {invoiceModal.notifications.whatsapp?.customer_wa_url && (
                <a
                  href={invoiceModal.notifications.whatsapp.customer_wa_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Buka &amp; Kirim ke WhatsApp Konsumen Sekarang</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setInvoiceModal(null)}
                className="px-4 py-3 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
