#!/bin/sh
# Dijalankan sekali oleh image postgres saat volume data masih kosong.
# Membuat role migrasi dan role aplikasi yang terpisah (skill dad-postgres bagian 12),
# lalu basis data pengembangan `dad` dan basis data tes `dad_tes`.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v sandi_migrasi="$DAD_MIGRASI_SANDI" \
  -v sandi_aplikasi="$DAD_APLIKASI_SANDI" <<-'EOSQL'
	CREATE ROLE dad_migrasi LOGIN PASSWORD :'sandi_migrasi' NOSUPERUSER NOCREATEROLE NOCREATEDB;
	CREATE ROLE dad_aplikasi LOGIN PASSWORD :'sandi_aplikasi' NOSUPERUSER NOCREATEROLE NOCREATEDB;
	CREATE DATABASE dad OWNER dad_migrasi;
	CREATE DATABASE dad_tes OWNER dad_migrasi;
EOSQL

for basis_data in dad dad_tes; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$basis_data" -v basis_data="$basis_data" <<-'EOSQL'
	REVOKE ALL ON DATABASE :"basis_data" FROM PUBLIC;
	GRANT CONNECT, TEMPORARY ON DATABASE :"basis_data" TO dad_aplikasi;
	GRANT CONNECT, TEMPORARY ON DATABASE :"basis_data" TO dad_migrasi;
	REVOKE CREATE ON SCHEMA public FROM PUBLIC;
	GRANT USAGE ON SCHEMA public TO dad_aplikasi;
	-- Tabel dan sequence buatan migrasi otomatis bisa dibaca/ditulis role aplikasi.
	-- Penghapusan baris tetap dibatasi per tabel lewat trigger (tabel append-only).
	ALTER DEFAULT PRIVILEGES FOR ROLE dad_migrasi IN SCHEMA public
	  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dad_aplikasi;
	ALTER DEFAULT PRIVILEGES FOR ROLE dad_migrasi IN SCHEMA public
	  GRANT USAGE, SELECT ON SEQUENCES TO dad_aplikasi;
EOSQL
done
