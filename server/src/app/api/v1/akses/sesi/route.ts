import { TANPA_CACHE } from "@/modul/akses/http";
import { endpoint } from "@/modul/akses/izin";

/** GET /api/v1/akses/sesi — periksa sesi; `SESI_DICABUT` bila Owner mencabutnya (AKS-04). */
export const GET = endpoint({ jenis: "login" }, ({ sesi }) =>
  Promise.resolve(Response.json(sesi.respons, { headers: TANPA_CACHE })),
);
