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

export default function Home() {
  const [wallet, setWallet] = useState<string>("");
  const [demoKeypair, setDemoKeypair] = useState<StellarSdk.Keypair | null>(null);
  const [estado, setEstado] = useState<CampanaEstado | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [txHash, setTxHash] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const [titulo, setTitulo] = useState("Kits Escolares y Nutricion Bogota");
  const [fundacion, setFundacion] = useState("");
  const [verificador, setVerificador] = useState("");
  const [montoXlm, setMontoXlm] = useState("50");
  const [metaObjetivo, setMetaObjetivo] = useState("100");
  const [incremento, setIncremento] = useState("50");

  const server = new StellarSdk.rpc.Server(RPC_URL);

  const conectarFreighter = async () => {
    setErrorMsg("");
    try {
      const conn = await isConnected();
      if (!conn.isConnected) {
        setErrorMsg("No se detecto Freighter. Usa el boton 'Wallet Testnet 1-Clic' al lado.");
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
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Error conectando wallet");
    }
  };

  const crearWalletDemoTestnet = async () => {
    setLoading(true);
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
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Error fondeando cuenta Testnet");
    } finally {
      setLoading(false);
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
      // Aun no hay campana creada en el contrato
    }
  }, [wallet]);

  useEffect(() => {
    leerEstadoContrato();
  }, [leerEstadoContrato]);

  const ejecutarContrato = async (operation: StellarSdk.xdr.Operation) => {
    if (!wallet) {
      setErrorMsg("Conecta Freighter o genera una Wallet Testnet 1-Clic primero.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setTxHash("");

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

      setTxHash(sendResponse.hash);
      await leerEstadoContrato();
    } catch (e: unknown) {
      setErrorMsg(
        e instanceof Error ? e.message : "Error ejecutando transaccion"
      );
    } finally {
      setLoading(false);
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
    await ejecutarContrato(op);
  };

  const handleRegistrarAvance = async () => {
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const op = contract.call(
      "registrar_avance",
      StellarSdk.nativeToScVal(parseInt(incremento, 10), { type: "u32" })
    );
    await ejecutarContrato(op);
  };

  const handleLiberarFondos = async () => {
    const contract = new StellarSdk.Contract(CONTRACT_ID);
    const op = contract.call("liberar_fondos");
    await ejecutarContrato(op);
  };

  const porcentaje =
    estado && estado.metaObjetivo > 0
      ? Math.min(
          100,
          Math.round((estado.avanceActual / estado.metaObjetivo) * 100)
        )
      : 0;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold mb-2">
              <ShieldCheck className="w-4 h-4" />
              STELLAR BUILDER DAY · RETO AVANZADO (SOROBAN ESCROW)
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              Raiz: Donacion Liberada por Metas
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Contrato en Testnet:{" "}
              <a
                href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:underline font-mono text-xs inline-flex items-center gap-1"
              >
                {CONTRACT_ID.slice(0, 12)}...{CONTRACT_ID.slice(-8)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={crearWalletDemoTestnet}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-sm transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {demoKeypair
                ? `Testnet: ${wallet.slice(0, 5)}...${wallet.slice(-5)}`
                : "Wallet Testnet 1-Clic"}
            </button>
            <button
              onClick={conectarFreighter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              {wallet && !demoKeypair
                ? `${wallet.slice(0, 6)}...${wallet.slice(-6)}`
                : "Conectar Freighter"}
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            {errorMsg}
          </div>
        )}
        {txHash && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between">
            <span>Transaccion confirmada en Stellar Testnet.</span>
            <a
              href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold inline-flex items-center gap-1"
            >
              Ver en Stellar Expert <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}

        <section className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-rose-400" />
              Estado de Custodia On-Chain
            </h2>
            <button
              onClick={leerEstadoContrato}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Actualizar
            </button>
          </div>

          {estado ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-zinc-400">
                    Campana Activa
                  </p>
                  <p className="text-2xl font-bold text-white">
                    {estado.titulo}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="px-4 py-2 rounded-xl bg-zinc-950 border border-zinc-800">
                    <p className="text-xs text-zinc-400">Aporte en Custodia</p>
                    <p className="text-lg font-bold text-emerald-400">
                      {estado.montoRetenido} XLM
                    </p>
                  </div>
                  <div
                    className={`px-4 py-2 rounded-xl border flex items-center gap-2 font-semibold text-sm ${
                      estado.liberado
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                        : "bg-amber-500/10 border-amber-500/30 text-amber-300"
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

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-300 font-medium">
                    Avance verificado: {estado.avanceActual} /{" "}
                    {estado.metaObjetivo} unidades
                  </span>
                  <span className="font-bold text-emerald-400">
                    {porcentaje}%
                  </span>
                </div>
                <div className="w-full h-4 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-emerald-400 transition-all duration-500"
                    style={{ width: `${porcentaje}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-zinc-400 text-sm">
              Aun no hay ninguna donacion activa en el contrato. Crea la
              primera en el panel izquierdo.
            </p>
          )}
        </section>

        <div className="grid md:grid-cols-2 gap-6">
          <form
            onSubmit={handleCrearDonacion}
            className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4"
          >
            <h3 className="text-lg font-semibold text-white">
              1. Portal del Donante (Bloquear Aporte)
            </h3>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Nombre de la meta / programa
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Monto a retener (XLM)
                </label>
                <input
                  type="number"
                  value={montoXlm}
                  onChange={(e) => setMontoXlm(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Meta verificable (ej. 100)
                </label>
                <input
                  type="number"
                  value={metaObjetivo}
                  onChange={(e) => setMetaObjetivo(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Wallet de la Fundacion (G...)
              </label>
              <input
                type="text"
                value={fundacion}
                onChange={(e) => setFundacion(e.target.value)}
                placeholder="G..."
                required
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Wallet del Verificador Autorizado (G...)
              </label>
              <input
                type="text"
                value={verificador}
                onChange={(e) => setVerificador(e.target.value)}
                placeholder="G..."
                required
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !wallet}
              className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold text-sm transition cursor-pointer"
            >
              {loading ? "Procesando en Soroban..." : "Depositar en Custodia"}
            </button>
          </form>

          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white">
                2. Verificacion de Impacto y Desembolso
              </h3>
              <p className="text-xs text-zinc-400">
                Solo la wallet verificadora autorizada puede reportar entregas
                validadas en terreno.
              </p>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Incremento verificado a sumar
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={incremento}
                    onChange={(e) => setIncremento(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleRegistrarAvance}
                    disabled={loading || !estado || estado.liberado}
                    className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm whitespace-nowrap cursor-pointer"
                  >
                    + Registrar Avance
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-800 space-y-3">
              <p className="text-xs text-zinc-400">
                Cuando el avance alcance el 100% de la meta, el contrato
                permite transferir los fondos retenidos a la fundacion.
              </p>
              <button
                type="button"
                onClick={handleLiberarFondos}
                disabled={
                  loading ||
                  !estado ||
                  estado.liberado ||
                  estado.avanceActual < estado.metaObjetivo
                }
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Liberar Fondos a la Fundacion
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
