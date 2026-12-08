package id.desainajadulu.core.data

import kotlinx.serialization.Serializable

/** Bentuk respons galat seragam semua endpoint `/api/v1` (PRD 8.4, `server/src/kontrak/jenis.ts`). */
@Serializable
data class ResponsGalat(val kode: String, val pesan: String)
