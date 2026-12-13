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
        setErrorMsg("No se detecto Freighter. Usa 'Wallet Testnet 1-Clic' para probar al instante.");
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
    setLoadingLabel("Creando y fondeando wallet en Testnet...");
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
    <main className="min-h-screen bg-[#09090b] text-zinc-100 relative overflow-x-hidden selection:bg-emerald-500/30">
      {/* Efectos ambientales de fondo */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl" />
        <div className="absolute top-20 right-0 w-[30rem] h-[30rem] bg-emerald-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-6xl mx-auto px-6 py-8 md:py-10 space-y-8">
        {/* Navbar / Header */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 p-6 rounded-3xl bg-zinc-900/70 backdrop-blur-xl border border-zinc-800/80 shadow-2xl">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-rose-500/15 to-amber-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
              STELLAR BUILDER DAY · SOROBAN SMART ESCROW
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent">
              Raiz · Impacto Verificable
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950/90 border border-zinc-800 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Testnet: {CONTRACT_ID.slice(0, 8)}...{CONTRACT_ID.slice(-6)}
                <button
                  onClick={() => copiarTexto(CONTRACT_ID, "contract")}
                  className="text-zinc-400 hover:text-white ml-1 cursor-pointer"
                  title="Copiar Contract ID"
                >
                  {copiedKey === "contract" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </span>
              <a
                href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:text-emerald-300 font-medium inline-flex items-center gap-1 transition"
              >
                Auditar en Stellar Expert <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {wallet && balanceXlm && (
              <div className="px-4 py-2 rounded-2xl bg-zinc-950/90 border border-zinc-800 text-right">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Saldo disponible
                </p>
                <p className="text-sm font-bold text-emerald-400">
                  {balanceXlm} XLM
                </p>
              </div>
            )}
            <button
              onClick={crearWalletDemoTestnet}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-zinc-950 font-bold text-sm shadow-lg shadow-amber-500/10 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {demoKeypair
                ? `${wallet.slice(0, 5)}...${wallet.slice(-5)}`
                : "Wallet Testnet 1-Clic"}
            </button>
            <button
              onClick={conectarFreighter}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm shadow-lg shadow-emerald-500/10 transition cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              {wallet && !demoKeypair
                ? `${wallet.slice(0, 6)}...${wallet.slice(-6)}`
                : "Conectar Freighter"}
            </button>
          </div>
        </header>

        {/* Barra de progreso de 3 pasos del ciclo Escrow */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              num: 1,
              titulo: "Custodia Bloqueada",
              desc: "El donante deposita XLM en el contrato Soroban",
            },
            {
              num: 2,
              titulo: "Verificacion de Hitos",
              desc: "El auditor certifica entregas hasta llegar al 100%",
            },
            {
              num: 3,
              titulo: "Desembolso Automatico",
              desc: "El contrato transfiere los fondos a la fundacion",
            },
          ].map((step) => {
            const activo = pasoActual >= step.num;
            return (
              <div
                key={step.num}
                className={`p-4 rounded-2xl border transition ${
                  activo
                    ? "bg-zinc-900/90 border-emerald-500/40"
                    : "bg-zinc-900/40 border-zinc-800/60 opacity-60"
                }`}
              >
                <div className="flex items-center gap-2.5 mb-1">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                      activo
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {step.num}
                  </span>
                  <span className="font-semibold text-sm text-white">
                    {step.titulo}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 pl-8">{step.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Notificaciones */}
        {loadingLabel && (
          <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-sm flex items-center gap-3">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>{loadingLabel}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Tablero Principal On-Chain */}
        <section className="p-6 md:p-8 rounded-3xl bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2 text-white">
              <HeartHandshake className="w-5 h-5 text-rose-400" />
              Boveda de Custodia On-Chain
            </h2>
            <button
              onClick={leerEstadoContrato}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sincronizar
            </button>
          </div>

          {estado ? (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-rose-400">
                    Programa Social Auditado
                  </span>
                  <h3 className="text-2xl md:text-3xl font-bold text-white mt-0.5">
                    {estado.titulo}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-5 py-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                    <p className="text-xs text-zinc-400 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-emerald-400" /> Capital
                      en Boveda
                    </p>
                    <p className="text-2xl font-extrabold text-emerald-400">
                      {estado.montoRetenido} XLM
                    </p>
                  </div>

                  <div
                    className={`px-4 py-3 rounded-2xl border flex items-center gap-2 font-bold text-xs tracking-wide ${
                      estado.liberado
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    }`}
                  >
                    {estado.liberado ? (
                      <>
                        <Unlock className="w-4 h-4" /> FONDOS LIBERADOS
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" /> BLOQUEADO EN ESCROW
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Barra de Progreso */}
              <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 space-y-2.5">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-zinc-300 font-medium">
                    Impacto verificado:{" "}
                    <strong className="text-white">
                      {estado.avanceActual}
                    </strong>{" "}
                    de{" "}
                    <strong className="text-white">
                      {estado.metaObjetivo}
                    </strong>{" "}
                    entregas certificadas
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-xs">
                    {porcentaje}% completado
                  </span>
                </div>
                <div className="w-full h-4 bg-zinc-900 rounded-full overflow-hidden p-0.5 border border-zinc-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-700"
                    style={{ width: `${porcentaje}%` }}
                  />
                </div>
              </div>

              {/* Roles On-Chain */}
              <div className="grid sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/70">
                  <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <Wallet className="w-3 h-3" /> Donante
                  </p>
                  <p className="text-xs font-mono text-zinc-300 mt-1 truncate">
                    {estado.donante}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/70">
                  <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <Building2 className="w-3 h-3" /> Fundacion Beneficiaria
                  </p>
                  <p className="text-xs font-mono text-zinc-300 mt-1 truncate">
                    {estado.fundacion}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/70">
                  <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Verificador Autorizado
                  </p>
                  <p className="text-xs font-mono text-zinc-300 mt-1 truncate">
                    {estado.verificador}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-zinc-950/60 border border-dashed border-zinc-800 text-center space-y-2">
              <p className="text-zinc-300 font-medium">
                La boveda esta lista para recibir una nueva campana
              </p>
              <p className="text-xs text-zinc-500">
                Conecta tu wallet arriba y bloquea un aporte en el panel
                izquierdo para iniciar la custodia en Soroban.
              </p>
            </div>
          )}
        </section>

        {/* Formularios de Accion */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Panel Donante */}
          <form
            onSubmit={handleCrearDonacion}
            className="p-6 md:p-7 rounded-3xl bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                1. Portal del Donante
              </h3>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20">
                Bloqueo Escrow
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Nombre de la meta social
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-rose-500/50 focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-zinc-400">
                    Aporte (XLM)
                  </label>
                  <div className="flex gap-1">
                    {["10", "50", "100"].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMontoXlm(val)}
                        className="px-1.5 py-0.5 text-[10px] rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-rose-500/50 focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Meta objetivo (unidades)
                </label>
                <input
                  type="number"
                  value={metaObjetivo}
                  onChange={(e) => setMetaObjetivo(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-rose-500/50 focus:outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Direccion de la Fundacion (G...)
              </label>
              <input
                type="text"
                value={fundacion}
                onChange={(e) => setFundacion(e.target.value)}
                placeholder="G..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Direccion del Verificador Autorizado (G...)
              </label>
              <input
                type="text"
                value={verificador}
                onChange={(e) => setVerificador(e.target.value)}
                placeholder="G..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !wallet}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 disabled:opacity-40 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition cursor-pointer"
            >
              Depositar en Custodia <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Panel Verificador / Liberacion */}
          <div className="p-6 md:p-7 rounded-3xl bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 flex flex-col justify-between space-y-6 shadow-xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">
                  2. Oraculo / Verificador
                </h3>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-300 border border-sky-500/20">
                  require_auth()
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Solo la cuenta verificadora registrada en el contrato puede
                firmar avances reales de entrega en terreno.
              </p>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Unidades verificadas a reportar
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={incremento}
                    onChange={(e) => setIncremento(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleRegistrarAvance}
                    disabled={loading || !estado || estado.liberado}
                    className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-zinc-950 font-bold text-sm whitespace-nowrap transition cursor-pointer"
                  >
                    + Certificar Avance
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Condicion de desembolso:</span>
                <span
                  className={
                    estado && estado.avanceActual >= estado.metaObjetivo
                      ? "text-emerald-400 font-semibold"
                      : "text-amber-400"
                  }
                >
                  {estado && estado.avanceActual >= estado.metaObjetivo
                    ? "Meta cumplida (100%)"
                    : "Pendiente de alcanzar 100%"}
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
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-35 text-zinc-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/15 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Liberar Fondos a la Fundacion
              </button>
            </div>
          </div>
        </div>

        {/* Bitacora de Transacciones On-Chain */}
        {historial.length > 0 && (
          <section className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-3">
            <h3 className="text-sm font-bold text-zinc-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Bitacora de Transacciones Confirmadas en Esta Sesion
            </h3>
            <div className="divide-y divide-zinc-800/80">
              {historial.map((item, idx) => (
                <div
                  key={idx}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="font-semibold text-white">
                      {item.accion}
                    </span>
                    <span className="text-zinc-500">· {item.hora}</span>
                  </div>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${item.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:underline font-mono inline-flex items-center gap-1"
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
