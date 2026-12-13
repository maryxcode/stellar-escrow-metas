"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  ShieldCheck,
  HeartHandshake,
  CheckCircle2,
  Lock,
  Unlock,
  RefreshCw,
  ExternalLink,
  Wallet,
  Sparkles,
  ArrowRight,
  Clock,
  Coins,
  Layers,
  Award,
  FileBadge2,
  Printer,
  ChevronDown,
  ChevronUp,
  HelpCircle,
} from "lucide-react";

const CONTRACT_ID =
  process.env.NEXT_PUBLIC_CONTRACT_ID ||
  "CBL57URQQIA3WSCL2SPZN77XUSXMOP56I6DYYRGF7Z2N3QNOXDCWPMSS";
const XLM_SAC =
  process.env.NEXT_PUBLIC_XLM_SAC ||
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

// Tasas referenciales para conversion en vivo
const COP_PER_XLM = 500;
const COP_PER_USD = 4350;

const copToXlm = (cop: number) => cop / COP_PER_XLM;
const xlmToCop = (xlm: number) => Math.round(xlm * COP_PER_XLM);
const copToUsd = (cop: number) => cop / COP_PER_USD;
const formatCop = (cop: number) =>
  `$${Math.round(cop).toLocaleString("es-CO")} COP`;

const PLANTILLAS = [
  {
    nombre: "Kits Escolares",
    titulo: "Kits Escolares y Nutricion Bogota",
    cop: "50000",
    meta: "100",
    unidad: "kits entregados",
  },
  {
    nombre: "Agua Potable",
    titulo: "Filtros de Agua Potable La Guajira",
    cop: "120000",
    meta: "40",
    unidad: "filtros instalados",
  },
  {
    nombre: "Reforestacion",
    titulo: "Siembra de Frailejones Paramo de Sumapaz",
    cop: "80000",
    meta: "200",
    unidad: "arboles sembrados",
  },
];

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

interface TxLog {
  accion: string;
  hash: string;
  hora: string;
}

export default function Home() {
  const [wallet, setWallet] = useState<string>("");
  const [balanceXlm, setBalanceXlm] = useState<number | null>(null);
  const [demoKeypair, setDemoKeypair] = useState<StellarSdk.Keypair | null>(null);
  const [estado, setEstado] = useState<CampanaEstado | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingLabel, setLoadingLabel] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [historial, setHistorial] = useState<TxLog[]>([]);
  const [mostrarCertificado, setMostrarCertificado] = useState<boolean>(false);
  const [verOpcionesAvanzadas, setVerOpcionesAvanzadas] = useState<boolean>(false);

  const [nombreDonante, setNombreDonante] = useState("Fundacion Amigos del Futuro");
  const [titulo, setTitulo] = useState("Kits Escolares y Nutricion Bogota");
  const [fundacion, setFundacion] = useState("");
  const [verificador, setVerificador] = useState("");
  const [montoCop, setMontoCop] = useState("50000");
  const [metaObjetivo, setMetaObjetivo] = useState("100");
  const [incremento, setIncremento] = useState("50");

  const server = new StellarSdk.rpc.Server(RPC_URL);

  const actualizarSaldo = useCallback(async (addr: string) => {
    try {
      const horizon = new StellarSdk.Horizon.Server(
        "https://horizon-testnet.stellar.org"
      );
      const acc = await horizon.loadAccount(addr);
      const native = acc.balances.find((b) => b.asset_type === "native");
      if (native) {
        setBalanceXlm(Number(native.balance));
      }
    } catch {
      setBalanceXlm(null);
    }
  }, []);

  const conectarFreighter = async () => {
    setErrorMsg("");
    try {
      const conn = await isConnected();
      if (!conn.isConnected) {
        setErrorMsg(
          "No detectamos Freighter en este navegador. Usa el boton amarillo 'Activar Cuenta Rapida' para probar al instante."
        );
        return;
      }
      const access = await requestAccess();
      if (access.error) {
        setErrorMsg(access.error);
        return;
      }
      setDemoKeypair(null);
      setWallet(access.address);
      if (!verificador) setVerificador(access.address);
      if (!fundacion) setFundacion(access.address);
      actualizarSaldo(access.address);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Error conectando billetera");
    }
  };

  const crearWalletDemoTestnet = async () => {
    setLoading(true);
    setLoadingLabel(
      "Activando cuenta de prueba con $5.000.000 COP de saldo..."
    );
    setErrorMsg("");
    try {
      const kp = StellarSdk.Keypair.random();
      const pub = kp.publicKey();
      const res = await fetch(
        `https://friendbot.stellar.org/?addr=${encodeURIComponent(pub)}`
      );
      if (!res.ok) throw new Error("No se pudo activar la cuenta. Intenta de nuevo.");
      setDemoKeypair(kp);
      setWallet(pub);
      setVerificador(pub);
      setFundacion(pub);
      await actualizarSaldo(pub);
    } catch (e: unknown) {
      setErrorMsg(
        e instanceof Error ? e.message : "Error activando cuenta"
      );
    } finally {
      setLoading(false);
      setLoadingLabel("");
    }
  };

  const leerEstadoContrato = useCallback(async () => {
    try {
      const sourceAddr =
        wallet || "GD23PST56Y3QAXKSKWH4AI7I2HAIDT5TV6KHDBA7T2SPHFAYC6BM5XOY";
      const account = await server.getAccount(sourceAddr);
      const contract = new StellarSdk.Contract(CONTRACT_ID);

      const tx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(contract.call("obtener_estado"))
        .setTimeout(30)
        .build();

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
    } catch {
      // Sin campana activa aun
    }
  }, [wallet]);

  useEffect(() => {
    leerEstadoContrato();
  }, [leerEstadoContrato]);

  const ejecutarContrato = async (
    operation: StellarSdk.xdr.Operation,
    etiqueta: string
  ) => {
    if (!wallet) {
      setErrorMsg(
        "Primero haz clic en el boton amarillo 'Activar Cuenta Rapida' arriba a la derecha."
      );
      return;
    }
    setLoading(true);
    setLoadingLabel(etiqueta);
    setErrorMsg("");

    try {
      const account = await server.getAccount(wallet);
      const rawTx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(operation)
        .setTimeout(60)
        .build();

      const preparedTx = await server.prepareTransaction(rawTx);
      let txToSend: StellarSdk.Transaction;

      if (demoKeypair) {
        preparedTx.sign(demoKeypair);
        txToSend = preparedTx;
      } else {
        const signed = await signTransaction(preparedTx.toXDR(), {
          networkPassphrase: NETWORK_PASSPHRASE,
        });
        if (signed.error) throw new Error(signed.error);
        txToSend = StellarSdk.TransactionBuilder.fromXDR(
          signed.signedTxXdr,
          NETWORK_PASSPHRASE
        ) as StellarSdk.Transaction;
      }

      const sendResponse = await server.sendTransaction(txToSend);
      if (sendResponse.status === "ERROR") {
        throw new Error("La operacion fue rechazada por la red.");
      }

      let statusResponse = await server.getTransaction(sendResponse.hash);
      while (statusResponse.status === "NOT_FOUND") {
        await new Promise((r) => setTimeout(r, 1500));
        statusResponse = await server.getTransaction(sendResponse.hash);
      }

      if (statusResponse.status !== "SUCCESS") {
        throw new Error("No se pudo completar la operacion en el contrato.");
      }

      const hora = new Date().toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setHistorial((prev) => [
        { accion: etiqueta, hash: sendResponse.hash, hora },
        ...prev,
      ]);
      await leerEstadoContrato();
      await actualizarSaldo(wallet);
    } catch (e: unknown) {
      setErrorMsg(
        e instanceof Error ? e.message : "Error ejecutando operacion"
      );
    } finally {
      setLoading(false);
      setLoadingLabel("");
    }
  };

  const handleCrearDonacion = async (e: React.FormEvent) => {
    e.preventDefault();
    setMostrarCertificado(false);
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const copNumerico = parseFloat(montoCop) || 0;
    const xlmEquivalente = copToXlm(copNumerico);
    const stroops = BigInt(Math.round(xlmEquivalente * 10_000_000));
    const tituloCompleto = nombreDonante.trim()
      ? `${titulo.trim()} (${nombreDonante.trim()})`
      : titulo.trim();

    const op = contract.call(
      "crear_donacion",
      StellarSdk.nativeToScVal(tituloCompleto, { type: "string" }),
      StellarSdk.nativeToScVal(wallet, { type: "address" }),
      StellarSdk.nativeToScVal((fundacion || wallet).trim(), { type: "address" }),
      StellarSdk.nativeToScVal((verificador || wallet).trim(), { type: "address" }),
      StellarSdk.nativeToScVal(XLM_SAC, { type: "address" }),
      StellarSdk.nativeToScVal(stroops, { type: "i128" }),
      StellarSdk.nativeToScVal(parseInt(metaObjetivo, 10), { type: "u32" })
    );
    await ejecutarContrato(
      op,
      `Aporte guardado en garantia: ${formatCop(copNumerico)} (${xlmEquivalente.toFixed(1)} XLM)`
    );
  };

  const handleRegistrarAvance = async (cantidad?: number) => {
    const valor = cantidad ?? parseInt(incremento, 10);
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const op = contract.call(
      "registrar_avance",
      StellarSdk.nativeToScVal(valor, { type: "u32" })
    );
    await ejecutarContrato(op, `Entrega verificada: +${valor} unidades`);
  };

  const handleLiberarFondos = async () => {
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const op = contract.call("liberar_fondos");
    await ejecutarContrato(op, "Dinero entregado a la fundacion");
    setMostrarCertificado(true);
  };

  const porcentaje =
    estado && estado.metaObjetivo > 0
      ? Math.min(
          100,
          Math.round((estado.avanceActual / estado.metaObjetivo) * 100)
        )
      : 0;

  const pasoActual = !estado ? 1 : !estado.liberado ? 2 : 3;
  const copActualInput = parseFloat(montoCop) || 0;
  const xlmActualInput = copToXlm(copActualInput);
  const usdActualInput = copToUsd(copActualInput);

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#1a1446] to-[#0d2b2a] text-white relative overflow-x-hidden selection:bg-fuchsia-500/30">
      {/* Esferas luminosas de color */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-[34rem] h-[34rem] bg-fuchsia-600/20 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 -right-24 w-[30rem] h-[30rem] bg-cyan-500/20 rounded-full blur-[120px]" />
        <div className="absolute -bottom-32 left-10 w-[32rem] h-[32rem] bg-emerald-500/20 rounded-full blur-[120px]" />
      </div>

      {/* Navbar */}
      <nav className="relative border-b border-white/10 bg-white/[0.04] backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-fuchsia-500/30">
              <HeartHandshake className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-black text-xl tracking-tight bg-gradient-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent">
                RAIZ · Donaciones Seguras
              </span>
              <p className="text-xs text-indigo-200/80">
                El dinero llega a la fundacion cuando se cumple la meta
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {wallet && balanceXlm !== null && (
              <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
                <p className="text-[10px] uppercase tracking-wider text-cyan-200/80">
                  Tu Saldo Disponible
                </p>
                <p className="text-sm font-extrabold text-emerald-300">
                  {formatCop(xlmToCop(balanceXlm))}{" "}
                  <span className="text-[11px] font-normal text-indigo-200/80">
                    ({balanceXlm.toLocaleString("es-CO", { maximumFractionDigits: 0 })} XLM)
                  </span>
                </p>
              </div>
            )}
            <button
              onClick={crearWalletDemoTestnet}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 hover:brightness-110 text-zinc-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-orange-500/25 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {demoKeypair ? "Cuenta Lista ✓" : "1. Activar Cuenta Rapida"}
            </button>
            <button
              onClick={conectarFreighter}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm backdrop-blur-md transition cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-cyan-300" />
              {wallet && !demoKeypair ? "Billetera Conectada" : "Usar Freighter"}
            </button>
          </div>
        </div>
      </nav>

      <div className="relative max-w-6xl mx-auto px-6 py-8 md:py-10 space-y-8">
        {/* Guia Rapida en 3 Pasos */}
        <section className="p-6 md:p-8 rounded-3xl bg-gradient-to-r from-violet-600/25 via-fuchsia-600/20 to-cyan-600/25 border border-white/15 backdrop-blur-2xl shadow-2xl space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-cyan-200 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                PROTECCION AUTOMATICA PARA DONANTES Y FUNDACIONES
              </div>
              <h1 className="text-2xl md:text-4xl font-black tracking-tight leading-tight">
                Dona en{" "}
                <span className="bg-gradient-to-r from-amber-300 via-pink-300 to-cyan-300 bg-clip-text text-transparent">
                  Pesos Colombianos (COP)
                </span>{" "}
                con entrega garantizada.
              </h1>
            </div>

            <a
              href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 rounded-2xl bg-black/35 hover:bg-black/50 border border-white/15 text-xs font-semibold text-cyan-200 inline-flex items-center gap-2 self-start transition"
            >
              Ver respaldo publico en Stellar <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                num: 1,
                titulo: "Paso 1: El donante aporta",
                desc: "El dinero queda guardado en una caja fuerte digital segura.",
                color: "from-pink-500 to-rose-500",
              },
              {
                num: 2,
                titulo: "Paso 2: La fundacion entrega",
                desc: "Se confirman las entregas realizadas hasta llegar al 100%.",
                color: "from-violet-500 to-cyan-500",
              },
              {
                num: 3,
                titulo: "Paso 3: Se libera el dinero",
                desc: "La fundacion recibe el 100% de los fondos automaticamente.",
                color: "from-emerald-400 to-teal-500",
              },
            ].map((step) => {
              const activo = pasoActual >= step.num;
              return (
                <div
                  key={step.num}
                  className={`p-4 rounded-2xl border transition ${
                    activo
                      ? "bg-white/15 border-white/30 shadow-lg"
                      : "bg-black/20 border-white/10 opacity-65"
                  }`}
                >
                  <div className="flex items-center gap-3 mb-1">
                    <span
                      className={`w-7 h-7 rounded-xl bg-gradient-to-br ${step.color} text-white text-xs font-black flex items-center justify-center shadow`}
                    >
                      {step.num}
                    </span>
                    <span className="font-bold text-sm text-white">
                      {step.titulo}
                    </span>
                  </div>
                  <p className="text-xs text-indigo-100/80 pl-10">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Mensajes de estado */}
        {loadingLabel && (
          <div className="p-4 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-sm flex items-center gap-3 backdrop-blur-xl">
            <RefreshCw className="w-4 h-4 animate-spin text-cyan-300" />
            <span className="font-semibold">{loadingLabel}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-sm backdrop-blur-xl">
            {errorMsg}
          </div>
        )}

        {/* Estado Actual del Programa */}
        <section className="p-6 md:p-8 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold flex items-center gap-2.5 text-white">
              <Layers className="w-5 h-5 text-cyan-300" />
              Estado Actual de la Donacion
            </h2>
            <div className="flex items-center gap-2">
              {estado?.liberado && (
                <button
                  onClick={() => setMostrarCertificado((v) => !v)}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-pink-500 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <FileBadge2 className="w-3.5 h-3.5" />
                  {mostrarCertificado ? "Ocultar Diploma" : "Ver Diploma de Impacto"}
                </button>
              )}
              <button
                onClick={leerEstadoContrato}
                className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Actualizar
              </button>
            </div>
          </div>

          {estado ? (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <Award className="w-3.5 h-3.5" /> Programa Social Activo
                  </span>
                  <h3 className="text-2xl md:text-3xl font-black text-white mt-1">
                    {estado.titulo}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-5 py-3 rounded-2xl bg-black/40 border border-white/15">
                    <p className="text-xs text-indigo-200/80 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-300" /> Dinero
                      Asegurado
                    </p>
                    <p className="text-2xl font-black text-emerald-300">
                      {formatCop(xlmToCop(estado.montoRetenidoXlm))}
                    </p>
                    <p className="text-[11px] text-indigo-200/75">
                      {estado.montoRetenidoXlm.toFixed(1)} XLM · ≈ $
                      {copToUsd(xlmToCop(estado.montoRetenidoXlm)).toFixed(2)} USD
                    </p>
                  </div>

                  <div
                    className={`px-4 py-3 rounded-2xl border flex items-center gap-2 font-extrabold text-xs tracking-wide ${
                      estado.liberado
                        ? "bg-emerald-400/20 border-emerald-300/40 text-emerald-200"
                        : "bg-amber-400/20 border-amber-300/40 text-amber-200"
                    }`}
                  >
                    {estado.liberado ? (
                      <>
                        <Unlock className="w-4 h-4" /> ENTREGADO A LA FUNDACION
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" /> GUARDADO EN GARANTIA
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Barra de Progreso */}
              <div className="p-5 rounded-2xl bg-black/30 border border-white/10 space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-indigo-100 font-medium">
                    Entregas confirmadas:{" "}
                    <strong className="text-white">
                      {estado.avanceActual}
                    </strong>{" "}
                    de{" "}
                    <strong className="text-white">
                      {estado.metaObjetivo}
                    </strong>
                  </span>
                  <span className="px-3 py-1 rounded-full bg-gradient-to-r from-fuchsia-500/30 to-emerald-500/30 border border-white/20 text-white font-extrabold text-xs">
                    {porcentaje}% completado
                  </span>
                </div>
                <div className="w-full h-4 bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 via-amber-400 to-emerald-400 transition-all duration-700"
                    style={{ width: `${porcentaje}%` }}
                  />
                </div>
              </div>

              {/* Diploma Digital de Impacto */}
              {estado.liberado && mostrarCertificado && (
                <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-950/90 via-indigo-950/90 to-purple-950/90 border-2 border-emerald-400/50 shadow-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
                    <div className="flex items-center gap-2">
                      <FileBadge2 className="w-6 h-6 text-emerald-300" />
                      <div>
                        <h4 className="font-black text-base text-white">
                          COMPROBANTE OFICIAL DE IMPACTO SOCIAL CUMPLIDO
                        </h4>
                        <p className="text-xs text-emerald-300">
                          100% de las metas verificadas y fondos desembolsados
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => window.print()}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Guardar PDF
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-black/30">
                      <span className="text-indigo-200/70">Programa:</span>
                      <p className="font-bold text-white text-sm mt-0.5">
                        {estado.titulo}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-black/30">
                      <span className="text-indigo-200/70">
                        Total Entregado:
                      </span>
                      <p className="font-bold text-emerald-300 text-sm mt-0.5">
                        {formatCop(xlmToCop(estado.montoRetenidoXlm))} (≈ $
                        {copToUsd(xlmToCop(estado.montoRetenidoXlm)).toFixed(2)} USD)
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-black/25 border border-dashed border-white/20 text-center space-y-2">
              <p className="text-white font-semibold">
                Aun no hay ninguna donacion activa
              </p>
              <p className="text-xs text-indigo-200/75">
                Haz clic en <strong>&quot;1. Activar Cuenta Rapida&quot;</strong> arriba y
                registra la donacion en el formulario de la izquierda.
              </p>
            </div>
          )}
        </section>

        {/* Dos Columnas: Donante y Fundacion */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Columna 1: Para el Donante */}
          <form
            onSubmit={handleCrearDonacion}
            className="p-6 md:p-7 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Para el Donante: Hacer Aporte
                </h3>
                <p className="text-xs text-indigo-200/75">
                  Completa los datos en pesos colombianos
                </p>
              </div>
              <span className="text-xs px-3 py-1 rounded-full bg-pink-500/20 text-pink-200 border border-pink-400/30 font-semibold">
                Paso 1
              </span>
            </div>

            {/* Ejemplos rapidos */}
            <div>
              <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">
                Elige un ejemplo rapido o escribe el tuyo:
              </span>
              <div className="flex flex-wrap gap-2">
                {PLANTILLAS.map((p) => (
                  <button
                    key={p.nombre}
                    type="button"
                    onClick={() => {
                      setTitulo(p.titulo);
                      setMontoCop(p.cop);
                      setMetaObjetivo(p.meta);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-cyan-200 transition cursor-pointer"
                  >
                    {p.nombre}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                  Nombre del Donante / Empresa
                </label>
                <input
                  type="text"
                  value={nombreDonante}
                  onChange={(e) => setNombreDonante(e.target.value)}
                  placeholder="Ej. Maria Camila"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-pink-400 focus:outline-none text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                  Nombre del Programa Social
                </label>
                <input
                  type="text"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-pink-400 focus:outline-none text-sm text-white"
                />
              </div>
            </div>

            {/* Aporte en COP + Cambio a XLM y USD AL LADO */}
            <div className="p-4 rounded-2xl bg-black/30 border border-white/15 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-indigo-100">
                  Aporte en Pesos (COP) y Conversion en Vivo
                </label>
                <div className="flex gap-1.5">
                  {[
                    { label: "$20.000", val: "20000" },
                    { label: "$50.000", val: "50000" },
                    { label: "$100.000", val: "100000" },
                  ].map((chip) => (
                    <button
                      key={chip.val}
                      type="button"
                      onClick={() => setMontoCop(chip.val)}
                      className="px-2 py-0.5 text-[11px] font-bold rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                {/* Input COP */}
                <div className="flex flex-col justify-center">
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-300">
                      $
                    </span>
                    <input
                      type="number"
                      min="1000"
                      step="1000"
                      value={montoCop}
                      onChange={(e) => setMontoCop(e.target.value)}
                      required
                      className="w-full pl-8 pr-14 py-3 rounded-xl bg-white/10 border border-white/20 focus:border-pink-400 focus:outline-none text-base font-extrabold text-white"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-indigo-200">
                      COP
                    </span>
                  </div>
                </div>

                {/* Caja lateral con cambio a XLM y USD */}
                <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-950/90 to-cyan-950/90 border border-cyan-400/30 flex flex-col justify-center">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-cyan-200 font-semibold">
                      Equivale en Stellar:
                    </span>
                    <span className="text-sm font-black text-cyan-300">
                      {xlmActualInput.toFixed(2)} XLM
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1 pt-1 border-t border-white/10">
                    <span className="text-[11px] text-indigo-200/80">
                      Cambio a Dolares:
                    </span>
                    <span className="text-xs font-bold text-emerald-300">
                      ≈ ${usdActualInput.toFixed(2)} USD
                    </span>
                  </div>
                </div>
              </div>

              {/* Tasa de referencia abajo con cambio a dolares */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-200/80 pt-1 border-t border-white/10">
                <span>Tasa base: 1 XLM = $500 COP</span>
                <span>1 USD ≈ $4.350 COP (≈ 8.70 XLM)</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                Meta a cumplir (ej. 100 kits entregados)
              </label>
              <input
                type="number"
                min="1"
                value={metaObjetivo}
                onChange={(e) => setMetaObjetivo(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-pink-400 focus:outline-none text-sm text-white"
              />
            </div>

            {/* Opciones tecnicas ocultas por defecto para no confundir */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setVerOpcionesAvanzadas((v) => !v)}
                className="text-xs text-indigo-200/80 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-cyan-300" />
                {verOpcionesAvanzadas
                  ? "Ocultar cuentas tecnicas (ya configuradas)"
                  : "Configurar cuentas de fundacion y auditor (opcional)"}
                {verOpcionesAvanzadas ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {verOpcionesAvanzadas && (
                <div className="mt-3 p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-3">
                  <div>
                    <label className="block text-[11px] text-indigo-200 mb-1">
                      Cuenta de la Fundacion (automatica si se deja igual)
                    </label>
                    <input
                      type="text"
                      value={fundacion}
                      onChange={(e) => setFundacion(e.target.value)}
                      placeholder="Se asigna automaticamente al activar cuenta"
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs font-mono text-cyan-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-indigo-200 mb-1">
                      Cuenta del Auditor / Verificador
                    </label>
                    <input
                      type="text"
                      value={verificador}
                      onChange={(e) => setVerificador(e.target.value)}
                      placeholder="Se asigna automaticamente al activar cuenta"
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs font-mono text-cyan-100"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !wallet}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-orange-400 hover:brightness-110 disabled:opacity-40 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-pink-500/25 transition cursor-pointer"
            >
              Guardar {formatCop(copActualInput)} en Garantia{" "}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Columna 2: Para la Fundacion (Super facil) */}
          <div className="p-6 md:p-7 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/15 flex flex-col justify-between space-y-6 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Para la Fundacion: Reportar Entregas
                  </h3>
                  <p className="text-xs text-indigo-200/75">
                    Confirma tus avances con un solo clic
                  </p>
                </div>
                <span className="text-xs px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 font-semibold">
                  Paso 2 y 3
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-black/25 border border-white/10 text-xs text-indigo-100/85 leading-relaxed">
                Cada vez que entregues kits o cumplas parte del proyecto,
                confirma aqui el avance. Cuando llegues al{" "}
                <strong className="text-emerald-300">100%</strong>, se activa el
                boton verde para recibir tu dinero.
              </div>

              {/* Botones de 1 clic para la fundacion */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-indigo-100">
                  Reportar avance rapido:
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleRegistrarAvance(
                        estado
                          ? Math.max(1, Math.round(estado.metaObjetivo * 0.5))
                          : 50
                      )
                    }
                    disabled={loading || !estado || estado.liberado}
                    className="py-3 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 disabled:opacity-40 text-cyan-100 font-bold text-xs transition cursor-pointer"
                  >
                    + Confirmar 50% de Entrega
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRegistrarAvance(
                        estado
                          ? Math.max(
                              1,
                              estado.metaObjetivo - estado.avanceActual
                            )
                          : 100
                      )
                    }
                    disabled={loading || !estado || estado.liberado}
                    className="py-3 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 disabled:opacity-40 text-zinc-950 font-extrabold text-xs shadow-lg shadow-cyan-500/20 transition cursor-pointer"
                  >
                    ✓ Completar el 100% Ahora
                  </button>
                </div>
              </div>

              {/* Opcion manual sencilla */}
              <div className="pt-2">
                <label className="block text-xs font-medium text-indigo-200/80 mb-1.5">
                  O escribe cuantas unidades entregaste hoy:
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    value={incremento}
                    onChange={(e) => setIncremento(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleRegistrarAvance()}
                    disabled={loading || !estado || estado.liberado}
                    className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white font-bold text-xs whitespace-nowrap transition cursor-pointer"
                  >
                    Sumar unidades
                  </button>
                </div>
              </div>
            </div>

            {/* Caja Final de Desembolso */}
            <div className="p-5 rounded-2xl bg-black/35 border border-white/15 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-indigo-200">Estado para cobrar:</span>
                <span
                  className={
                    estado && estado.avanceActual >= estado.metaObjetivo
                      ? "text-emerald-300 font-bold"
                      : "text-amber-300 font-semibold"
                  }
                >
                  {estado && estado.avanceActual >= estado.metaObjetivo
                    ? "¡Listo! Ya puedes recibir el dinero"
                    : "Falta completar el 100% de entregas"}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLiberarFondos}
                disabled={
                  loading ||
                  !estado ||
                  estado.liberado ||
                  estado.avanceActual < estado.metaObjetivo
                }
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 disabled:opacity-35 text-zinc-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                {estado
                  ? `Recibir ${formatCop(xlmToCop(estado.montoRetenidoXlm))} Ahora`
                  : "Recibir Fondos de la Donacion"}
              </button>
            </div>
          </div>
        </div>

        {/* Historial sencillo */}
        {historial.length > 0 && (
          <section className="p-6 rounded-3xl bg-white/[0.06] backdrop-blur-2xl border border-white/15 space-y-3">
            <h3 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-300" />
              Comprobantes de Movimientos Realizados
            </h3>
            <div className="divide-y divide-white/10">
              {historial.map((item, idx) => (
                <div
                  key={idx}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="font-bold text-white">{item.accion}</span>
                    <span className="text-indigo-200/70">· {item.hora}</span>
                  </div>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${item.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-300 hover:underline font-semibold inline-flex items-center gap-1"
                  >
                    Ver recibo digital <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}