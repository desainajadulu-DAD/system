# DESAIN AJA DULU — BLUEPRINT DATABASE DAD POS / PRINTPOS

**Versi:** 1.0  
**Status:** Draft arsitektur untuk review Owner dan developer  
**Tujuan:** satu sumber data untuk Workshop dan Printshop tanpa mencampur data master, transaksi, dan histori.

---

## 1. Modul sistem

1. Master Data
2. CRM / Pelanggan
3. Quotation & Sales Order
4. Purchasing & Supplier
5. Inventory / Gudang
6. BOM & Costing / HPP
7. Production Planning & Work Order
8. QC & Rework
9. Invoice & Pembayaran
10. Delivery / Instalasi / Serah Terima
11. Finance & Expense
12. Reports & Audit Log
13. User, Role, Permission, Approval

---

## 2. Prinsip arsitektur

* Gunakan ID internal stabil (UUID atau integer terkontrol) dan kode bisnis yang unik.
* Simpan nilai uang sebagai integer rupiah atau decimal presisi; jangan gunakan floating point untuk uang.
* Simpan tanggal transaksi, pembuat, pengubah, dan sumber perubahan.
* Gunakan status workflow eksplisit.
* Transaksi stok dan pembayaran bersifat append-only/berjejak; koreksi memakai reversal/adjustment, bukan menghapus histori.
* Master yang pernah dipakai transaksi dinonaktifkan, bukan dihapus.
* Setiap tabel transaksi menyimpan snapshot deskripsi, harga, dan spesifikasi yang berlaku saat transaksi dibuat.
* Gunakan soft delete hanya untuk data yang belum menjadi bagian transaksi; transaksi keuangan tidak dihapus secara fisik.
* Akses berdasarkan peran dan lokasi; semua tindakan sensitif tercatat pada audit log.

---

## 3. Entitas inti dan hubungan

```text
customers ──< quotations ──< quotation_items
     │                         │
     └────< sales_orders <──────┘
                 │
                 ├──< work_orders ──< work_order_operations
                 │        │                  │
                 │        ├──< material_issues
                 │        ├──< production_outputs
                 │        └──< qc_inspections
                 │
                 ├──< invoices ──< payments
                 └──< deliveries / handovers

products ──< product_variants
   │
   ├──< bom_versions ──< bom_lines >── materials
   ├──< price_list_items
   └──< qc_templates

materials ──< supplier_items >── suppliers
materials ──< inventory_movements >── warehouse_locations
suppliers ──< purchase_orders ──< goods_receipts

users ──< approvals
users ──< audit_logs
```

---

## 4. Tabel database yang disarankan

### 4.1 Master

|Tabel|Isi utama|
|-|-|
|`products`|Produk/jasa P dan W|
|`product_variants`|Ukuran, material, finishing, opsi|
|`categories`|Kategori dan subkategori|
|`units`|Master satuan|
|`unit_conversions`|Konversi yang terikat item/kemasan|
|`materials`|Bahan baku|
|`suppliers`|Supplier|
|`supplier_items`|Kode supplier, harga, MOQ, lead time|
|`bom_versions`|Versi BOM produk|
|`bom_lines`|Komponen bahan dan kuantitas|
|`finishing_services`|Jenis finishing dan tarif|
|`machines`|Mesin dan kapasitas|
|`work_centers`|Area/proses produksi|
|`labor_rates`|Tarif keahlian/tenaga kerja|
|`price_lists`|Daftar harga|
|`price_list_items`|Harga per produk/varian/kuantitas|
|`warehouses`|Gudang|
|`warehouse_locations`|Rak/lokasi penyimpanan|
|`qc_templates`|Template QC|
|`qc_template_items`|Butir pemeriksaan|

### 4.2 Pelanggan dan penjualan

|Tabel|Isi utama|
|-|-|
|`customers`|Pelanggan dan kontak bisnis|
|`customer_addresses`|Alamat tagihan/kirim|
|`quotations`|Header penawaran|
|`quotation_items`|Rincian produk, spesifikasi, harga|
|`quotation_revisions`|Riwayat revisi quotation|
|`sales_orders`|Order yang disetujui|
|`sales_order_items`|Rincian order dan snapshot spesifikasi|
|`change_orders`|Perubahan setelah order disetujui|
|`invoices`|Tagihan|
|`invoice_items`|Rincian invoice|
|`payments`|Penerimaan pembayaran|
|`payment_allocations`|Alokasi pembayaran ke invoice|
|`discount_approvals`|Approval diskon|

### 4.3 Purchasing dan inventory

|Tabel|Isi utama|
|-|-|
|`material_requests`|Permintaan bahan|
|`material_request_items`|Item dan jumlah kebutuhan|
|`purchase_orders`|Header PO|
|`purchase_order_items`|Rincian PO|
|`goods_receipts`|Penerimaan barang|
|`goods_receipt_items`|Hasil hitung/inspeksi penerimaan|
|`inventory_movements`|Semua mutasi stok|
|`inventory_balances`|Saldo ringkas per material/lokasi|
|`stock_counts`|Header stok opname|
|`stock_count_items`|Hasil hitung fisik|
|`stock_adjustments`|Penyesuaian yang disetujui|
|`material_returns`|Pengembalian ke supplier/produksi|

### 4.4 Produksi, QC, dan delivery

|Tabel|Isi utama|
|-|-|
|`work_orders`|Perintah kerja berdasarkan sales order|
|`work_order_operations`|Tahapan dan work center|
|`material_issues`|Pengeluaran bahan ke order|
|`material_issue_lines`|Detail bahan aktual|
|`production_logs`|Waktu, operator, output, kendala|
|`production_outputs`|Output baik, gagal, dan sisa|
|`waste_logs`|Waste dan alasan|
|`qc_inspections`|Pemeriksaan QC|
|`qc_inspection_items`|Hasil per titik QC|
|`rework_orders`|Pekerjaan perbaikan|
|`deliveries`|Pengiriman/pengambilan|
|`delivery_items`|Item yang dikirim|
|`handovers`|Bukti serah terima|
|`installation_logs`|Catatan instalasi lapangan|
|`complaints`|Komplain dan tindak lanjut|
|`warranties`|Garansi berdasarkan order dan ketentuan|

### 4.5 Finance, akses, dan kontrol

|Tabel|Isi utama|
|-|-|
|`expenses`|Pengeluaran operasional|
|`expense_categories`|Kategori biaya|
|`costing_runs`|Versi kalkulasi HPP|
|`costing_lines`|Rincian komponen HPP|
|`approvals`|Alur persetujuan|
|`approval_steps`|Tahap dan keputusan|
|`users`|Akun pengguna|
|`roles`|Peran|
|`permissions`|Hak akses|
|`user_roles`|Relasi akun-peran|
|`audit_logs`|Histori tindakan|
|`attachments`|File bukti dan dokumen|
|`notifications`|Notifikasi operasional|

---

## 5. Field penting dan constraint

### `products`

* `id`, `product_code` UNIQUE, `name`, `category_id`, `product_type`
* `sales_uom_id`, `status`, `created_at`, `updated_at`
* `status` dibatasi pada status workflow yang disepakati.

### `materials`

* `id`, `material_code` UNIQUE, `name`, `specification`
* `purchase_uom_id`, `stock_uom_id`, `usage_uom_id`
* `reorder_point`, `min_stock`, `status`

### `bom_versions`

* `id`, `product_id`, `version_no`, `output_qty`, `output_uom_id`
* `effective_from`, `effective_to`, `status`, `approved_by`
* Unique: `(product_id, version_no)`.

### `inventory_movements`

* `id`, `material_id`, `warehouse_location_id`
* `movement_type`, `qty`, `uom_id`, `unit_cost`
* `reference_type`, `reference_id`, `created_by`, `created_at`
* Mutasi yang sudah diposting tidak diedit langsung; koreksi melalui transaksi reversal.

### `payments`

* `id`, `invoice_id` (atau relasi melalui allocation), `amount`, `method`
* `paid_at`, `reference_no`, `verified_by`, `status`
* Screenshot bukti bukan pengganti verifikasi dana.

### `audit_logs`

* `actor_user_id`, `action`, `entity_type`, `entity_id`
* `before_data`, `after_data`, `reason`, `created_at`, `ip/device metadata` sesuai kebijakan privasi.

---

## 6. Workflow status

### Quotation

`DRAFT → INTERNAL_REVIEW → SENT → ACCEPTED / REJECTED / EXPIRED`

### Sales Order

`PENDING_DEPOSIT → CONFIRMED → IN_PROGRESS → QC → READY → DELIVERED → CLOSED`
Status pembatalan: `CANCELLED` dengan alasan dan approval.

### Purchase Order

`DRAFT → REVIEW → APPROVED → SENT_TO_SUPPLIER → PARTIALLY_RECEIVED → RECEIVED → CLOSED`
Pengecualian: `CANCELLED`.

### Work Order

`PLANNED → MATERIAL_READY → RELEASED → IN_PROGRESS → WAITING_QC → PASSED`
Cabang: `REWORK`, `ON_HOLD`, `CANCELLED`.

### Invoice

`DRAFT → ISSUED → PARTIALLY_PAID → PAID`
Cabang: `VOID` hanya melalui proses approval dan jejak audit.

---

## 7. Perhitungan stok dan HPP

### Stok tersedia

`available_stock = on_hand - reserved - quarantined`

### Kebutuhan bersih

`net_requirement = max(0, gross_requirement - available_stock)`

### HPP

`total_cost = direct_material + direct_labor + machine_cost + finishing + subcontract + allocated_overhead`

`unit_cost = total_cost / good_output_qty`

Metode penilaian persediaan (misalnya moving weighted average atau FIFO) harus dipilih dan diterapkan konsisten setelah dikaji bersama pihak akuntansi/manajemen. Jangan mencampur metode tanpa aturan.

---

## 8. Role & permission awal

|Peran|Hak utama|Batasan|
|-|-|-|
|Owner|Semua modul dan approval|Aksi sensitif tetap tercatat|
|Admin/Sales|CRM, quotation, order, invoice draft|Tidak mengubah HPP/master tanpa izin|
|Purchasing|Supplier, MR, PO draft|PO perlu approval|
|Gudang|Penerimaan dan mutasi stok|Penyesuaian perlu approval|
|Kepala Produksi|Jadwal, BOM draft, work order|BOM aktif perlu approval|
|Operator|Melihat instruksi, catat proses/output|Tidak mengubah harga/transaksi|
|QC|Checklist dan hasil inspeksi|Tidak mengubah order/keuangan|
|Finance|Invoice, pembayaran, biaya, laporan|Refund/void mengikuti approval|
|Viewer|Baca laporan sesuai scope|Tidak boleh mengubah data|

Gunakan least privilege. Akun bersama tidak disarankan.

---

## 9. Approval dan audit

Wajib approval untuk:

* aktivasi atau perubahan BOM;
* perubahan harga jual;
* diskon di luar limit;
* PO di luar limit;
* penyesuaian stok;
* refund, void, dan write-off;
* perubahan pembayaran;
* perubahan data supplier sensitif.

Setiap approval menyimpan pemohon, approver, waktu, keputusan, alasan, dan lampiran.

---

## 10. Laporan dan dashboard

### Owner dashboard

* omzet dan order baru;
* quotation outstanding dan conversion;
* nilai DP/piutang;
* margin estimasi vs aktual;
* order terlambat;
* kapasitas dan beban produksi;
* stok kritis dan pembelian berjalan;
* QC pass/rework;
* biaya dan laba kotor.

### Operasional

* daftar work order per tahap;
* jadwal mesin/operator;
* kebutuhan bahan per order;
* output dan waste;
* status QC;
* pengiriman dan instalasi.

### Finance

* invoice belum lunas;
* penerimaan pembayaran;
* pengeluaran;
* biaya per order;
* HPP dan margin.

---

## 11. Rencana implementasi bertahap

### Tahap 1 — Fondasi data

Master produk, kategori, satuan, konversi, bahan, supplier, gudang, dan user.

**Syarat lulus:** tidak ada kode duplikat; satuan dan spesifikasi tervalidasi.

### Tahap 2 — Costing

BOM, tarif tenaga kerja, mesin, finishing, overhead, HPP, dan price list.

**Syarat lulus:** satu produk uji dapat dihitung ulang dan hasilnya diperiksa.

### Tahap 3 — Order dan purchasing

CRM, quotation, sales order, DP, MR, PO, penerimaan, dan invoice.

**Syarat lulus:** satu order uji dapat dilacak dari quotation sampai penerimaan pembayaran.

### Tahap 4 — Produksi dan QC

Work order, jadwal, material issue, production log, waste, QC, rework.

**Syarat lulus:** satu pekerjaan uji memiliki jejak bahan, proses, hasil, dan QC.

### Tahap 5 — Dashboard dan kontrol

Approval, audit log, laporan, notifikasi, backup, dan hak akses.

**Syarat lulus:** laporan dapat direkonsiliasi dengan transaksi sumber dan akses diuji per peran.

---

## 12. Pengujian sebelum go-live

* Uji produk Printshop dan Workshop.
* Uji konversi dan pembulatan satuan.
* Uji pembelian parsial dan penerimaan kurang/lebih.
* Uji stok minus harus ditolak atau memerlukan approval khusus.
* Uji DP, pelunasan bertahap, dan pembayaran salah referensi.
* Uji perubahan order setelah produksi berjalan.
* Uji QC gagal dan rework.
* Uji void/refund dan audit log.
* Uji hak akses setiap peran.
* Uji backup dan pemulihan.
* Rekonsiliasi laporan terhadap data transaksi.

**Go-live hanya setelah Owner menyetujui master data, SOP, limit approval, dan hasil UAT.**
