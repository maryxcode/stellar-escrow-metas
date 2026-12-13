"use client";

import React, { useState, useEffect, useCallback } from "react";
import { isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  HeartHandshake, CheckCircle2, Lock, Unlock, RefreshCw, ExternalLink,
  Wallet, Sparkles, ArrowRight, Coins, Award, FileBadge2, Printer,
  PackageCheck, PlusCircle, Download, Table, Users, CheckSquare, Calendar,
  Building2, ShieldCheck, Landmark, AlertCircle,
} from "lucide-react";
import {
  CONTRACT_ID, XLM_SAC, RPC_URL, KITS, RegistroExcel,
  copToXlm, xlmToCop, copToUsd, formatCop, descargarExcelFormateado,
} from "./datos";

const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

interface CampanaEstado {
  titulo: string;
  montoRetenidoXlm: number;
  metaObjetivo: number;
  avanceActual: number;
  liberado: boolean;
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
  const [pestana, setPestana] = useState<"donar" | "fundacion" | "historial">("donar");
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

  const [nombreFundacion, setNombreFundacion] = useState("Fundación Semillas de Amor");
  const [metodoRecepcion, setMetodoRecepcion] = useState("Billetera Digital Stellar + Retiro a Bancolombia / Nequi");
  const [cuentaRecepcion, setCuentaRecepcion] = useState("Nequi / Ahorros 300-456-7890");
  const [incremento, setIncremento] = useState("10");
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
    setMsg("Activando cuenta digital con $5.000.000 COP de prueba...");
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
        setError("Usa el botón '1. Activar Cuenta Rápida' para probar sin extensión.");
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
      setError("Haz clic primero en '1. Activar Cuenta Rápida' arriba a la derecha.");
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
      if (sent.status === "ERROR") throw new Error("Transacción rechazada.");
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
      setError(e instanceof Error ? e.message : "Error en operación");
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
    const hash = await enviarTx(op, `Asegurando ${formatCop(totalCop)} para ${ninosNum} niños...`);
    if (hash) {
      setPestana("fundacion");
    }
  };

  const registrarAvance = async (cant?: number) => {
    const val = cant ?? parseInt(incremento, 10);
    const c = new StellarSdk.Contract(CONTRACT_ID);
    const op = c.call("registrar_avance", StellarSdk.nativeToScVal(val, { type: "u32" }));
    await enviarTx(op, `Confirmando entrega de ${val} paquetes completos a los niños...`);
  };

  const cobrarMeta = async () => {
    const c = new StellarSdk.Contract(CONTRACT_ID);
    const hash = await enviarTx(c.call("liberar_fondos"), `Transfiriendo fondos a ${nombreFundacion}...`);
    if (hash && estado) {
      const copFinal = xlmToCop(estado.montoRetenidoXlm);
      const nuevo: RegistroExcel = {
        id: `META-00${historial.length + 1}`,
        fecha: new Date().toLocaleDateString("es-CO"),
        categoria: kitSel.nombre,
        programa: estado.titulo,
        donante,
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

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#1a1446] to-[#0d2b2a] text-white">
      {/* Estilos exclusivos para imprimir SOLO el diploma limpio */}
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
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-lg">
              <HeartHandshake className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-black text-xl bg-gradient-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent">
                RAÍZ · Donaciones Verificables
              </span>
              <p className="text-xs text-indigo-200/80">
                Compras completas para niños y desembolsos 100% transparentes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {wallet && balanceXlm !== null && (
              <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15">
                <p className="text-[10px] uppercase text-cyan-200">Saldo en Billetera</p>
                <p className="text-sm font-extrabold text-emerald-300">
                  {formatCop(xlmToCop(balanceXlm))}{" "}
                  <span className="text-xs font-normal text-indigo-200">
                    ({balanceXlm.toFixed(0)} XLM)
                  </span>
                </p>
              </div>
            )}
            <button
              onClick={activarCuentaRapida}
              disabled={loading}
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-pink-500 text-zinc-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {demoKp ? "Cuenta Activa ✓" : "1. Activar Cuenta Rápida"}
            </button>
            <button
              onClick={conectarFreighter}
              className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-cyan-300" /> Freighter
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* OBJETIVO CLARO DE LA PÁGINA */}
        <header className="p-6 md:p-8 rounded-3xl bg-gradient-to-r from-violet-600/25 via-fuchsia-600/20 to-cyan-600/25 border border-white/15 backdrop-blur-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-cyan-200 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            ¿QUÉ HACE ESTA PLATAFORMA?
          </div>
          <h1 className="text-2xl md:text-3xl font-black leading-snug">
            Conectamos donantes con fundaciones para garantizar que cada niño reciba su{" "}
            <span className="bg-gradient-to-r from-amber-300 via-pink-300 to-cyan-300 bg-clip-text text-transparent">
              paquete completo
            </span>{" "}
            antes de liberar el dinero.
          </h1>
          <p className="text-sm text-indigo-100/85 max-w-3xl leading-relaxed">
            El donante aporta en <strong>Pesos Colombianos (COP)</strong>, el dinero queda protegido automáticamente y la fundación lo recibe en su cuenta cuando confirma que entregó el 100% de los paquetes a los niños.
          </p>
        </header>

        {/* MENÚ DE NAVEGACIÓN POR PESTAÑAS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-2 rounded-2xl bg-black/35 border border-white/15">
          <button
            onClick={() => setPestana("donar")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              pestana === "donar"
                ? "bg-gradient-to-r from-pink-500 to-orange-400 text-white shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            1. Armar Donación (Donante)
          </button>

          <button
            onClick={() => setPestana("fundacion")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              pestana === "fundacion"
                ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-zinc-950 shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <Building2 className="w-4 h-4" />
            2. Entregas y Cobro (Fundación)
          </button>

          <button
            onClick={() => setPestana("historial")}
            className={`py-3.5 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              pestana === "historial"
                ? "bg-gradient-to-r from-emerald-400 to-teal-400 text-zinc-950 shadow-lg"
                : "text-indigo-200 hover:bg-white/10"
            }`}
          >
            <Table className="w-4 h-4" />
            3. Historial y Excel ({historial.length})
          </button>
        </div>

        {/* Alertas */}
        {msg && <div className="p-4 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-sm font-semibold">{msg}</div>}
        {error && <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-sm">{error}</div>}

        {/* PESTAÑA 1: ARMAR DONACIÓN */}
        {pestana === "donar" && (
          <form onSubmit={crearMeta} className="p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-6 shadow-2xl">
            <div className="border-b border-white/10 pb-4">
              <h2 className="text-xl font-black">Paso 1: Elige los paquetes completos para los niños</h2>
              <p className="text-xs text-indigo-200/80 mt-1">
                Cada paquete ya incluye todos los artículos necesarios para que ningún niño reciba una ayuda incompleta.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {KITS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKitSel(k)}
                  className={`p-5 rounded-2xl border text-left transition flex flex-col justify-between space-y-3 cursor-pointer ${
                    kitSel.id === k.id
                      ? "bg-white/15 border-cyan-400 ring-2 ring-cyan-400/40 shadow-lg"
                      : "bg-black/25 border-white/10 hover:bg-white/10"
                  }`}
                >
                  <div>
                    <span className={`inline-block px-3 py-1 rounded-lg bg-gradient-to-r ${k.color} text-xs font-extrabold mb-2`}>
                      {formatCop(k.costoCop)} / niño
                    </span>
                    <h3 className="font-bold text-base">{k.nombre}</h3>
                    <ul className="mt-2 space-y-1 text-xs text-indigo-100/85">
                      {k.items.map((it, i) => <li key={i}>• {it}</li>)}
                    </ul>
                  </div>
                  <span className="text-xs font-bold text-cyan-300">
                    {kitSel.id === k.id ? "✓ Paquete seleccionado" : "Seleccionar este paquete"}
                  </span>
                </button>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1.5">Nombre del Donante o Empresa</label>
                <input type="text" value={donante} onChange={(e) => setDonante(e.target.value)} required className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/15 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1.5">Nombre del Programa Social</label>
                <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} required className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/15 text-sm" />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-black/30 border border-white/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold flex items-center gap-2">
                  <Users className="w-4 h-4 text-cyan-300" /> ¿Cuántos niños quieres beneficiar?
                </span>
                <div className="flex gap-2">
                  {["10", "20", "50", "100"].map((c) => (
                    <button key={c} type="button" onClick={() => setNinos(c)} className="px-3 py-1 text-xs font-bold rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer">
                      {c} niños
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white/10 border border-white/15 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-indigo-200">Cantidad de niños:</span>
                    <input type="number" min="1" value={ninos} onChange={(e) => setNinos(e.target.value)} required className="w-24 px-3 py-1.5 rounded-lg bg-black/40 border border-white/20 text-right font-extrabold text-sm" />
                  </div>
                  <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs font-bold">Total a aportar en COP:</span>
                    <span className="text-2xl font-black text-emerald-300">{formatCop(totalCop)}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950 to-cyan-950 border border-cyan-400/30 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-cyan-200 font-semibold">Equivalente en Stellar:</span>
                    <span className="text-xl font-black text-cyan-300">{totalXlm.toFixed(2)} XLM</span>
                  </div>
                  <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs text-indigo-200">Equivalente en Dólares:</span>
                    <span className="text-base font-extrabold text-emerald-300">≈ ${totalUsd.toFixed(2)} USD</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between text-xs text-indigo-200/80 pt-1 border-t border-white/10">
                <span>1 {kitSel.nombre} = {formatCop(kitSel.costoCop)}</span>
                <span>Tasa base: 1 XLM = $500 COP · 1 USD ≈ $4.350 COP</span>
              </div>
            </div>

            {!wallet && (
              <div className="p-3.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Haz clic en el botón amarillo <strong>&quot;1. Activar Cuenta Rápida&quot;</strong> arriba a la derecha para habilitar el envío.
              </div>
            )}

            <button type="submit" disabled={loading || !wallet} className="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 hover:brightness-110 disabled:opacity-40 font-extrabold text-base inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer">
              Guardar {formatCop(totalCop)} para {ninosNum} Niños <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        )}

        {/* PESTAÑA 2: ENTREGAS Y COBRO DE LA FUNDACIÓN */}
        {pestana === "fundacion" && (
          <div className="space-y-6">
            <section className="p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-5 shadow-2xl">
              <div className="border-b border-white/10 pb-4">
                <h2 className="text-xl font-black flex items-center gap-2">
                  <Landmark className="w-5 h-5 text-emerald-300" />
                  ¿Dónde recibe el dinero la fundación?
                </h2>
                <p className="text-xs text-indigo-200/80 mt-1">
                  El dinero se acredita primero en la billetera digital oficial de la fundación (en Stellar) y desde ahí se retira a su cuenta bancaria o Nequi en Colombia.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-indigo-100 mb-1">Nombre de la Fundación</label>
                  <input type="text" value={nombreFundacion} onChange={(e) => setNombreFundacion(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-indigo-100 mb-1">Canal de Desembolso</label>
                  <select value={metodoRecepcion} onChange={(e) => setMetodoRecepcion(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#16123b] border border-white/15 text-sm text-white">
                    <option value="Billetera Digital Stellar + Retiro a Bancolombia / Nequi">Billetera Stellar → Bancolombia / Nequi</option>
                    <option value="Billetera Digital Stellar + Retiro a Daviplata">Billetera Stellar → Daviplata</option>
                    <option value="Cuenta Corriente Institucional">Cuenta Corriente Institucional</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-indigo-100 mb-1">Número de Cuenta / Celular Asociado</label>
                  <input type="text" value={cuentaRecepcion} onChange={(e) => setCuentaRecepcion(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="text-indigo-200">Billetera receptora activa:</span>
                <span className="font-mono text-cyan-300">
                  {wallet ? `${wallet.slice(0, 12)}...${wallet.slice(-10)}` : "Activa tu cuenta arriba para asignar billetera"}
                </span>
              </div>
            </section>

            {activa && estado ? (
              <section className="p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-6 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <span className={`text-xs font-bold uppercase flex items-center gap-1 ${estado.liberado ? "text-emerald-300" : "text-amber-300"}`}>
                      <Award className="w-4 h-4" />
                      {estado.liberado ? "META FINALIZADA Y AUDITADA" : "META EN CURSO"}
                    </span>
                    <h3 className="text-2xl font-black mt-1">{estado.titulo}</h3>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="px-5 py-3 rounded-2xl bg-black/40 border border-white/15">
                      <p className="text-xs text-indigo-200">Monto a recibir:</p>
                      <p className="text-2xl font-black text-emerald-300">{formatCop(xlmToCop(estado.montoRetenidoXlm))}</p>
                    </div>
                    <div className={`px-4 py-3 rounded-2xl border font-extrabold text-xs flex items-center gap-2 ${estado.liberado ? "bg-emerald-400/25 border-emerald-300/50 text-emerald-200" : "bg-amber-400/20 border-amber-300/40 text-amber-200"}`}>
                      {estado.liberado ? <><Unlock className="w-4 h-4" /> DINERO ENVIADO</> : <><Lock className="w-4 h-4" /> PROTEGIDO</>}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Paquetes entregados a niños: <strong>{estado.avanceActual}</strong> de <strong>{estado.metaObjetivo}</strong></span>
                    <span className="font-extrabold text-emerald-300">{pct}%</span>
                  </div>
                  <div className="w-full h-4 bg-black/50 rounded-full overflow-hidden p-0.5">
                    <div className="h-full rounded-full bg-gradient-to-r from-pink-500 via-amber-400 to-emerald-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {!estado.liberado ? (
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-3">
                      <h4 className="font-bold text-sm flex items-center gap-2"><CheckSquare className="w-4 h-4 text-cyan-300" /> Paso A: Reportar paquetes entregados</h4>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => registrarAvance(Math.max(1, Math.round(estado.metaObjetivo * 0.5)))} disabled={loading} className="py-3 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 font-bold text-xs cursor-pointer">
                          + Entregué el 50%
                        </button>
                        <button type="button" onClick={() => registrarAvance(Math.max(1, estado.metaObjetivo - estado.avanceActual))} disabled={loading} className="py-3 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-zinc-950 font-extrabold text-xs cursor-pointer">
                          ✓ Completé el 100%
                        </button>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <input type="number" min="1" value={incremento} onChange={(e) => setIncremento(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-sm" />
                        <button type="button" onClick={() => registrarAvance()} disabled={loading} className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-xs cursor-pointer">Sumar</button>
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-black/25 border border-white/10 flex flex-col justify-between space-y-3">
                      <div>
                        <h4 className="font-bold text-sm text-emerald-300">Paso B: Transferir dinero a la fundación</h4>
                        <p className="text-xs text-indigo-200/80 mt-1">
                          Se acreditará en <strong>{nombreFundacion}</strong> ({cuentaRecepcion}).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={cobrarMeta}
                        disabled={loading || estado.avanceActual < estado.metaObjetivo}
                        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 disabled:opacity-35 text-zinc-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        Recibir {formatCop(xlmToCop(estado.montoRetenidoXlm))} Ahora
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h4 className="font-black text-base text-white">¡Dinero transferido a {nombreFundacion}!</h4>
                      <p className="text-xs text-emerald-100/85">El diploma y el registro quedaron guardados en la pestaña &quot;3. Historial y Excel&quot;.</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setPestana("historial")} className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-xs cursor-pointer">
                        Ver Diploma y Excel
                      </button>
                      <button
                        onClick={() => { setOcultarActual(true); setDiploma(null); setTitulo(""); setPestana("donar"); }}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-pink-500 text-zinc-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" /> Crear Nueva Meta
                      </button>
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <div className="p-8 rounded-3xl bg-white/[0.06] border border-dashed border-white/20 text-center space-y-3">
                <p className="font-bold text-base">No hay ninguna meta activa en este momento</p>
                <p className="text-xs text-indigo-200/80">Ve a la pestaña &quot;1. Armar Donación&quot; para registrar los paquetes para los niños.</p>
                <button onClick={() => setPestana("donar")} className="px-5 py-2.5 rounded-xl bg-pink-500 font-bold text-xs cursor-pointer">Ir a Armar Donación</button>
              </div>
            )}
          </div>
        )}

        {/* PESTAÑA 3: HISTORIAL Y EXCEL FORMATEADO */}
        {pestana === "historial" && (
          <div className="space-y-6">
            {diploma && (
              <section id="diploma-imprimible" className="p-8 rounded-3xl bg-gradient-to-br from-emerald-950 via-indigo-950 to-purple-950 border-2 border-emerald-400/60 space-y-5 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                  <div className="flex items-center gap-3">
                    <FileBadge2 className="w-8 h-8 text-emerald-300" />
                    <div>
                      <h3 className="font-black text-lg">CERTIFICADO OFICIAL DE IMPACTO SOCIAL CUMPLIDO ({diploma.id})</h3>
                      <p className="text-xs text-emerald-300">Fecha de emisión: {diploma.fecha} · {diploma.fundacionNombre}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 no-print">
                    <button onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"><Printer className="w-4 h-4" /> Imprimir / PDF</button>
                    <button onClick={() => setDiploma(null)} className="px-3 py-2 rounded-xl bg-black/40 text-xs cursor-pointer">Cerrar</button>
                  </div>
                </div>
                <div className="grid sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Programa:</span><p className="font-bold text-sm mt-1">{diploma.programa}</p></div>
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Donante:</span><p className="font-bold text-cyan-200 text-sm mt-1">{diploma.donante}</p></div>
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Impacto:</span><p className="font-bold text-amber-300 text-sm mt-1">{diploma.kits} niños beneficiados</p></div>
                  <div className="p-4 rounded-xl bg-black/35"><span className="text-indigo-200/70">Desembolso:</span><p className="font-bold text-emerald-300 text-sm mt-1">{formatCop(diploma.montoCop)} (≈ ${diploma.montoUsd} USD)</p></div>
                </div>
              </section>
            )}

            <section className="p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black flex items-center gap-2"><Table className="w-5 h-5 text-emerald-300" /> Registro Histórico y Exportación a Excel</h2>
                  <p className="text-xs text-indigo-200/80 mt-0.5">Descarga el archivo Excel con tabla organizada, colores y totales automáticos</p>
                </div>
                <button onClick={() => descargarExcelFormateado(historial)} className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs inline-flex items-center gap-2 shadow-lg cursor-pointer">
                  <Download className="w-4 h-4" /> Descargar Excel Organizado (.xls)
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/15 bg-black/30">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 bg-white/5 text-indigo-200 uppercase text-[11px]">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Fecha</th>
                      <th className="py-3 px-4">Paquete</th>
                      <th className="py-3 px-4">Programa</th>
                      <th className="py-3 px-4 text-center">Niños</th>
                      <th className="py-3 px-4">Monto</th>
                      <th className="py-3 px-4">Destino Pago</th>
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
                        <td className="py-3 px-4 text-center"><span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-bold">{r.kits} niños</span></td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-emerald-300">{formatCop(r.montoCop)}</div>
                          <div className="text-[11px] text-indigo-200/70">≈ ${r.montoUsd} USD</div>
                        </td>
                        <td className="py-3 px-4 text-indigo-100/85">{r.destinoPago}</td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button onClick={() => setDiploma(r)} className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold inline-flex items-center gap-1 cursor-pointer">
                            <FileBadge2 className="w-3.5 h-3.5 text-amber-300" /> Diploma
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
        )}
      </div>
    </main>
  );
}
