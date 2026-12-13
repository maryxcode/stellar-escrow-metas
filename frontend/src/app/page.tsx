"use client";

import React, { useState, useEffect, useCallback } from "react";
import { isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  HeartHandshake, CheckCircle2, Lock, Unlock, RefreshCw, ExternalLink,
  Wallet, Sparkles, ArrowRight, Coins, Award, FileBadge2, Printer,
  PackageCheck, PlusCircle, Download, Table, Users, CheckSquare, Calendar,
} from "lucide-react";
import {
  CONTRACT_ID, XLM_SAC, RPC_URL, KITS, RegistroExcel,
  copToXlm, xlmToCop, copToUsd, formatCop,
} from "./datos";

const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

interface CampanaEstado {
  titulo: string;
  montoRetenidoXlm: number;
  metaObjetivo: number;
  avanceActual: number;
  liberado: boolean;
}

export default function Home() {
  const [wallet, setWallet] = useState("");
  const [balanceXlm, setBalanceXlm] = useState<number | null>(null);
  const [demoKp, setDemoKp] = useState<StellarSdk.Keypair | null>(null);
  const [estado, setEstado] = useState<CampanaEstado | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [ocultarActual, setOcultarActual] = useState(false);

  const [kitSel, setKitSel] = useState(KITS[0]);
  const [ninos, setNinos] = useState("20");
  const [donante, setDonante] = useState("Aliado Solidario Colombia");
  const [titulo, setTitulo] = useState("Entrega Mensual Hogares Infantiles");
  const [incremento, setIncremento] = useState("10");
  const [diploma, setDiploma] = useState<RegistroExcel | null>(null);

  const [historial, setHistorial] = useState<RegistroExcel[]>([
    {
      id: "META-001",
      fecha: "10/12/2026",
      categoria: "Kit de Aseo Personal",
      programa: "Jornada Higiene Patio Bonito",
      donante: "Fundacion Corazon Abierto",
      kits: 45,
      montoCop: 675000,
      montoXlm: 1350,
      montoUsd: 155.17,
      estado: "100% Cumplida y Entregada",
      txHash: "sample-001",
    },
  ]);

  const server = new StellarSdk.rpc.Server(RPC_URL);
  const ninosNum = Math.max(1, parseInt(ninos, 10) || 1);
  const totalCop = ninosNum * kitSel.costoCop;
  const totalXlm = copToXlm(totalCop);
  const totalUsd = copToUsd(totalCop);

  const cargarSaldo = useCallback(async (addr: string) => {
    try {
      const h = new StellarSdk.Horizon.Server("https://horizon-testnet.stellar.org");
      const acc = await h.loadAccount(addr);
      const nat = acc.balances.find((b) => b.asset_type === "native");
      if (nat) setBalanceXlm(Number(nat.balance));
    } catch { /* ignore */ }
  }, []);

  const activarCuentaRapida = async () => {
    setLoading(true);
    setMsg("Activando cuenta con $5.000.000 COP de saldo...");
    setError("");
    try {
      const kp = StellarSdk.Keypair.random();
      const pub = kp.publicKey();
      const res = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(pub)}`);
      if (!res.ok) throw new Error("Error conectando con Friendbot.");
      setDemoKp(kp);
      setWallet(pub);
      await cargarSaldo(pub);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error activando cuenta");
    } finally {
      setLoading(false);
      setMsg("");
    }
  };

  const conectarFreighter = async () => {
    setError("");
    try {
      const conn = await isConnected();
      if (!conn.isConnected) {
        setError("Usa '1. Activar Cuenta Rapida' para probar sin extension.");
        return;
      }
      const acc = await requestAccess();
      if (acc.error) return setError(acc.error);
      setDemoKp(null);
      setWallet(acc.address);
      cargarSaldo(acc.address);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error con Freighter");
    }
  };

  const leerContrato = useCallback(async () => {
    try {
      const addr = wallet || "GD23PST56Y3QAXKSKWH4AI7I2HAIDT5TV6KHDBA7T2SPHFAYC6BM5XOY";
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
          montoRetenidoXlm: Number(raw.monto_retenido) / 10_000_000,
          metaObjetivo: Number(raw.meta_objetivo),
          avanceActual: Number(raw.avance_actual),
          liberado: Boolean(raw.liberado),
        });
      }
    } catch { /* sin meta activa */ }
  }, [wallet]);

  useEffect(() => { leerContrato(); }, [leerContrato]);

  const enviarTx = async (op: StellarSdk.xdr.Operation, texto: string): Promise<string | null> => {
    if (!wallet) {
      setError("Haz clic primero en '1. Activar Cuenta Rapida' arriba.");
      return null;
    }
    setLoading(true);
    setMsg(texto);
    setError("");
    try {
      const account = await server.getAccount(wallet);
      const rawTx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      }).addOperation(op).setTimeout(60).build();

      const prep = await server.prepareTransaction(rawTx);
      let signedTx: StellarSdk.Transaction;
      if (demoKp) {
        prep.sign(demoKp);
        signedTx = prep;
      } else {
        const s = await signTransaction(prep.toXDR(), { networkPassphrase: NETWORK_PASSPHRASE });
        if (s.error) throw new Error(s.error);
        signedTx = StellarSdk.TransactionBuilder.fromXDR(s.signedTxXdr, NETWORK_PASSPHRASE) as StellarSdk.Transaction;
      }

      const sent = await server.sendTransaction(signedTx);
      if (sent.status === "ERROR") throw new Error("Transaccion rechazada.");
      let st = await server.getTransaction(sent.hash);
      while (st.status === "NOT_FOUND") {
        await new Promise((r) => setTimeout(r, 1500));
        st = await server.getTransaction(sent.hash);
      }
      if (st.status !== "SUCCESS") throw new Error("Fallo en contrato.");

      await leerContrato();
      await cargarSaldo(wallet);
      return sent.hash;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error en operacion");
      return null;
    } finally {
      setLoading(false);
      setMsg("");
    }
  };

  const crearMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setOcultarActual(false);
    const c = new StellarSdk.Contract(CONTRACT_ID);
    const stroops = BigInt(Math.round(totalXlm * 10_000_000));
    const op = c.call(
      "crear_donacion",
      StellarSdk.nativeToScVal(`${kitSel.nombre}: ${titulo}`, { type: "string" }),
      StellarSdk.nativeToScVal(wallet, { type: "address" }),
      StellarSdk.nativeToScVal(wallet, { type: "address" }),
      StellarSdk.nativeToScVal(wallet, { type: "address" }),
      StellarSdk.nativeToScVal(XLM_SAC, { type: "address" }),
      StellarSdk.nativeToScVal(stroops, { type: "i128" }),
      StellarSdk.nativeToScVal(ninosNum, { type: "u32" })
    );
    await enviarTx(op, `Creando meta para ${ninosNum} ninos (${formatCop(totalCop)})...`);
  };

  const registrarAvance = async (cant?: number) => {
    const val = cant ?? parseInt(incremento, 10);
    const c = new StellarSdk.Contract(CONTRACT_ID);
    const op = c.call("registrar_avance", StellarSdk.nativeToScVal(val, { type: "u32" }));
    await enviarTx(op, `Confirmando ${val} kits completos entregados...`);
  };

  const cobrarMeta = async () => {
    const c = new StellarSdk.Contract(CONTRACT_ID);
    const hash = await enviarTx(c.call("liberar_fondos"), "Transfiriendo fondos a la fundacion...");
    if (hash && estado) {
      const copFinal = xlmToCop(estado.montoRetenidoXlm);
      const nuevo: RegistroExcel = {
        id: `META-00${historial.length + 1}`,
        fecha: new Date().toLocaleDateString("es-CO"),
        categoria: kitSel.nombre,
        programa: estado.titulo,
        donante,
        kits: estado.metaObjetivo,
        montoCop: copFinal,
        montoXlm: Number(estado.montoRetenidoXlm.toFixed(2)),
        montoUsd: Number(copToUsd(copFinal).toFixed(2)),
        estado: "100% Cumplida y Entregada",
        txHash: hash,
      };
      setHistorial((prev) => [nuevo, ...prev]);
      setDiploma(nuevo);
    }
  };

  const exportarExcel = () => {
    const headers = ["ID", "Fecha", "Categoria", "Programa", "Donante", "Kits", "COP", "XLM", "USD", "Estado"];
    const rows = historial.map((r) => [
      r.id, r.fecha, `"${r.categoria}"`, `"${r.programa}"`, `"${r.donante}"`,
      r.kits, r.montoCop, r.montoXlm, r.montoUsd, `"${r.estado}"`,
    ]);
    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    a.download = "control_kits_fundacion.csv";
    a.click();
  };

  const pct = estado && estado.metaObjetivo > 0
    ? Math.min(100, Math.round((estado.avanceActual / estado.metaObjetivo) * 100))
    : 0;
  const activa = estado !== null && !ocultarActual;

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#1a1446] to-[#0d2b2a] text-white">
      {/* Header ancho completo */}
      <nav className="border-b border-white/10 bg-white/[0.04] backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-lg">
              <HeartHandshake className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-black text-xl bg-gradient-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent">
                RAIZ · Gestion de Metas y Kits para Fundaciones
              </h1>
              <p className="text-xs text-indigo-200/80">
                Compras completas por nino, fondos asegurados y control tipo Excel
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {wallet && balanceXlm !== null && (
              <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15">
                <p className="text-[10px] uppercase text-cyan-200">Saldo Fundacion</p>
                <p className="text-sm font-extrabold text-emerald-300">
                  {formatCop(xlmToCop(balanceXlm))}{" "}
                  <span className="text-xs font-normal text-indigo-200">
                    ({balanceXlm.toFixed(0)} XLM · ≈ ${copToUsd(xlmToCop(balanceXlm)).toFixed(0)} USD)
                  </span>
                </p>
              </div>
            )}
            <button
              onClick={activarCuentaRapida}
              disabled={loading}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-pink-500 text-zinc-950 font-extrabold text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {demoKp ? "Cuenta Activa ✓" : "1. Activar Cuenta Rapida"}
            </button>
            <button
              onClick={conectarFreighter}
              className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-cyan-300" /> Freighter
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-8 space-y-8">
        {msg && <div className="p-4 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-sm font-semibold">{msg}</div>}
        {error && <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-sm">{error}</div>}

        {/* Meta Activa */}
        {activa && estado && (
          <section className="p-6 md:p-8 rounded-3xl bg-white/[0.09] backdrop-blur-2xl border border-white/20 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase text-amber-300 flex items-center gap-1">
                  <Award className="w-4 h-4" /> Meta en Curso
                </span>
                <h2 className="text-2xl md:text-3xl font-black mt-1">{estado.titulo}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="px-5 py-3 rounded-2xl bg-black/40 border border-white/15">
                  <p className="text-xs text-indigo-200 flex items-center gap-1"><Coins className="w-3.5 h-3.5 text-amber-300" /> Presupuesto Asegurado</p>
                  <p className="text-2xl font-black text-emerald-300">{formatCop(xlmToCop(estado.montoRetenidoXlm))}</p>
                  <p className="text-xs text-indigo-200/75">{estado.montoRetenidoXlm.toFixed(1)} XLM · ≈ ${copToUsd(xlmToCop(estado.montoRetenidoXlm)).toFixed(2)} USD</p>
                </div>

                <div className={`px-4 py-3 rounded-2xl border font-extrabold text-xs flex items-center gap-2 ${estado.liberado ? "bg-emerald-400/25 border-emerald-300/50 text-emerald-200" : "bg-amber-400/20 border-amber-300/40 text-amber-200"}`}>
                  {estado.liberado ? <><Unlock className="w-4 h-4" /> 100% CUMPLIDA Y COBRADA</> : <><Lock className="w-4 h-4" /> PROTEGIDO EN GARANTIA</>}
                </div>

                <button onClick={leerContrato} className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 cursor-pointer"><RefreshCw className="w-4 h-4" /></button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Kits completos entregados: <strong>{estado.avanceActual}</strong> de <strong>{estado.metaObjetivo}</strong></span>
                <span className="font-extrabold text-emerald-300">{pct}%</span>
              </div>
              <div className="w-full h-4 bg-black/50 rounded-full overflow-hidden p-0.5">
                <div className="h-full rounded-full bg-gradient-to-r from-pink-500 via-amber-400 to-emerald-400 transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
            </div>

            {estado.liberado && (
              <div className="p-5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-emerald-300" />
                  <div>
                    <h4 className="font-black text-sm">¡Meta cumplida al 100% y dinero recibido!</h4>
                    <p className="text-xs text-emerald-100/80">Ya quedo archivada en tu historial de abajo con su diploma y fecha.</p>
                  </div>
                </div>
                <button
                  onClick={() => { setOcultarActual(true); setDiploma(null); setTitulo(""); }}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-pink-500 text-zinc-950 font-black text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" /> Finalizar y Crear Nueva Meta
                </button>
              </div>
            )}
          </section>
        )}

        {/* 2 Columnas Amplias */}
        <div className="grid xl:grid-cols-12 gap-8">
          {/* Izquierda: Planificador de Kits */}
          <form onSubmit={crearMeta} className="xl:col-span-7 p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2"><PackageCheck className="w-5 h-5 text-pink-400" /> 1. Armar Meta por Tipo de Kit</h3>
                <p className="text-xs text-indigo-200/80">Garantiza que cada nino reciba su paquete completo y equivalente</p>
              </div>
              <span className="text-xs px-3 py-1 rounded-full bg-pink-500/20 text-pink-200 font-bold">Paso 1</span>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              {KITS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKitSel(k)}
                  className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between space-y-2 cursor-pointer ${kitSel.id === k.id ? "bg-white/15 border-cyan-400 ring-2 ring-cyan-400/40" : "bg-black/25 border-white/10 hover:bg-white/10"}`}
                >
                  <div>
                    <span className={`inline-block px-2.5 py-0.5 rounded-lg bg-gradient-to-r ${k.color} text-[11px] font-extrabold mb-1.5`}>
                      {formatCop(k.costoCop)} / nino
                    </span>
                    <h4 className="font-bold text-sm">{k.nombre}</h4>
                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-indigo-100/80">
                      {k.items.map((it, i) => <li key={i}>• {it}</li>)}
                    </ul>
                  </div>
                  <span className="text-[11px] font-bold text-cyan-300">{kitSel.id === k.id ? "✓ Seleccionado" : "Elegir"}</span>
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1">Nombre del Donante</label>
                <input type="text" value={donante} onChange={(e) => setDonante(e.target.value)} required className="w-full px-4 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1">Nombre del Programa / Como se cumple</label>
                <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Entrega sabado sede norte" required className="w-full px-4 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
              </div>
            </div>

            {/* COP y cambio a XLM/USD LADO A LADO */}
            <div className="p-4 rounded-2xl bg-black/30 border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold flex items-center gap-1.5"><Users className="w-4 h-4 text-cyan-300" /> Cantidad de ninos a cubrir:</span>
                <div className="flex gap-1.5">
                  {["10", "20", "50", "100"].map((c) => (
                    <button key={c} type="button" onClick={() => setNinos(c)} className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer">{c} ninos</button>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-white/10 border border-white/15 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-indigo-200">Ninos (kits):</span>
                    <input type="number" min="1" value={ninos} onChange={(e) => setNinos(e.target.value)} required className="w-24 px-3 py-1 rounded-lg bg-black/40 border border-white/20 text-right font-extrabold text-sm" />
                  </div>
                  <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs font-bold">Aporte en COP:</span>
                    <span className="text-xl font-black text-emerald-300">{formatCop(totalCop)}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-950 to-cyan-950 border border-cyan-400/30 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-cyan-200 font-semibold">Cambio a Stellar:</span>
                    <span className="text-lg font-black text-cyan-300">{totalXlm.toFixed(2)} XLM</span>
                  </div>
                  <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs text-indigo-200">Cambio a Dolares:</span>
                    <span className="text-sm font-extrabold text-emerald-300">≈ ${totalUsd.toFixed(2)} USD</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between text-[11px] text-indigo-200/80 pt-1 border-t border-white/10">
                <span>1 {kitSel.nombre} = {formatCop(kitSel.costoCop)}</span>
                <span>Tasa: 1 XLM = $500 COP · 1 USD ≈ $4.350 COP</span>
              </div>
            </div>

            <button type="submit" disabled={loading || !wallet} className="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 hover:brightness-110 disabled:opacity-40 font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer">
              Asegurar {formatCop(totalCop)} para {ninosNum} Kits <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Derecha: Cumplimiento y Cobro */}
          <div className="xl:col-span-5 p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 flex flex-col justify-between space-y-6 shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-xl font-black flex items-center gap-2"><CheckSquare className="w-5 h-5 text-cyan-300" /> 2. Entregas y Cobro</h3>
                  <p className="text-xs text-indigo-200/80">Confirma kits completos entregados y cobra al 100%</p>
                </div>
                <span className="text-xs px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-200 font-bold">Paso 2 y 3</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => registrarAvance(estado ? Math.max(1, Math.round(estado.metaObjetivo * 0.5)) : 10)}
                  disabled={loading || !activa || estado?.liberado}
                  className="py-3.5 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 disabled:opacity-40 font-bold text-xs cursor-pointer"
                >
                  + Entregue el 50%
                </button>
                <button
                  type="button"
                  onClick={() => registrarAvance(estado ? Math.max(1, estado.metaObjetivo - estado.avanceActual) : 20)}
                  disabled={loading || !activa || estado?.liberado}
                  className="py-3.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 disabled:opacity-40 text-zinc-950 font-extrabold text-xs cursor-pointer"
                >
                  ✓ Complete el 100%
                </button>
              </div>

              <div>
                <label className="block text-xs text-indigo-200 mb-1">O suma kits entregados hoy:</label>
                <div className="flex gap-2">
                  <input type="number" min="1" value={incremento} onChange={(e) => setIncremento(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
                  <button type="button" onClick={() => registrarAvance()} disabled={loading || !activa || estado?.liberado} className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 font-bold text-xs cursor-pointer">
                    Sumar
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-black/35 border border-white/15 space-y-3">
              <div className="flex justify-between text-xs">
                <span className="text-indigo-200">Estado de cobro:</span>
                <span className={activa && estado && estado.avanceActual >= estado.metaObjetivo ? "text-emerald-300 font-bold" : "text-amber-300"}>
                  {activa && estado && estado.avanceActual >= estado.metaObjetivo ? "¡Listo para recibir dinero!" : "Completa el 100% primero"}
                </span>
              </div>
              <button
                type="button"
                onClick={cobrarMeta}
                disabled={loading || !activa || !estado || estado.liberado || estado.avanceActual < estado.metaObjetivo}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 disabled:opacity-35 text-zinc-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                {activa && estado ? `Recibir ${formatCop(xlmToCop(estado.montoRetenidoXlm))} Ahora` : "Recibir Dinero"}
              </button>
            </div>
          </div>
        </div>

        {/* Diploma */}
        {diploma && (
          <section className="p-6 rounded-3xl bg-gradient-to-br from-emerald-950 via-indigo-950 to-purple-950 border-2 border-emerald-400/60 space-y-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
              <div className="flex items-center gap-3">
                <FileBadge2 className="w-7 h-7 text-emerald-300" />
                <div>
                  <h4 className="font-black text-base">DIPLOMA OFICIAL DE META CUMPLIDA ({diploma.id})</h4>
                  <p className="text-xs text-emerald-300">Fecha: {diploma.fecha} · 100% verificado</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"><Printer className="w-4 h-4" /> Imprimir / PDF</button>
                <button onClick={() => setDiploma(null)} className="px-3 py-2 rounded-xl bg-black/40 text-xs cursor-pointer">Cerrar</button>
              </div>
            </div>
            <div className="grid sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-black/35"><span className="text-indigo-200/70">Programa:</span><p className="font-bold text-sm mt-0.5">{diploma.programa}</p></div>
              <div className="p-3 rounded-xl bg-black/35"><span className="text-indigo-200/70">Donante:</span><p className="font-bold text-cyan-200 text-sm mt-0.5">{diploma.donante}</p></div>
              <div className="p-3 rounded-xl bg-black/35"><span className="text-indigo-200/70">Impacto:</span><p className="font-bold text-amber-300 text-sm mt-0.5">{diploma.kits} kits completos</p></div>
              <div className="p-3 rounded-xl bg-black/35"><span className="text-indigo-200/70">Desembolso:</span><p className="font-bold text-emerald-300 text-sm mt-0.5">{formatCop(diploma.montoCop)} (≈ ${diploma.montoUsd} USD)</p></div>
            </div>
          </section>
        )}

        {/* Historial Tipo Excel */}
        <section className="p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-black flex items-center gap-2"><Table className="w-5 h-5 text-emerald-300" /> Historial de Metas Cumplidas (Tipo Excel)</h3>
              <p className="text-xs text-indigo-200/80">Registro historico de kits comprados, fechas, montos y diplomas descargables</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-3.5 py-2 rounded-xl bg-black/35 text-xs">
                Total: <strong className="text-emerald-300">{historial.reduce((a, b) => a + b.kits, 0)} kits</strong> · <strong className="text-cyan-300">{formatCop(historial.reduce((a, b) => a + b.montoCop, 0))}</strong>
              </span>
              <button onClick={exportarExcel} className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer">
                <Download className="w-4 h-4" /> Descargar Excel (.csv)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/15 bg-black/30">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/15 bg-white/5 text-indigo-200 uppercase text-[11px]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Programa</th>
                  <th className="py-3 px-4 text-center">Kits</th>
                  <th className="py-3 px-4">Valor (COP / USD)</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Diploma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {historial.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.04]">
                    <td className="py-3 px-4 font-mono font-bold text-cyan-300">{r.id}</td>
                    <td className="py-3 px-4 whitespace-nowrap"><Calendar className="w-3.5 h-3.5 inline mr-1 text-indigo-300" />{r.fecha}</td>
                    <td className="py-3 px-4 font-semibold">{r.categoria}</td>
                    <td className="py-3 px-4">{r.programa}</td>
                    <td className="py-3 px-4 text-center"><span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-bold">{r.kits} kits</span></td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-emerald-300">{formatCop(r.montoCop)}</div>
                      <div className="text-[11px] text-indigo-200/70">{r.montoXlm} XLM · ≈ ${r.montoUsd} USD</div>
                    </td>
                    <td className="py-3 px-4"><span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-semibold">{r.estado}</span></td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button onClick={() => setDiploma(r)} className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold inline-flex items-center gap-1 cursor-pointer">
                        <FileBadge2 className="w-3.5 h-3.5 text-amber-300" /> Ver Diploma
                      </button>
                      {r.txHash !== "sample-001" && (
                        <a href={`https://stellar.expert/explorer/testnet/tx/${r.txHash}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 inline-flex items-center gap-1">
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
    </main>
  );
}
