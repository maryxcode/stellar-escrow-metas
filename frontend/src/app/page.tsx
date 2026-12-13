"use client";

import React, { useState, useEffect, useCallback } from "react";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  HeartHandshake, CheckCircle2, Lock, Unlock, ExternalLink,
  Sparkles, ArrowRight, Award, FileBadge2, Printer,
  PlusCircle, Download, Table, Users, CheckSquare, Calendar,
  Building2, ShieldCheck, Landmark, AlertCircle, HandHeart, UserCheck, KeyRound,
} from "lucide-react";
import {
  CONTRACT_ID, XLM_SAC, RPC_URL, KITS, RegistroExcel,
  copToXlm, xlmToCop, copToUsd, formatCop, descargarExcelFormateado,
} from "./datos";

const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

interface CampanaEstado {
  titulo: string;
  donante: string;
  fundacion: string;
  verificador: string;
  montoRetenidoXlm: number;
  metaObjetivo: number;
  avanceActual: number;
  liberado: boolean;
}

interface RolesTestnet {
  donante: StellarSdk.Keypair;
  fundacion: StellarSdk.Keypair;
  auditor: StellarSdk.Keypair;
}

const REGISTRO_INICIAL: RegistroExcel[] = [
  {
    id: "META-001",
    fecha: "10/12/2026",
    categoria: "Paquete de Higiene y Aseo",
    programa: "Jornada Higiene Patio Bonito",
    donante: "Empresa Aliada Bogotá",
    fundacionNombre: "Fundación Semillas de Amor",
    destinoPago: "Bancolombia / Stellar",
    kits: 45,
    montoCop: 675000,
    montoXlm: 1350,
    montoUsd: 155.17,
    estado: "100% Cumplida y Cobrada",
    txHash: "sample-001",
  },
];

export default function Home() {
  const [vista, setVista] = useState<"donante" | "auditor" | "fundacion" | "historial">("donante");
  const [roles, setRoles] = useState<RolesTestnet | null>(null);
  const [saldos, setSaldos] = useState<{ donante: number; fundacion: number; auditor: number }>({
    donante: 0,
    fundacion: 0,
    auditor: 0,
  });

  const [estado, setEstado] = useState<CampanaEstado | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [ocultarActual, setOcultarActual] = useState(false);

  // Datos Donante
  const [kitSel, setKitSel] = useState(KITS[0]);
  const [ninos, setNinos] = useState("20");
  const [donanteNombre, setDonanteNombre] = useState("Aliado Solidario Colombia");
  const [titulo, setTitulo] = useState("Entrega Mensual Hogares Infantiles");
  const [donacionConfirmada, setDonacionConfirmada] = useState<{
    paquete: string;
    ninos: number;
    cop: number;
    hash: string;
  } | null>(null);

  // Datos Auditor
  const [paquetesInput, setPaquetesInput] = useState("10");
  const [evidenciaActa, setEvidenciaActa] = useState("ACTA-01 · Firma acudientes y foto de entrega");

  // Datos Fundación
  const [nombreFundacion, setNombreFundacion] = useState("Fundación Semillas de Amor");
  const [metodoRecepcion, setMetodoRecepcion] = useState("Billetera Digital Stellar + Retiro a Bancolombia / Nequi");
  const [cuentaRecepcion, setCuentaRecepcion] = useState("Nequi / Ahorros 300-456-7890");
  const [diploma, setDiploma] = useState<RegistroExcel | null>(null);
  const [historial, setHistorial] = useState<RegistroExcel[]>(REGISTRO_INICIAL);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem("raiz_historial_metas");
      if (guardado) setHistorial(JSON.parse(guardado));
    } catch { /* ignore */ }
  }, []);

  const guardarHistorial = (nuevaLista: RegistroExcel[]) => {
    setHistorial(nuevaLista);
    try {
      localStorage.setItem("raiz_historial_metas", JSON.stringify(nuevaLista));
    } catch { /* ignore */ }
  };

  const server = new StellarSdk.rpc.Server(RPC_URL);
  const ninosNum = Math.max(1, parseInt(ninos, 10) || 1);
  const totalCop = ninosNum * kitSel.costoCop;
  const totalXlm = copToXlm(totalCop);
  const totalUsd = copToUsd(totalCop);

  const actualizarSaldos = useCallback(async (r: RolesTestnet) => {
    try {
      const h = new StellarSdk.Horizon.Server("https://horizon-testnet.stellar.org");
      const [accD, accF, accA] = await Promise.all([
        h.loadAccount(r.donante.publicKey()),
        h.loadAccount(r.fundacion.publicKey()),
        h.loadAccount(r.auditor.publicKey()),
      ]);
      const getBal = (acc: StellarSdk.Horizon.AccountResponse) => {
        const nat = acc.balances.find((b) => b.asset_type === "native");
        return nat ? Number(nat.balance) : 0;
      };
      setSaldos({
        donante: getBal(accD),
        fundacion: getBal(accF),
        auditor: getBal(accA),
      });
    } catch { /* ignore */ }
  }, []);

  const inicializar3CuentasReales = async () => {
    setLoading(true);
    setMsg("Creando 3 billeteras independientes en Stellar Testnet (Donante, Auditor y Fundación)...");
    setError("");
    try {
      const kpDonante = StellarSdk.Keypair.random();
      const kpFundacion = StellarSdk.Keypair.random();
      const kpAuditor = StellarSdk.Keypair.random();

      const [r1, r2, r3] = await Promise.all([
        fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(kpDonante.publicKey())}`),
        fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(kpFundacion.publicKey())}`),
        fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(kpAuditor.publicKey())}`),
      ]);

      if (!r1.ok || !r2.ok || !r3.ok) {
        throw new Error("No se pudieron fondear las 3 cuentas en Testnet. Intenta de nuevo.");
      }

      const nuevosRoles = { donante: kpDonante, fundacion: kpFundacion, auditor: kpAuditor };
      setRoles(nuevosRoles);
      await actualizarSaldos(nuevosRoles);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error creando cuentas");
    } finally {
      setLoading(false);
      setMsg("");
    }
  };

  const leerContrato = useCallback(async () => {
    try {
      const addr = roles?.donante.publicKey() || "GD23PST56Y3QAXKSKWH4AI7I2HAIDT5TV6KHDBA7T2SPHFAYC6BM5XOY";
      const account = await server.getAccount(addr);
      const contract = new StellarSdk.Contract(CONTRACT_ID);
      const tx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      }).addOperation(contract.call("obtener_estado")).setTimeout(30).build();

      const sim = await server.simulateTransaction(tx);
      if (StellarSdk.rpc.Api.isSimulationSuccess(sim) && sim.result) {
        const raw = StellarSdk.scValToNative(sim.result.retval);
        setEstado({
          titulo: raw.titulo,
          donante: raw.donante,
          fundacion: raw.fundacion,
          verificador: raw.verificador,
          montoRetenidoXlm: Number(raw.monto_retenido) / 10_000_000,
          metaObjetivo: Number(raw.meta_objetivo),
          avanceActual: Number(raw.avance_actual),
          liberado: Boolean(raw.liberado),
        });
      }
    } catch { /* sin meta activa */ }
  }, [roles]);

  useEffect(() => { leerContrato(); }, [leerContrato]);

  const enviarFirmadoPorRol = async (
    firmante: StellarSdk.Keypair,
    op: StellarSdk.xdr.Operation,
    texto: string
  ): Promise<string | null> => {
    setLoading(true);
    setMsg(texto);
    setError("");
    try {
      const account = await server.getAccount(firmante.publicKey());
      const rawTx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      }).addOperation(op).setTimeout(60).build();

      const prep = await server.prepareTransaction(rawTx);
      prep.sign(firmante);

      const sent = await server.sendTransaction(prep);
      if (sent.status === "ERROR") throw new Error("La red rechazó la firma.");
      let st = await server.getTransaction(sent.hash);
      while (st.status === "NOT_FOUND") {
        await new Promise((r) => setTimeout(r, 1500));
        st = await server.getTransaction(sent.hash);
      }
      if (st.status !== "SUCCESS") {
        throw new Error("El contrato bloqueó la operación (firma o estado inválido).");
      }

      await leerContrato();
      if (roles) await actualizarSaldos(roles);
      return sent.hash;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error ejecutando contrato");
      return null;
    } finally {
      setLoading(false);
      setMsg("");
    }
  };

  const crearDonacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roles) return setError("Activa primero las 3 billeteras de seguridad arriba.");
    setOcultarActual(false);
    setDonacionConfirmada(null);

    const c = new StellarSdk.Contract(CONTRACT_ID);
    const stroops = BigInt(Math.round(totalXlm * 10_000_000));
    const op = c.call(
      "crear_donacion",
      StellarSdk.nativeToScVal(`${kitSel.nombre}: ${titulo}`, { type: "string" }),
      StellarSdk.nativeToScVal(roles.donante.publicKey(), { type: "address" }),
      StellarSdk.nativeToScVal(roles.fundacion.publicKey(), { type: "address" }),
      StellarSdk.nativeToScVal(roles.auditor.publicKey(), { type: "address" }),
      StellarSdk.nativeToScVal(XLM_SAC, { type: "address" }),
      StellarSdk.nativeToScVal(stroops, { type: "i128" }),
      StellarSdk.nativeToScVal(ninosNum, { type: "u32" })
    );

    const hash = await enviarFirmadoPorRol(
      roles.donante,
      op,
      `Firmando como DONANTE: reteniendo ${formatCop(totalCop)} para ${ninosNum} niños...`
    );

    if (hash) {
      setPaquetesInput(String(ninosNum));
      setDonacionConfirmada({
        paquete: kitSel.nombre,
        ninos: ninosNum,
        cop: totalCop,
        hash,
      });
    }
  };

  const registrarEntregasComoAuditor = async (cantidad: number) => {
    if (!roles || !estado) {
      return setError("Activa las 3 billeteras arriba antes de validar entregas.");
    }
    if (estado.verificador !== roles.auditor.publicKey()) {
      return setError("Esta campaña pertenece a otra sesión de auditoría. Crea una campaña nueva desde Vista Donante.");
    }
    if (!evidenciaActa.trim()) {
      return setError("Debes ingresar el código de acta o evidencia de entrega antes de firmar.");
    }

    const faltantes = Math.max(0, estado.metaObjetivo - estado.avanceActual);
    const aRegistrar = Math.min(Math.max(1, cantidad), faltantes);
    if (aRegistrar <= 0) return;

    const c = new StellarSdk.Contract(CONTRACT_ID);
    const op = c.call("registrar_avance", StellarSdk.nativeToScVal(aRegistrar, { type: "u32" }));

    await enviarFirmadoPorRol(
      roles.auditor,
      op,
      `Firmando como AUDITOR VERIFICADOR (${evidenciaActa}): validando ${aRegistrar} paquetes entregados...`
    );
  };

  const cobrarComoFundacion = async () => {
    if (!roles || !estado) return;
    if (estado.fundacion !== roles.fundacion.publicKey()) {
      return setError("Solo la billetera oficial de la fundación registrada puede retirar estos fondos.");
    }

    const c = new StellarSdk.Contract(CONTRACT_ID);
    const hash = await enviarFirmadoPorRol(
      roles.fundacion,
      c.call("liberar_fondos"),
      `Firmando como FUNDACIÓN: transfiriendo ${formatCop(xlmToCop(estado.montoRetenidoXlm))} a su billetera...`
    );

    if (hash) {
      const copFinal = xlmToCop(estado.montoRetenidoXlm);
      const nuevo: RegistroExcel = {
        id: `META-00${historial.length + 1}`,
        fecha: new Date().toLocaleDateString("es-CO"),
        categoria: kitSel.nombre,
        programa: estado.titulo,
        donante: donanteNombre,
        fundacionNombre: nombreFundacion,
        destinoPago: `${metodoRecepcion} (${cuentaRecepcion})`,
        kits: estado.metaObjetivo,
        montoCop: copFinal,
        montoXlm: Number(estado.montoRetenidoXlm.toFixed(2)),
        montoUsd: Number(copToUsd(copFinal).toFixed(2)),
        estado: "100% Cumplida y Cobrada",
        txHash: hash,
      };
      guardarHistorial([nuevo, ...historial]);
      setDiploma(nuevo);
    }
  };

  const pct = estado && estado.metaObjetivo > 0
    ? Math.min(100, Math.round((estado.avanceActual / estado.metaObjetivo) * 100))
    : 0;
  const activa = estado !== null && !ocultarActual;
  const paquetesFaltantes = estado ? Math.max(0, estado.metaObjetivo - estado.avanceActual) : 0;
  const mismaSesion = Boolean(roles && estado && estado.verificador === roles.auditor.publicKey());

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#1a1446] to-[#0d2b2a] text-white">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #diploma-imprimible, #diploma-imprimible * { visibility: visible; }
          #diploma-imprimible {
            position: fixed;
            left: 0;
            top: 0;
            width: 100%;
            background: #ffffff !important;
            color: #111827 !important;
            border: 3px solid #059669 !important;
            box-shadow: none !important;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Barra Superior */}
      <nav className="border-b border-white/10 bg-white/[0.04] backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-lg">
              <HeartHandshake className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-black text-xl bg-gradient-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent">
                RAÍZ · Donaciones Verificables
              </span>
              <p className="text-xs text-indigo-200/80">
                Seguridad de 3 firmas: Donante, Auditor y Fundación independientes
              </p>
            </div>
          </div>

          <button
            onClick={inicializar3CuentasReales}
            disabled={loading}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-pink-500 hover:brightness-110 text-zinc-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {roles ? "3 Billeteras de Seguridad Activas ✓" : "1. Activar 3 Billeteras de Seguridad"}
          </button>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 lg:px-8 py-10 space-y-10">
        {/* Panel de Seguridad de 3 Billeteras Independientes */}
        <section className="p-6 md:p-8 rounded-3xl bg-white/[0.06] border border-white/15 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4" /> Arquitectura Anti-Fraude en Stellar (3 Llaves Separadas)
            </span>
            <span className="text-xs text-indigo-200/75">
              Nadie puede fingir ser la fundación ni aprobarse sus propios paquetes
            </span>
          </div>

          <div className="grid md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-black/30 border border-pink-500/30 space-y-1">
              <span className="font-bold text-pink-300">1. Billetera Donante (Aporta)</span>
              <p className="font-mono text-[11px] text-indigo-200/80">
                {roles ? `${roles.donante.publicKey().slice(0, 10)}...${roles.donante.publicKey().slice(-8)}` : "Sin activar"}
              </p>
              <p className="font-extrabold text-emerald-300 text-sm">
                {roles ? formatCop(xlmToCop(saldos.donante)) : "$0 COP"}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-black/30 border border-amber-400/30 space-y-1">
              <span className="font-bold text-amber-300">2. Billetera Auditor (Verifica)</span>
              <p className="font-mono text-[11px] text-indigo-200/80">
                {roles ? `${roles.auditor.publicKey().slice(0, 10)}...${roles.auditor.publicKey().slice(-8)}` : "Sin activar"}
              </p>
              <p className="text-indigo-200/80">Única autorizada para firmar actas</p>
            </div>

            <div className="p-4 rounded-2xl bg-black/30 border border-emerald-400/30 space-y-1">
              <span className="font-bold text-emerald-300">3. Billetera Fundación (Recibe)</span>
              <p className="font-mono text-[11px] text-indigo-200/80">
                {roles ? `${roles.fundacion.publicKey().slice(0, 10)}...${roles.fundacion.publicKey().slice(-8)}` : "Sin activar"}
              </p>
              <p className="font-extrabold text-emerald-300 text-sm">
                {roles ? formatCop(xlmToCop(saldos.fundacion)) : "$0 COP"}
              </p>
            </div>
          </div>
        </section>

        {/* Menú de 4 Vistas Separadas por Rol */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-2.5 rounded-2xl bg-black/35 border border-white/15">
          <button
            onClick={() => setVista("donante")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              vista === "donante"
                ? "bg-gradient-to-r from-pink-500 to-orange-400 text-white shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <HandHeart className="w-4 h-4" />
            1. Donante · Aportar
          </button>

          <button
            onClick={() => setVista("auditor")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              vista === "auditor"
                ? "bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <UserCheck className="w-4 h-4" />
            2. Auditor · Verificar
          </button>

          <button
            onClick={() => setVista("fundacion")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              vista === "fundacion"
                ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-zinc-950 shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <Building2 className="w-4 h-4" />
            3. Fundación · Cobrar
          </button>

          <button
            onClick={() => setVista("historial")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              vista === "historial"
                ? "bg-gradient-to-r from-emerald-400 to-teal-400 text-zinc-950 shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <Table className="w-4 h-4" />
            4. Historial y Excel ({historial.length})
          </button>
        </div>

        {/* Alertas */}
        {msg && <div className="p-5 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-sm font-semibold">{msg}</div>}
        {error && <div className="p-5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-sm">{error}</div>}

        {/* ========================================================= */}
        {/* VISTA 1: DONANTE                                          */}
        {/* ========================================================= */}
        {vista === "donante" && (
          <div className="space-y-8">
            <form onSubmit={crearDonacion} className="p-8 md:p-10 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-8 shadow-2xl">
              <div className="border-b border-white/10 pb-5">
                <h2 className="text-2xl font-black">Patrocinar paquetes completos para los niños</h2>
                <p className="text-sm text-indigo-200/80 mt-1.5">
                  Tu aporte queda custodiado en el contrato. La fundación no puede tocar un solo peso hasta que el auditor valide la entrega.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                {KITS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setKitSel(k)}
                    className={`p-6 rounded-2xl border text-left transition flex flex-col justify-between space-y-4 cursor-pointer ${
                      kitSel.id === k.id
                        ? "bg-white/15 border-cyan-400 ring-2 ring-cyan-400/40 shadow-lg"
                        : "bg-black/25 border-white/10 hover:bg-white/10"
                    }`}
                  >
                    <div>
                      <span className={`inline-block px-3 py-1 rounded-lg bg-gradient-to-r ${k.color} text-xs font-extrabold mb-3`}>
                        {formatCop(k.costoCop)} / niño
                      </span>
                      <h3 className="font-bold text-lg">{k.nombre}</h3>
                      <ul className="mt-3 space-y-1.5 text-xs text-indigo-100/85">
                        {k.items.map((it, i) => <li key={i}>• {it}</li>)}
                      </ul>
                    </div>
                    <span className="text-xs font-bold text-cyan-300 pt-2">
                      {kitSel.id === k.id ? "✓ Paquete seleccionado" : "Seleccionar este paquete"}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-indigo-100">Nombre del Donante</label>
                  <input type="text" value={donanteNombre} onChange={(e) => setDonanteNombre(e.target.value)} required className="w-full px-4 py-3.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-indigo-100">Campaña Social</label>
                  <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} required className="w-full px-4 py-3.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
                </div>
              </div>

              <div className="p-6 md:p-8 rounded-2xl bg-black/30 border border-white/15 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-base font-bold flex items-center gap-2">
                    <Users className="w-5 h-5 text-cyan-300" /> ¿Cuántos niños vas a apoyar?
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {["10", "20", "50", "100"].map((c) => (
                      <button key={c} type="button" onClick={() => setNinos(c)} className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer">
                        {c} niños
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="p-5 rounded-xl bg-white/10 border border-white/15 flex flex-col justify-between space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-indigo-200">Paquetes (1 por niño):</span>
                      <input type="number" min="1" value={ninos} onChange={(e) => setNinos(e.target.value)} required className="w-28 px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-right font-extrabold text-base" />
                    </div>
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                      <span className="text-sm font-bold">Total a aportar en COP:</span>
                      <span className="text-2xl font-black text-emerald-300">{formatCop(totalCop)}</span>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl bg-gradient-to-r from-indigo-950 to-cyan-950 border border-cyan-400/30 flex flex-col justify-between space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-cyan-200 font-semibold">Equivalente en Stellar:</span>
                      <span className="text-xl font-black text-cyan-300">{totalXlm.toFixed(2)} XLM</span>
                    </div>
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                      <span className="text-sm text-indigo-200">Equivalente en Dólares:</span>
                      <span className="text-base font-extrabold text-emerald-300">≈ ${totalUsd.toFixed(2)} USD</span>
                    </div>
                  </div>
                </div>
              </div>

              {!roles && (
                <div className="p-4 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Haz clic en <strong>&quot;1. Activar 3 Billeteras de Seguridad&quot;</strong> arriba a la derecha para iniciar.
                </div>
              )}

              <button type="submit" disabled={loading || !roles} className="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 hover:brightness-110 disabled:opacity-40 font-extrabold text-base inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer">
                Aportar {formatCop(totalCop)} para {ninosNum} Niños <ArrowRight className="w-5 h-5" />
              </button>
            </form>

            {donacionConfirmada && (
              <section className="p-8 rounded-3xl bg-emerald-500/15 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-300 shrink-0" />
                  <div>
                    <h3 className="text-lg font-black">¡Aporte custodiado en el smart contract!</h3>
                    <p className="text-xs text-emerald-100/85 mt-0.5">
                      Tus {formatCop(donacionConfirmada.cop)} quedaron bloqueados. Ahora el <strong>Auditor</strong> debe verificar la entrega de los {donacionConfirmada.ninos} paquetes.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`https://stellar.expert/explorer/testnet/tx/${donacionConfirmada.hash}`} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-xl bg-white/15 font-bold text-xs inline-flex items-center gap-1.5">
                    Ver en Stellar <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button onClick={() => setVista("auditor")} className="px-4 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-extrabold text-xs cursor-pointer">
                    Ir a Vista Auditor →
                  </button>
                </div>
              </section>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VISTA 2: AUDITOR VERIFICADOR (ÚNICO QUE VALIDA ENTREGAS)  */}
        {/* ========================================================= */}
        {vista === "auditor" && (
          <div className="space-y-8">
            {activa && estado ? (
              <section className="p-8 md:p-10 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-8 shadow-2xl">
                <div className="border-b border-white/10 pb-5">
                  <span className="text-xs font-extrabold uppercase text-amber-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Panel Exclusivo del Verificador Comunitario / Auditor
                  </span>
                  <h2 className="text-2xl font-black mt-1">{estado.titulo}</h2>
                  <p className="text-xs text-indigo-200/80 mt-1">
                    La fundación <strong>no puede</strong> auto-aprobarse. Solo tu firma criptográfica de auditor desbloquea el progreso.
                  </p>
                </div>

                {!mismaSesion && (
                  <div className="p-4 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-xs">
                    Esta campaña en el contrato pertenece a una sesión anterior. Ve a <strong>&quot;1. Donante · Aportar&quot;</strong> y crea una donación con tus 3 billeteras activas.
                  </div>
                )}

                <div className="p-6 rounded-2xl bg-black/30 border border-white/10 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span>Paquetes verificados: <strong>{estado.avanceActual}</strong> de <strong>{estado.metaObjetivo} paquetes</strong> ({estado.avanceActual} niños)</span>
                    <span className="font-extrabold text-amber-300">{pct}% verificado</span>
                  </div>
                  <div className="w-full h-4 bg-black/50 rounded-full overflow-hidden p-0.5">
                    <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {!estado.liberado && paquetesFaltantes > 0 ? (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-indigo-100">
                        Código de Acta o Evidencia Física de Entrega (Obligatorio):
                      </label>
                      <input
                        type="text"
                        value={evidenciaActa}
                        onChange={(e) => setEvidenciaActa(e.target.value)}
                        placeholder="Ej. ACTA-01 · Planilla firmada por padres"
                        className="w-full px-4 py-3.5 rounded-xl bg-black/35 border border-white/15 text-sm"
                      />
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min="1"
                          max={paquetesFaltantes}
                          value={paquetesInput}
                          onChange={(e) => setPaquetesInput(e.target.value)}
                          className="w-full px-4 py-3.5 rounded-xl bg-black/40 border border-white/15 text-sm font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => registrarEntregasComoAuditor(parseInt(paquetesInput, 10) || 1)}
                          disabled={loading || !mismaSesion}
                          className="px-5 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 font-bold text-xs whitespace-nowrap cursor-pointer"
                        >
                          Validar {Math.min(Math.max(1, parseInt(paquetesInput, 10) || 1), paquetesFaltantes)} paquetes
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => registrarEntregasComoAuditor(paquetesFaltantes)}
                        disabled={loading || !mismaSesion}
                        className="py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 disabled:opacity-40 text-zinc-950 font-extrabold text-xs cursor-pointer"
                      >
                        Firmar Acta Completa ({paquetesFaltantes} paquetes restantes)
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-4">
                    <span className="text-sm font-bold text-emerald-200">
                      ✓ El 100% de los paquetes ({estado.metaObjetivo} niños) ya fueron verificados en blockchain.
                    </span>
                    <button onClick={() => setVista("fundacion")} className="px-4 py-2.5 rounded-xl bg-cyan-400 text-zinc-950 font-extrabold text-xs cursor-pointer">
                      Ir a Vista Fundación para Desembolso →
                    </button>
                  </div>
                )}
              </section>
            ) : (
              <div className="p-10 rounded-3xl bg-white/[0.06] border border-dashed border-white/20 text-center space-y-3">
                <p className="font-bold text-lg">No hay entregas pendientes por auditar</p>
                <button onClick={() => setVista("donante")} className="px-5 py-3 rounded-xl bg-pink-500 font-bold text-xs cursor-pointer">Ir a Vista Donante</button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VISTA 3: FUNDACIÓN (COBRO PROTEGIDO)                      */}
        {/* ========================================================= */}
        {vista === "fundacion" && (
          <div className="space-y-8">
            <section className="p-8 md:p-10 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-6 shadow-2xl">
              <div className="border-b border-white/10 pb-4">
                <h2 className="text-2xl font-black flex items-center gap-2.5">
                  <Landmark className="w-6 h-6 text-emerald-300" />
                  Cuenta receptora de la fundación
                </h2>
                <p className="text-sm text-indigo-200/80 mt-1">
                  El contrato solo envía los fondos a la billetera registrada de la fundación cuando el Auditor firma el 100%.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-indigo-100">Nombre de la Fundación</label>
                  <input type="text" value={nombreFundacion} onChange={(e) => setNombreFundacion(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/15 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-indigo-100">Canal de Retiro en Colombia</label>
                  <select value={metodoRecepcion} onChange={(e) => setMetodoRecepcion(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-[#16123b] border border-white/15 text-sm text-white">
                    <option value="Billetera Digital Stellar + Retiro a Bancolombia / Nequi">Billetera Stellar → Bancolombia / Nequi</option>
                    <option value="Billetera Digital Stellar + Retiro a Daviplata">Billetera Stellar → Daviplata</option>
                    <option value="Cuenta Corriente Institucional">Cuenta Corriente Institucional</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-indigo-100">Cuenta Bancaria / Celular</label>
                  <input type="text" value={cuentaRecepcion} onChange={(e) => setCuentaRecepcion(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/15 text-sm" />
                </div>
              </div>
            </section>

            {activa && estado ? (
              <section className="p-8 md:p-10 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-6 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                  <div>
                    <span className={`text-xs font-bold uppercase flex items-center gap-1.5 ${estado.liberado ? "text-emerald-300" : "text-amber-300"}`}>
                      <Award className="w-4 h-4" />
                      {estado.liberado ? "DESEMBOLSO COMPLETADO" : "ESPERANDO VALIDACIÓN DEL AUDITOR"}
                    </span>
                    <h3 className="text-2xl font-black mt-1">{estado.titulo}</h3>
                  </div>

                  <div className="px-5 py-3.5 rounded-2xl bg-black/40 border border-white/15">
                    <p className="text-xs text-indigo-200">Fondos asignados a la fundación:</p>
                    <p className="text-2xl font-black text-emerald-300">{formatCop(xlmToCop(estado.montoRetenidoXlm))}</p>
                  </div>
                </div>

                {!estado.liberado ? (
                  <div className="space-y-4">
                    <p className="text-sm text-indigo-100/85">
                      Progreso aprobado por el auditor: <strong>{estado.avanceActual} de {estado.metaObjetivo} paquetes</strong> ({pct}%).
                    </p>
                    <button
                      type="button"
                      onClick={cobrarComoFundacion}
                      disabled={loading || estado.avanceActual < estado.metaObjetivo || !mismaSesion}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 disabled:opacity-35 text-zinc-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {paquetesFaltantes === 0
                        ? `Retirar ${formatCop(xlmToCop(estado.montoRetenidoXlm))} a ${nombreFundacion}`
                        : `Bloqueado: Faltan ${paquetesFaltantes} paquetes por validar por el Auditor`}
                    </button>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h4 className="font-black text-base text-white">¡Fondos recibidos en la billetera de {nombreFundacion}!</h4>
                      <p className="text-xs text-emerald-100/85 mt-1">Saldo actualizado arriba en la tarjeta &quot;3. Billetera Fundación&quot;.</p>
                    </div>
                    <div className="flex gap-3">
                      <button onClick={() => setVista("historial")} className="px-4 py-3 rounded-xl bg-white/15 font-bold text-xs cursor-pointer">Ver Certificado y Excel</button>
                      <button onClick={() => { setOcultarActual(true); setDiploma(null); setDonacionConfirmada(null); setVista("donante"); }} className="px-4 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-pink-500 text-zinc-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer">
                        <PlusCircle className="w-4 h-4" /> Nueva Campaña
                      </button>
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <div className="p-10 rounded-3xl bg-white/[0.06] border border-dashed border-white/20 text-center space-y-3">
                <p className="font-bold text-lg">No hay desembolsos activos</p>
                <button onClick={() => setVista("donante")} className="px-5 py-3 rounded-xl bg-pink-500 font-bold text-xs cursor-pointer">Ir a Vista Donante</button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VISTA 4: HISTORIAL Y EXCEL                                */}
        {/* ========================================================= */}
        {vista === "historial" && (
          <div className="space-y-8">
            {diploma && (
              <section id="diploma-imprimible" className="p-8 md:p-10 rounded-3xl bg-gradient-to-br from-emerald-950 via-indigo-950 to-purple-950 border-2 border-emerald-400/60 space-y-6 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
                  <div className="flex items-center gap-3.5">
                    <FileBadge2 className="w-8 h-8 text-emerald-300" />
                    <div>
                      <h3 className="font-black text-lg">CERTIFICADO OFICIAL DE IMPACTO SOCIAL CUMPLIDO ({diploma.id})</h3>
                      <p className="text-xs text-emerald-300 mt-0.5">Fecha: {diploma.fecha} · {diploma.fundacionNombre}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 no-print">
                    <button onClick={() => window.print()} className="px-4 py-2.5 rounded-xl bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"><Printer className="w-4 h-4" /> Imprimir / PDF</button>
                    <button onClick={() => setDiploma(null)} className="px-3.5 py-2.5 rounded-xl bg-black/40 text-xs cursor-pointer">Cerrar</button>
                  </div>
                </div>
                <div className="grid sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Programa:</span><p className="font-bold text-sm mt-1">{diploma.programa}</p></div>
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Donante:</span><p className="font-bold text-cyan-200 text-sm mt-1">{diploma.donante}</p></div>
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Impacto:</span><p className="font-bold text-amber-300 text-sm mt-1">{diploma.kits} niños beneficiados</p></div>
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Desembolso:</span><p className="font-bold text-emerald-300 text-sm mt-1">{formatCop(diploma.montoCop)} (≈ ${diploma.montoUsd} USD)</p></div>
                </div>
              </section>
            )}

            <section className="p-8 md:p-10 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-6 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black flex items-center gap-2.5"><Table className="w-6 h-6 text-emerald-300" /> Registro Histórico y Exportación a Excel</h2>
                  <p className="text-sm text-indigo-200/80 mt-1">Descarga el archivo Excel con tabla organizada, colores y totales automáticos</p>
                </div>
                <button onClick={() => descargarExcelFormateado(historial)} className="px-5 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs inline-flex items-center gap-2 shadow-lg cursor-pointer">
                  <Download className="w-4 h-4" /> Descargar Excel Organizado (.xls)
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/15 bg-black/30">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 bg-white/5 text-indigo-200 uppercase text-[11px]">
                      <th className="py-4 px-4">ID</th>
                      <th className="py-4 px-4">Fecha</th>
                      <th className="py-4 px-4">Paquete</th>
                      <th className="py-4 px-4">Programa</th>
                      <th className="py-4 px-4 text-center">Niños</th>
                      <th className="py-4 px-4">Monto</th>
                      <th className="py-4 px-4">Destino Pago</th>
                      <th className="py-4 px-4 text-right">Certificado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {historial.map((r) => (
                      <tr key={r.id} className="hover:bg-white/[0.04]">
                        <td className="py-4 px-4 font-mono font-bold text-cyan-300">{r.id}</td>
                        <td className="py-4 px-4 whitespace-nowrap"><Calendar className="w-3.5 h-3.5 inline mr-1.5 text-indigo-300" />{r.fecha}</td>
                        <td className="py-4 px-4 font-semibold">{r.categoria}</td>
                        <td className="py-4 px-4">{r.programa}</td>
                        <td className="py-4 px-4 text-center"><span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 font-bold">{r.kits} niños</span></td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-bold text-emerald-300">{formatCop(r.montoCop)}</div>
                          <div className="text-[11px] text-indigo-200/70">≈ ${r.montoUsd} USD</div>
                        </td>
                        <td className="py-4 px-4 text-indigo-100/85">{r.destinoPago}</td>
                        <td className="py-4 px-4 text-right space-x-2 whitespace-nowrap">
                          <button onClick={() => setDiploma(r)} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-bold inline-flex items-center gap-1 cursor-pointer">
                            <FileBadge2 className="w-3.5 h-3.5 text-amber-300" /> Ver
                          </button>
                          {r.txHash !== "sample-001" && (
                            <a href={`https://stellar.expert/explorer/testnet/tx/${r.txHash}`} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-200 inline-flex items-center gap-1">
                              Red <ExternalLink className="w-3 h-3" />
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
        )}
      </div>
    </main>
  );
}
