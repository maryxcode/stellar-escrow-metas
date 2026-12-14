"use client";

import React from "react";
import {
  FileBadge2, Printer, Table, Download, Calendar, ExternalLink,
  Users, TrendingUp, BadgeCheck, Hash, ShieldCheck,
} from "lucide-react";
import {
  RegistroExcel, copToUsd, formatCop, descargarExcelFormateado,
} from "./datos";

export interface CampanaEstado {
  titulo: string;
  donante: string;
  fundacion: string;
  verificador: string;
  montoRetenidoXlm: number;
  metaObjetivo: number;
  avanceActual: number;
  liberado: boolean;
  reembolsado?: boolean;
  fechaLimiteMs?: number;
  evidenciaHash?: string;
}

export function SeccionHistorial({
  historial,
  diploma,
  setDiploma,
}: {
  historial: RegistroExcel[];
  diploma: RegistroExcel | null;
  setDiploma: (r: RegistroExcel | null) => void;
}) {
  const reales = historial.filter((h) => !h.esEjemplo);
  const baseCalculo = reales.length > 0 ? reales : historial;
  const totalNinos = baseCalculo.reduce((acc, item) => acc + item.kits, 0);
  const totalCop = baseCalculo.reduce((acc, item) => acc + item.montoCop, 0);

  return (
    <div className="space-y-8">
      {/* KPIs */}
      <div className="grid sm:grid-cols-3 gap-5">
        <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-sm space-y-1">
          <span className="text-xs font-extrabold uppercase text-amber-800 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-amber-600" /> Niños Beneficiados
          </span>
          <p className="text-3xl font-black text-stone-900">{totalNinos} niños</p>
          <p className="text-xs text-stone-500">
            {reales.length > 0 ? `${reales.length} campaña(s) verificada(s) en contrato` : "Mostrando ejemplo de referencia"}
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-sm space-y-1">
          <span className="text-xs font-extrabold uppercase text-emerald-800 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-700" /> Capital Liberado
          </span>
          <p className="text-3xl font-black text-emerald-800">{formatCop(totalCop)}</p>
          <p className="text-xs text-stone-500">≈ ${copToUsd(totalCop).toFixed(2)} USD (Tasa ref. Testnet)</p>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-sm space-y-1">
          <span className="text-xs font-extrabold uppercase text-[#A63A24] flex items-center gap-1.5">
            <BadgeCheck className="w-4 h-4 text-[#C84B31]" /> Trazabilidad On-Chain
          </span>
          <p className="text-3xl font-black text-stone-900">100%</p>
          <p className="text-xs text-stone-500">Con hash SHA-256 y enlace a Stellar Expert</p>
        </div>
      </div>

      {/* DIPLOMA OFICIAL VERIFICABLE (AJUSTADO A 1 SOLA HOJA AL IMPRIMIR) */}
      {diploma && (
        <section
          id="diploma-imprimible"
          className="p-7 rounded-3xl bg-gradient-to-br from-[#FFFDF8] via-white to-[#F2FBF6] border-2 border-[#14532D] space-y-5 shadow-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center shrink-0">
                <FileBadge2 className="w-7 h-7 text-[#14532D]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#14532D]">
                    SEMILLAS DE AMOR · CERTIFICADO DE IMPACTO VERIFICABLE
                  </span>
                  {diploma.esEjemplo && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-black uppercase">
                      EJEMPLO DE MUESTRA
                    </span>
                  )}
                </div>
                <h3 className="font-black text-xl text-stone-900 mt-0.5">
                  CERTIFICADO DE META CUMPLIDA ({diploma.id})
                </h3>
                <p className="text-xs text-stone-500">
                  Fecha de liberación: {diploma.fecha} · {diploma.fundacionNombre}
                </p>
              </div>
            </div>

            <div className="flex gap-2 no-print">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Imprimir / Guardar PDF (1 hoja)
              </button>
              <button
                onClick={() => setDiploma(null)}
                className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
              <span className="text-stone-500 block">Programa:</span>
              <p className="font-bold text-stone-900 mt-0.5">{diploma.programa}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
              <span className="text-stone-500 block">Donante:</span>
              <p className="font-bold text-stone-900 mt-0.5">{diploma.donante}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
              <span className="text-stone-500 block">Meta Cumplida:</span>
              <p className="font-bold text-amber-800 mt-0.5">{diploma.kits} niños ({diploma.categoria})</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
              <span className="text-stone-500 block">Monto Liberado:</span>
              <p className="font-bold text-[#14532D] mt-0.5">
                {formatCop(diploma.montoCop)} ({diploma.montoXlm.toFixed(1)} XLM)
              </p>
            </div>
          </div>

          {/* Bloque de Verificación Criptográfica en el Diploma */}
          <div className="p-4 rounded-2xl bg-stone-900 text-stone-100 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-amber-300 font-bold">
              <ShieldCheck className="w-4 h-4" /> Sello de Auditoría y Verificación en Stellar Testnet
            </div>
            <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-stone-400 block">Huella Digital del Acta (SHA-256):</span>
                <span className="font-mono break-all text-emerald-300">{diploma.evidenciaHash}</span>
              </div>
              <div>
                <span className="text-stone-400 block">Transacción On-Chain (Stellar Expert):</span>
                {diploma.esEjemplo ? (
                  <span className="text-amber-200">Registro de ejemplo (crea una campaña real para obtener enlace)</span>
                ) : (
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${diploma.txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono break-all text-sky-300 underline inline-flex items-center gap-1"
                  >
                    https://stellar.expert/explorer/testnet/tx/{diploma.txHash.slice(0, 16)}...
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TABLA DE AUDITORÍAS Y EXCEL */}
      <section className="p-7 rounded-3xl bg-white border border-stone-200 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-stone-900 flex items-center gap-2">
              <Table className="w-5 h-5 text-[#14532D]" /> Historial de Metas Liberadas
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              Solo aparecen campañas que alcanzaron el 100% de verificación y fueron liberadas en el contrato.
            </p>
          </div>
          <button
            onClick={() => descargarExcelFormateado(historial)}
            className="px-5 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white font-extrabold text-xs inline-flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" /> Descargar Excel con Enlaces (.xls)
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-stone-200">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-stone-600 uppercase text-[11px] font-bold">
                <th className="py-3.5 px-4">ID</th>
                <th className="py-3.5 px-4">Fecha</th>
                <th className="py-3.5 px-4">Programa y Paquete</th>
                <th className="py-3.5 px-4 text-center">Meta</th>
                <th className="py-3.5 px-4">Monto</th>
                <th className="py-3.5 px-4">Hash Acta</th>
                <th className="py-3.5 px-4 text-right">Verificación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {historial.map((r) => (
                <tr key={r.id} className="hover:bg-stone-50/80">
                  <td className="py-3.5 px-4 font-mono font-bold text-[#A63A24]">
                    {r.id}
                    {r.esEjemplo && (
                      <span className="ml-1.5 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-sans font-extrabold">
                        EJEMPLO
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-stone-600">
                    <Calendar className="w-3.5 h-3.5 inline mr-1.5 text-stone-400" />
                    {r.fecha}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-stone-900">{r.programa}</div>
                    <div className="text-[11px] text-stone-500">{r.categoria} · {r.destinoPago}</div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                      {r.kits} niños
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-bold text-[#14532D]">{formatCop(r.montoCop)}</div>
                    <div className="text-[11px] text-stone-400">{r.montoXlm.toFixed(1)} XLM</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-stone-600">
                    <span className="inline-flex items-center gap-1">
                      <Hash className="w-3 h-3 text-stone-400" />
                      {r.evidenciaHash.slice(0, 12)}...
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => setDiploma(r)}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileBadge2 className="w-3.5 h-3.5 text-amber-700" /> Diploma
                    </button>
                    {!r.esEjemplo && (
                      <a
                        href={`https://stellar.expert/explorer/testnet/tx/${r.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1 font-bold"
                      >
                        Stellar <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
