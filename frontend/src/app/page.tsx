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
  Copy,
  Check,
  ArrowRight,
  Clock,
  Building2,
  UserCheck,
  Coins,
  Layers,
  Globe,
  Award,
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

interface CampanaEstado {
  titulo: string;
  donante: string;
  fundacion: string;
  verificador: string;
  montoRetenido: number;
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
  const [balanceXlm, setBalanceXlm] = useState<string>("");
  const [demoKeypair, setDemoKeypair] = useState<StellarSdk.Keypair | null>(null);
  const [estado, setEstado] = useState<CampanaEstado | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingLabel, setLoadingLabel] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [historial, setHistorial] = useState<TxLog[]>([]);
  const [copiedKey, setCopiedKey] = useState<string>("");

  const [titulo, setTitulo] = useState("Kits Escolares y Nutricion Bogota");
  const [fundacion, setFundacion] = useState("");
  const [verificador, setVerificador] = useState("");
  const [montoXlm, setMontoXlm] = useState("50");
  const [metaObjetivo, setMetaObjetivo] = useState("100");
  const [incremento, setIncremento] = useState("50");

  const server = new StellarSdk.rpc.Server(RPC_URL);

  const copiarTexto = (texto: string, key: string) => {
    navigator.clipboard.writeText(texto);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1800);
  };

  const actualizarSaldo = useCallback(async (addr: string) => {
    try {
      const horizon = new StellarSdk.Horizon.Server("https://horizon-testnet.stellar.org");
      const acc = await horizon.loadAccount(addr);
      const native = acc.balances.find((b) => b.asset_type === "native");
      if (native) {
        setBalanceXlm(Number(native.balance).toLocaleString("es-CO", { maximumFractionDigits: 1 }));
      }
    } catch {
      setBalanceXlm("");
    }
  }, []);

  const conectarFreighter = async () => {
    setErrorMsg("");
    try {
      const conn = await isConnected();
      if (!conn.isConnected) {
        setErrorMsg("No se detecto Freighter. Usa el boton 'Wallet Testnet 1-Clic' para probar al instante.");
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
      setErrorMsg(e instanceof Error ? e.message : "Error conectando wallet");
    }
  };

  const crearWalletDemoTestnet = async () => {
    setLoading(true);
    setLoadingLabel("Generando cuenta y solicitando 10,000 XLM en Testnet...");
    setErrorMsg("");
    try {
      const kp = StellarSdk.Keypair.random();
      const pub = kp.publicKey();
      const res = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(pub)}`);
      if (!res.ok) throw new Error("Friendbot no respondio. Intenta de nuevo.");
      setDemoKeypair(kp);
      setWallet(pub);
      setVerificador(pub);
      setFundacion(pub);
      await actualizarSaldo(pub);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Error fondeando cuenta Testnet");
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
          montoRetenido: Number(raw.monto_retenido) / 10_000_000,
          metaObjetivo: Number(raw.meta_objetivo),
          avanceActual: Number(raw.avance_actual),
          liberado: Boolean(raw.liberado),
        });
      }
    } catch {
      // Aun no hay campana creada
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
      setErrorMsg("Conecta Freighter o genera una Wallet Testnet 1-Clic primero.");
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
        throw new Error("La transaccion fue rechazada por la red.");
      }

      let statusResponse = await server.getTransaction(sendResponse.hash);
      while (statusResponse.status === "NOT_FOUND") {
        await new Promise((r) => setTimeout(r, 1500));
        statusResponse = await server.getTransaction(sendResponse.hash);
      }

      if (statusResponse.status !== "SUCCESS") {
        throw new Error("Fallo la ejecucion en el contrato Soroban.");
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
        e instanceof Error ? e.message : "Error ejecutando transaccion"
      );
    } finally {
      setLoading(false);
      setLoadingLabel("");
    }
  };

  const handleCrearDonacion = async (e: React.FormEvent) => {
    e.preventDefault();
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const stroops = BigInt(Math.round(parseFloat(montoXlm) * 10_000_000));

    const op = contract.call(
      "crear_donacion",
      StellarSdk.nativeToScVal(titulo, { type: "string" }),
      StellarSdk.nativeToScVal(wallet, { type: "address" }),
      StellarSdk.nativeToScVal(fundacion.trim(), { type: "address" }),
      StellarSdk.nativeToScVal(verificador.trim(), { type: "address" }),
      StellarSdk.nativeToScVal(XLM_SAC, { type: "address" }),
      StellarSdk.nativeToScVal(stroops, { type: "i128" }),
      StellarSdk.nativeToScVal(parseInt(metaObjetivo, 10), { type: "u32" })
    );
    await ejecutarContrato(op, `Deposito en Escrow (${montoXlm} XLM)`);
  };

  const handleRegistrarAvance = async () => {
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const op = contract.call(
      "registrar_avance",
      StellarSdk.nativeToScVal(parseInt(incremento, 10), { type: "u32" })
    );
    await ejecutarContrato(op, `Verificacion de avance (+${incremento})`);
  };

  const handleLiberarFondos = async () => {
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const op = contract.call("liberar_fondos");
    await ejecutarContrato(op, "Desembolso final a Fundacion");
  };

  const porcentaje =
    estado && estado.metaObjetivo > 0
      ? Math.min(
          100,
          Math.round((estado.avanceActual / estado.metaObjetivo) * 100)
        )
      : 0;

  const pasoActual = !estado ? 1 : !estado.liberado ? 2 : 3;

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#1a1446] to-[#0d2b2a] text-white relative overflow-x-hidden selection:bg-fuchsia-500/30">
      {/* Esferas luminosas de color */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-[34rem] h-[34rem] bg-fuchsia-600/20 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 -right-24 w-[30rem] h-[30rem] bg-cyan-500/20 rounded-full blur-[120px]" />
        <div className="absolute -bottom-32 left-10 w-[32rem] h-[32rem] bg-emerald-500/20 rounded-full blur-[120px]" />
      </div>

      {/* Barra Superior de Navegacion */}
      <nav className="relative border-b border-white/10 bg-white/[0.03] backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-fuchsia-500/30">
              <HeartHandshake className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent">
                RAIZ PROTOCOL
              </span>
              <p className="text-[11px] text-indigo-200/70">
                Filantropia Programable en Stellar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {wallet && balanceXlm && (
              <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
                <p className="text-[10px] uppercase tracking-wider text-cyan-200/80">
                  Balance Testnet
                </p>
                <p className="text-sm font-extrabold text-emerald-300">
                  {balanceXlm} XLM
                </p>
              </div>
            )}
            <button
              onClick={crearWalletDemoTestnet}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 hover:brightness-110 text-zinc-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-orange-500/25 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {demoKeypair
                ? `${wallet.slice(0, 5)}...${wallet.slice(-5)}`
                : "Wallet Testnet 1-Clic"}
            </button>
            <button
              onClick={conectarFreighter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm backdrop-blur-md transition cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-cyan-300" />
              {wallet && !demoKeypair
                ? `${wallet.slice(0, 6)}...${wallet.slice(-6)}`
                : "Freighter"}
            </button>
          </div>
        </div>
      </nav>

      <div className="relative max-w-6xl mx-auto px-6 py-8 md:py-10 space-y-8">
        {/* Hero Banner */}
        <section className="p-7 md:p-9 rounded-3xl bg-gradient-to-r from-violet-600/25 via-fuchsia-600/20 to-cyan-600/25 border border-white/15 backdrop-blur-2xl shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-cyan-200 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              STELLAR BUILDER DAY · RETO AVANZADO SOROBAN
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
              Donaciones con{" "}
              <span className="bg-gradient-to-r from-amber-300 via-pink-300 to-cyan-300 bg-clip-text text-transparent">
                impacto verificado
              </span>{" "}
              antes de liberar cada peso.
            </h1>
            <p className="text-sm md:text-base text-indigo-100/80 leading-relaxed">
              Los aportes quedan custodiados en un contrato inteligente de
              Soroban y se transfieren automaticamente a la fundacion cuando se
              certifica el 100% de la meta social.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-black/30 border border-white/15 space-y-3 min-w-[270px]">
            <div className="flex items-center justify-between text-xs text-indigo-200">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-300" /> Red Activa
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 font-bold">
                Stellar Testnet
              </span>
            </div>
            <div>
              <p className="text-[11px] text-indigo-200/70 mb-1">
                Smart Contract ID
              </p>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-cyan-200">
                <span>
                  {CONTRACT_ID.slice(0, 10)}...{CONTRACT_ID.slice(-8)}
                </span>
                <button
                  onClick={() => copiarTexto(CONTRACT_ID, "contract")}
                  className="hover:text-white cursor-pointer"
                  title="Copiar Contract ID"
                >
                  {copiedKey === "contract" ? (
                    <Check className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <a
              href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-center text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition"
            >
              Auditar contrato en Stellar Expert{" "}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        {/* Stepper Visual de 3 Etapas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              num: 1,
              titulo: "1. Bloqueo en Custodia",
              desc: "El donante deposita XLM en el contrato no custodial.",
              color: "from-pink-500 to-rose-500",
            },
            {
              num: 2,
              titulo: "2. Auditoria en Terreno",
              desc: "El verificador certifica entregas hasta llegar al 100%.",
              color: "from-violet-500 to-cyan-500",
            },
            {
              num: 3,
              titulo: "3. Liberacion Automatica",
              desc: "El contrato desembolsa los fondos a la fundacion.",
              color: "from-emerald-400 to-teal-500",
            },
          ].map((step) => {
            const activo = pasoActual >= step.num;
            return (
              <div
                key={step.num}
                className={`p-5 rounded-2xl border backdrop-blur-xl transition ${
                  activo
                    ? "bg-white/10 border-white/25 shadow-lg"
                    : "bg-white/[0.03] border-white/10 opacity-60"
                }`}
              >
                <div className="flex items-center gap-3 mb-1.5">
                  <span
                    className={`w-7 h-7 rounded-xl bg-gradient-to-br ${step.color} text-white text-xs font-black flex items-center justify-center shadow`}
                  >
                    {step.num}
                  </span>
                  <span className="font-bold text-sm text-white">
                    {step.titulo}
                  </span>
                </div>
                <p className="text-xs text-indigo-100/75 pl-10">{step.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Alertas de estado */}
        {loadingLabel && (
          <div className="p-4 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-sm flex items-center gap-3 backdrop-blur-xl">
            <RefreshCw className="w-4 h-4 animate-spin text-cyan-300" />
            <span className="font-medium">{loadingLabel}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-sm backdrop-blur-xl">
            {errorMsg}
          </div>
        )}

        {/* Boveda de Custodia On-Chain */}
        <section className="p-6 md:p-8 rounded-3xl bg-white/[0.07] backdrop-blur-2xl border border-white/15 shadow-2xl space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold flex items-center gap-2.5 text-white">
              <Layers className="w-5 h-5 text-cyan-300" />
              Estado de la Boveda On-Chain
            </h2>
            <button
              onClick={leerEstadoContrato}
              className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Actualizar
            </button>
          </div>

          {estado ? (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <Award className="w-3.5 h-3.5" /> Campana Auditada en Vivo
                  </span>
                  <h3 className="text-2xl md:text-3xl font-black text-white mt-1">
                    {estado.titulo}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-5 py-3 rounded-2xl bg-black/35 border border-white/15">
                    <p className="text-xs text-indigo-200/80 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-300" /> Fondos en
                      Custodia
                    </p>
                    <p className="text-2xl font-black text-emerald-300">
                      {estado.montoRetenido} XLM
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
                        <Unlock className="w-4 h-4" /> FONDOS LIBERADOS
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" /> RETENIDO EN ESCROW
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Barra de Progreso Colorida */}
              <div className="p-5 rounded-2xl bg-black/30 border border-white/10 space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-indigo-100 font-medium">
                    Progreso verificado:{" "}
                    <strong className="text-white">
                      {estado.avanceActual}
                    </strong>{" "}
                    /{" "}
                    <strong className="text-white">
                      {estado.metaObjetivo}
                    </strong>{" "}
                    unidades entregadas
                  </span>
                  <span className="px-3 py-1 rounded-full bg-gradient-to-r from-fuchsia-500/30 to-emerald-500/30 border border-white/20 text-white font-extrabold text-xs">
                    {porcentaje}%
                  </span>
                </div>
                <div className="w-full h-4 bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 via-amber-400 to-emerald-400 transition-all duration-700"
                    style={{ width: `${porcentaje}%` }}
                  />
                </div>
              </div>

              {/* Actores On-Chain */}
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                  <p className="text-[11px] text-pink-200/80 flex items-center gap-1 font-semibold">
                    <Wallet className="w-3.5 h-3.5" /> Donante
                  </p>
                  <p className="text-xs font-mono text-white/90 mt-1 truncate">
                    {estado.donante}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                  <p className="text-[11px] text-cyan-200/80 flex items-center gap-1 font-semibold">
                    <Building2 className="w-3.5 h-3.5" /> Fundacion Beneficiaria
                  </p>
                  <p className="text-xs font-mono text-white/90 mt-1 truncate">
                    {estado.fundacion}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
                  <p className="text-[11px] text-emerald-200/80 flex items-center gap-1 font-semibold">
                    <UserCheck className="w-3.5 h-3.5" /> Verificador Autorizado
                  </p>
                  <p className="text-xs font-mono text-white/90 mt-1 truncate">
                    {estado.verificador}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-black/25 border border-dashed border-white/20 text-center space-y-2">
              <p className="text-white font-semibold">
                No hay ninguna donacion activa en este momento
              </p>
              <p className="text-xs text-indigo-200/75">
                Conecta tu wallet arriba y crea una campana en el panel
                izquierdo para bloquear fondos en Soroban.
              </p>
            </div>
          )}
        </section>

        {/* Dos Columnas: Donante y Verificador */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Portal Donante */}
          <form
            onSubmit={handleCrearDonacion}
            className="p-6 md:p-7 rounded-3xl bg-white/[0.07] backdrop-blur-2xl border border-white/15 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">
                1. Portal del Donante
              </h3>
              <span className="text-xs px-3 py-1 rounded-full bg-pink-500/20 text-pink-200 border border-pink-400/30 font-semibold">
                Crear Custodia
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                Nombre del programa social
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-pink-400 focus:outline-none text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-indigo-100">
                    Monto (XLM)
                  </label>
                  <div className="flex gap-1">
                    {["10", "50", "100"].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMontoXlm(val)}
                        className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  value={montoXlm}
                  onChange={(e) => setMontoXlm(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-pink-400 focus:outline-none text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                  Meta verificable
                </label>
                <input
                  type="number"
                  value={metaObjetivo}
                  onChange={(e) => setMetaObjetivo(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-pink-400 focus:outline-none text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                Wallet de la Fundacion (G...)
              </label>
              <input
                type="text"
                value={fundacion}
                onChange={(e) => setFundacion(e.target.value)}
                placeholder="G..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs font-mono text-cyan-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                Wallet del Verificador Autorizado (G...)
              </label>
              <input
                type="text"
                value={verificador}
                onChange={(e) => setVerificador(e.target.value)}
                placeholder="G..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs font-mono text-cyan-100"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !wallet}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-orange-400 hover:brightness-110 disabled:opacity-40 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-pink-500/25 transition cursor-pointer"
            >
              Depositar en Custodia <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Panel Verificador / Desembolso */}
          <div className="p-6 md:p-7 rounded-3xl bg-white/[0.07] backdrop-blur-2xl border border-white/15 flex flex-col justify-between space-y-6 shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-white">
                  2. Verificacion y Liberacion
                </h3>
                <span className="text-xs px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 font-semibold">
                  Auditoria On-Chain
                </span>
              </div>
              <p className="text-xs text-indigo-100/80 leading-relaxed">
                El verificador autorizado firma cada avance comprobado en
                campo. Ningun fondo puede retirarse antes de alcanzar el 100%.
              </p>

              <div>
                <label className="block text-xs font-semibold text-indigo-100 mb-1.5">
                  Unidades verificadas a sumar
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={incremento}
                    onChange={(e) => setIncremento(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={handleRegistrarAvance}
                    disabled={loading || !estado || estado.liberado}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 disabled:opacity-40 text-zinc-950 font-extrabold text-sm whitespace-nowrap shadow-lg shadow-cyan-500/20 transition cursor-pointer"
                  >
                    + Certificar Avance
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-black/30 border border-white/15 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-indigo-200">Estado de meta:</span>
                <span
                  className={
                    estado && estado.avanceActual >= estado.metaObjetivo
                      ? "text-emerald-300 font-bold"
                      : "text-amber-300 font-semibold"
                  }
                >
                  {estado && estado.avanceActual >= estado.metaObjetivo
                    ? "Lista para desembolso (100%)"
                    : "Esperando verificacion al 100%"}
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
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 disabled:opacity-35 text-zinc-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Liberar Fondos a la Fundacion
              </button>
            </div>
          </div>
        </div>

        {/* Bitacora de Transacciones */}
        {historial.length > 0 && (
          <section className="p-6 rounded-3xl bg-white/[0.06] backdrop-blur-2xl border border-white/15 space-y-3">
            <h3 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-300" />
              Historial de Transacciones Confirmadas en Stellar Testnet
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
                    className="text-cyan-300 hover:underline font-mono inline-flex items-center gap-1"
                  >
                    {item.hash.slice(0, 10)}...{item.hash.slice(-8)}
                    <ExternalLink className="w-3 h-3" />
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
