-- Jalankan di sumber yang dijeda dan hasil pulih. Tanpa nama atau nomor pelanggan.
SELECT
 (SELECT count(*) FROM pesanan) AS jumlah_pesanan,
 (SELECT sum(total_rp) FROM pesanan) AS nilai_pesanan,
 (SELECT sum(nominal_rp) FROM pembayaran WHERE jenis='PEMBAYARAN' AND status='TERVERIFIKASI') AS pembayaran_terverifikasi,
 (SELECT sum(nominal_usulan_rp) FROM refund WHERE ditransfer_pada IS NOT NULL) AS refund_ditransfer,
 (SELECT sum(nominal_rp) FROM catatan_pemasok) AS bayar_pemasok,
 (SELECT sum(nominal_rp) FROM beban_operasional) AS beban,
 (SELECT count(*) FROM lokasi_bahan) AS lokasi,
 (SELECT count(*) FROM jejak_audit) AS audit;
SELECT b.kode,coalesce(m.stok,0)+coalesce(o.adj,0) AS stok_mili
FROM bahan b
LEFT JOIN (SELECT bahan_id,sum(jumlah_mili) stok FROM mutasi_bahan GROUP BY bahan_id) m ON m.bahan_id=b.id
LEFT JOIN (SELECT bahan_id,sum(fisik_mili-awal_mili) adj FROM opname_bahan GROUP BY bahan_id) o ON o.bahan_id=b.id
ORDER BY b.kode;
