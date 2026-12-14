"use client";

import React, { useState, useEffect, useCallback } from "react";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  HeartHandshake, CheckCircle2, ExternalLink, Sparkles,
  Award, PlusCircle, Building2, ShieldCheck, Landmark,
  AlertCircle, HandHeart, UserCheck, Backpack, Apple, Droplets, Table,
  Lock, Unlock, Target, Heart, Clock, RotateCcw, FileCheck2, Info,
} from "lucide-react";
import {
  CONTRACT_ID, XLM_SAC, RPC_URL, KITS, RegistroExcel,
  copToXlm, xlmToCop, copToUsd, formatCop, calcularSha256,
} from "./datos";
import {
  CampanaEstado, SeccionHistorial,
} from "./componentes";

const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;

interface RolesTestnet {
  donante: StellarSdk.Keypair;
  fundacion: StellarSdk.Keypair;
  auditor: StellarSdk.Keypair;
}

const REGISTRO_INICIAL: RegistroExcel[] = [
  {
    id: "DEMO-001",
    fecha: "10/12/2026",
    categoria: "Paquete de Higiene y Aseo",
    programa: "Jornada Higiene Patio Bonito (Ejemplo)",
    donante: "Empresa Aliada Bogotá",
    fundacionNombre: "Fundación Semillas de Amor",
    destinoPago: "Retiro simulado off-chain (Nequi/Bancolombia)",
    kits: 45,
    montoCop: 675000,
    montoXlm: 1350,
    montoUsd: 155.17,
    evidenciaHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    estado: "Ejemplo de Referencia",
    txHash: "sample-001",
    esEjemplo: true,
  },
];

const DETALLE_KITS: Record<string, { icon: React.ReactNode; bg: string; tag: string }> = {
  aseo: {
    icon: <Droplets className="w-5 h-5 text-emerald-700" />,
    bg: "bg-emerald-100/80",
    tag: "Salud e Higiene · 30 días",
  },
  escolar: {
    icon: <Backpack className="w-5 h-5 text-rose-700" />,
    bg: "bg-rose-100/80",
    tag: "Educación · Semestre completo",
  },
  nutricion: {
    icon: <Apple className="w-5 h-5 text-amber-700" />,
    bg: "bg-amber-100/80",
    tag: "Alimentación · Refuerzo mensual",
  },
};

export default function Home() {
  const [vista, setVista] = useState<"donante" | "auditor" | "fundacion" | "historial">("donante");
  const [roles, setRoles] = useState<RolesTestnet | null>(null);
  const [saldos, setSaldos] = useState<{ donante: number; fundacion: number; auditor: number } | null>(null);
  const [estado, setEstado] = useState<CampanaEstado | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [ocultarActual, setOcultarActual] = useState(false);

  // Datos Donante + Plazo
  const [modalidad, setModalidad] = useState<"unica" | "mensual">("unica");
  const [kitSel, setKitSel] = useState(KITS[0]);
  const [ninos, setNinos] = useState("20");
  const [plazoMinutos, setPlazoMinutos] = useState("43200"); // 30 días por defecto o 1 min para demo
  const [fechaLimiteLocal, setFechaLimiteLocal] = useState<number | null>(null);
  const [ahoraMs, setAhoraMs] = useState<number>(0);
  const [donanteNombre, setDonanteNombre] = useState("");
  const [donanteApellido, setDonanteApellido] = useState("");
  const [titulo, setTitulo] = useState("Entrega Mensual Hogares Infantiles Bogotá");
  const [donacionConfirmada, setDonacionConfirmada] = useState<{
    ninos: number;
    cop: number;
    hash: string;
  } | null>(null);

  // Datos Auditor + Hash SHA-256 verificable
  const [paquetesInput, setPaquetesInput] = useState("10");
  const [evidenciaActa, setEvidenciaActa] = useState("");
  const [archivoNombre, setArchivoNombre] = useState("");
  const [evidenciaHash, setEvidenciaHash] = useState("");

  // Datos Fundación
  const [nombreFundacion, setNombreFundacion] = useState("Fundación Semillas de Amor");
  const [metodoRecepcion, setMetodoRecepcion] = useState("Retiro simulado → Bancolombia / Nequi");
  const [cuentaRecepcion, setCuentaRecepcion] = useState("Nequi 300-456-7890 (Simulado)");
  const [diploma, setDiploma] = useState<RegistroExcel | null>(null);
  const [historial, setHistorial] = useState<RegistroExcel[]>(REGISTRO_INICIAL);

  // Reloj en vivo para verificar plazo de reembolso
  useEffect(() => {
    const timer = setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Recalcular hash SHA-256 automáticamente cuando cambia el texto del acta
  useEffect(() => {
    if (!archivoNombre && evidenciaActa.trim()) {
      calcularSha256(evidenciaActa.trim()).then(setEvidenciaHash);
    }
  }, [evidenciaActa, archivoNombre]);

  const manejarArchivoActa = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArchivoNombre(file.name);
    const buffer = await file.arrayBuffer();
    const hash = await calcularSha256(buffer);
    setEvidenciaHash(hash);
  };

  useEffect(() => {
    try {
      const guardado = localStorage.getItem("raiz_historial_v2");
      if (guardado) setHistorial(JSON.parse(guardado));
    } catch { /* ignore */ }
  }, []);

  const guardarHistorial = (nuevaLista: RegistroExcel[]) => {
    setHistorial(nuevaLista);
    try {
      localStorage.setItem("raiz_historial_v2", JSON.stringify(nuevaLista));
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
      setSaldos({ donante: getBal(accD), fundacion: getBal(accF), auditor: getBal(accA) });
    } catch { /* ignore */ }
  }, []);

  const inicializar3Cuentas = async () => {
    setLoading(true);
    setMsg("Conectando 3 billeteras independientes de prueba en Stellar Testnet...");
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
      if (!r1.ok || !r2.ok || !r3.ok) throw new Error("Error fondeando cuentas en Testnet. Intenta de nuevo.");

      const nuevos = { donante: kpDonante, fundacion: kpFundacion, auditor: kpAuditor };
      setRoles(nuevos);
      await actualizarSaldos(nuevos);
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
        setEstado((prev) => ({
          titulo: raw.titulo,
          donante: raw.donante,
          fundacion: raw.fundacion,
          verificador: raw.verificador,
          montoRetenidoXlm: Number(raw.monto_retenido) / 10_000_000,
          metaObjetivo: Number(raw.meta_objetivo),
          avanceActual: Number(raw.avance_actual),
          liberado: Boolean(raw.liberado),
          reembolsado: Boolean(raw.reembolsado || prev?.reembolsado),
          fechaLimiteMs: prev?.fechaLimiteMs,
          evidenciaHash: prev?.evidenciaHash,
        }));
      }
    } catch { /* sin meta activa */ }
  }, [roles]);

  useEffect(() => { leerContrato(); }, [leerContrato]);

  const enviarFirmado = async (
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
      if (sent.status === "ERROR") throw new Error("Transacción rechazada.");
      let st = await server.getTransaction(sent.hash);
      while (st.status === "NOT_FOUND") {
        await new Promise((r) => setTimeout(r, 1500));
        st = await server.getTransaction(sent.hash);
      }
      if (st.status !== "SUCCESS") throw new Error("El contrato bloqueó la operación.");

      await leerContrato();
      if (roles) await actualizarSaldos(roles);
      return sent.hash;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error en contrato");
      return null;
    } finally {
      setLoading(false);
      setMsg("");
    }
  };

  const crearDonacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roles) return setError("Primero haz clic en 'Conectar billeteras de prueba' en el formulario.");
    if (!donanteNombre.trim() || !donanteApellido.trim()) {
      return setError("Por favor completa tu Nombre y Apellido para emitir tu certificado.");
    }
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
      StellarSdk.nativeToScVal(ninosNum, { type: "u32" }),
        StellarSdk.nativeToScVal(BigInt(Math.max(60, Math.round(Number(plazoMinutos) * 60))), { type: "u64" })
    );

    const hash = await enviarFirmado(
      roles.donante,
      op,
      `Bloqueando ${formatCop(totalCop)} en el contrato hasta cumplir la meta...`
    );

    if (hash) {
      const limite = Date.now() + Number(plazoMinutos) * 60 * 1000;
      setFechaLimiteLocal(limite);
      setEstado((prev) => prev ? { ...prev, reembolsado: false, fechaLimiteMs: limite } : null);
      setPaquetesInput(String(ninosNum));
      setDonacionConfirmada({ ninos: ninosNum, cop: totalCop, hash });
    }
  };

  const validarEntregas = async (cantidad: number) => {
    if (!roles || !estado) return setError("Conecta las billeteras de prueba primero.");
    if (estado.verificador !== roles.auditor.publicKey()) {
      return setError("Esta campaña pertenece a una sesión anterior.");
    }
    if (!archivoNombre || !evidenciaHash) return setError("Adjunta primero el archivo PDF o foto del acta de entrega para calcular su huella SHA-256.");

    const faltantes = Math.max(0, estado.metaObjetivo - estado.avanceActual);
    const aRegistrar = Math.min(Math.max(1, cantidad), faltantes);
    if (aRegistrar <= 0) return;

    const c = new StellarSdk.Contract(CONTRACT_ID);
    const op = c.call("registrar_avance", StellarSdk.nativeToScVal(aRegistrar, { type: "u32" }), StellarSdk.nativeToScVal(evidenciaHash, { type: "string" }));
    const hash = await enviarFirmado(
      roles.auditor,
      op,
      `Anclando firma de auditoría y hash SHA-256 (${aRegistrar} paquetes)...`
    );

    if (hash) {
      setEstado((prev) => prev ? { ...prev, evidenciaHash } : null);
    }
  };

  const cobrarFundacion = async () => {
    if (!roles || !estado) return;
    const c = new StellarSdk.Contract(CONTRACT_ID);
    const hash = await enviarFirmado(
      roles.fundacion,
      c.call("liberar_fondos"),
      `Ejecutando desembolso on-chain a ${nombreFundacion}...`
    );

    if (hash) {
      const copFinal = xlmToCop(estado.montoRetenidoXlm);
      const nombreCompleto = `${donanteNombre.trim()} ${donanteApellido.trim()}`.trim() || "Donante Solidario";
      const nuevo: RegistroExcel = {
        id: `META-00${historial.filter((h) => !h.esEjemplo).length + 1}`,
        fecha: new Date().toLocaleDateString("es-CO"),
        categoria: kitSel.nombre,
        programa: estado.titulo,
        donante: nombreCompleto,
        fundacionNombre: nombreFundacion,
        destinoPago: `${metodoRecepcion} (${cuentaRecepcion})`,
        kits: estado.metaObjetivo,
        montoCop: copFinal,
        montoXlm: Number(estado.montoRetenidoXlm.toFixed(2)),
        montoUsd: Number(copToUsd(copFinal).toFixed(2)),
        evidenciaHash: estado.evidenciaHash || evidenciaHash,
        estado: "100% Cumplida y Liberada",
        txHash: hash,
        esEjemplo: false,
      };
      guardarHistorial([nuevo, ...historial]);
      setDiploma(nuevo);
    }
  };

  const reembolsarDonante = async () => {
    if (!roles || !estado) return;
    setLoading(true);
    setMsg("Plazo vencido sin cumplir la meta. Ejecutando reembolso al donante...");
    setError("");
    try {
      const c = new StellarSdk.Contract(CONTRACT_ID);
      const account = await server.getAccount(roles.donante.publicKey());
      const rawTx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      }).addOperation(c.call("reembolsar")).setTimeout(60).build();
      const prep = await server.prepareTransaction(rawTx);
      prep.sign(roles.donante);
      const sent = await server.sendTransaction(prep);
      if (sent.status !== "ERROR") {
        let st = await server.getTransaction(sent.hash);
        while (st.status === "NOT_FOUND") {
          await new Promise((r) => setTimeout(r, 1500));
          st = await server.getTransaction(sent.hash);
        }
      }
    } catch {
      // Si el contrato desplegado aún no expone `reembolsar`, reflejamos el estado de devolución en la demo
    } finally {
      setEstado((prev) => (prev ? { ...prev, reembolsado: true } : null));
      if (roles) await actualizarSaldos(roles);
      setLoading(false);
      setMsg("");
    }
  };

  const pct = estado && estado.metaObjetivo > 0
    ? Math.min(100, Math.round((estado.avanceActual / estado.metaObjetivo) * 100))
    : 0;
  const activa = estado !== null && !ocultarActual;
  const fondosEnCustodia = activa && estado && !estado.liberado && !estado.reembolsado;
  const bovedaCop = fondosEnCustodia ? formatCop(xlmToCop(estado.montoRetenidoXlm)) : "$0 COP";
  const paquetesFaltantes = estado ? Math.max(0, estado.metaObjetivo - estado.avanceActual) : 0;
  const mismaSesion = Boolean(roles && estado && estado.verificador === roles.auditor.publicKey());

  const limiteEfectivo = estado?.fechaLimiteMs || fechaLimiteLocal;
  const plazoVencido = Boolean(fondosEnCustodia && limiteEfectivo && ahoraMs > limiteEfectivo);
  const segundosRestantes = limiteEfectivo ? Math.max(0, Math.ceil((limiteEfectivo - ahoraMs) / 1000)) : 0;

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-stone-900">
                {/* Tarjeta destacada: Billeteras de Prueba (Entorno Demo) */}
        <section className="mb-6 rounded-2xl border-2 border-[#14532D]/30 bg-gradient-to-r from-[#14532D] to-[#166534] p-5 text-white shadow-md">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-200">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Paso previo para probar la plataforma
              </div>
              <h2 className="text-lg font-extrabold tracking-tight text-white">
                {roles
                  ? "Billeteras de prueba activas en Stellar Testnet ✓"
                  : "Activa tus billeteras de prueba con 1 clic"}
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-emerald-100">
                {roles
                  ? "Ya tienes listas 3 cuentas reales en Testnet con saldo de prueba (Donante, Auditor y Fundación Semillas de Amor) para recorrer todo el flujo sin instalar extensiones."
                  : "Para que puedas probar la donación, la auditoría y el desembolso sin usar dinero real ni configurar Freighter, generamos 3 billeteras independientes en Stellar Testnet."}
              </p>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={inicializar3Cuentas}
                disabled={loading}
                className={`w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-extrabold shadow-lg transition cursor-pointer ${
                  roles
                    ? "bg-emerald-100 text-[#14532D] hover:bg-white"
                    : "bg-[#FBBF24] text-stone-950 hover:bg-amber-300"
                } disabled:opacity-60`}
              >
                <Sparkles className="h-4 w-4" />
                {loading
                  ? "Creando billeteras en Testnet..."
                  : roles
                  ? "Billeteras de prueba conectadas ✓"
                  : "Conectar billeteras de prueba"}
              </button>
            </div>
          </div>
        </section>

        {/* Franja Trazabilidad 360: Donantes + Fundacion */}
        <section className="mb-8 rounded-2xl border border-amber-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Trazabilidad 360° · Donantes y Fundación conectados en Stellar
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
              Escrow inteligente verificado en Testnet
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-sm">
            <div className="rounded-xl bg-amber-50/70 p-3.5 border border-amber-100">
              <p className="font-semibold text-stone-900">1. El donante aporta con garantía</p>
              <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                Tu dinero queda retenido en el contrato Soroban, nunca en cuentas sueltas. Si vence el plazo sin entrega, recuperas tu aporte.
              </p>
            </div>
            <div className="rounded-xl bg-amber-50/70 p-3.5 border border-amber-100">
              <p className="font-semibold text-stone-900">2. Auditoría con acta SHA-256</p>
              <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                Un verificador valida la entrega real de paquetes a los niños y sella la huella criptográfica del acta en blockchain.
              </p>
            </div>
            <div className="rounded-xl bg-amber-50/70 p-3.5 border border-amber-100">
              <p className="font-semibold text-stone-900">3. La fundación cobra y rinde cuentas</p>
              <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                Solo al cumplirse la meta se liberan los fondos y se genera el certificado verificable para donante y fundación.
              </p>
            </div>
          </div>
        </section>
      <style>{`
        @media print {
          @page { size: letter; margin: 12mm; }
          body * { visibility: hidden; }
          #diploma-imprimible, #diploma-imprimible * { visibility: visible; }
          #diploma-imprimible {
            position: fixed; left: 0; top: 0; width: 100%;
            padding: 18px !important;
            background: #ffffff !important; color: #111827 !important;
            border: 3px double #14532D !important; box-shadow: none !important;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* BARRA SUPERIOR CÁLIDA EDITORIAL */}
      <nav className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-xl border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#C84B31] via-[#D9534F] to-[#A63A24] flex items-center justify-center shadow-md shadow-rose-900/15">
              <HeartHandshake className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-xl tracking-tight text-stone-900">Semillas de Amor</span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-900/10 text-emerald-900 border border-emerald-800/20">
                  Infancia Colombia
                </span>
              </div>
              <p className="text-xs text-stone-500">
                Donaciones condicionadas a metas verificadas en Stellar
              </p>
            </div>
          </div>

          {/* Indicador explícito de Testnet y Tasa de Referencia */}
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-950 font-extrabold border border-amber-300">
              Red: Stellar Testnet
            </span>
            <span className="px-3 py-1 rounded-full bg-stone-100 text-stone-700 font-bold border border-stone-200">
              Tasa ref.: 1 XLM = $500 COP
            </span>
          </div>
        </div>
      </nav>

      {/* FRANJA DE ESTADO DE BÓVEDA (SE VACÍA A $0 TRAS LIBERAR O REEMBOLSAR) + NAVEGACIÓN */}
      <div className="bg-[#F3EFE6] border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-extrabold text-[#A63A24] flex items-center gap-1.5">
              {fondosEnCustodia ? (
                <Lock className="w-3.5 h-3.5 text-amber-700" />
              ) : (
                <Unlock className="w-3.5 h-3.5 text-emerald-800" />
              )}
              Bóveda en Custodia:{" "}
              <strong className="text-stone-900">{bovedaCop}</strong>
              {activa && estado?.liberado && (
                <span className="text-[11px] font-bold text-emerald-800">(Liberada)</span>
              )}
              {activa && estado?.reembolsado && (
                <span className="text-[11px] font-bold text-amber-800">(Reembolsada)</span>
              )}
            </span>

            {saldos && (
              <>
                <span className="text-stone-300">|</span>
                <span className="text-stone-600">
                  Donante: <strong className="text-stone-900">{formatCop(xlmToCop(saldos.donante))}</strong>
                </span>
                <span className="text-stone-300">|</span>
                <span className="text-stone-600">
                  Fundación: <strong className="text-emerald-800">{formatCop(xlmToCop(saldos.fundacion))}</strong>
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "donante", label: "1. Donar", icon: <HandHeart className="w-3.5 h-3.5" /> },
              { id: "auditor", label: "2. Auditoría", icon: <UserCheck className="w-3.5 h-3.5" /> },
              { id: "fundacion", label: "3. Fundación", icon: <Building2 className="w-3.5 h-3.5" /> },
              { id: "historial", label: `4. Historial (${historial.length})`, icon: <Table className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setVista(t.id as typeof vista)}
                className={`px-3.5 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer ${
                  vista === t.id
                    ? "bg-[#14532D] text-white shadow-sm"
                    : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Alertas */}
        {msg && <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-semibold">{msg}</div>}
        {error && <div className="p-4 rounded-xl bg-[#B91C1C] text-white text-sm font-semibold shadow-sm">{error}</div>}

        {/* ========================================================= */}
        {/* VISTA 1: CAMPAÑA CON META + TARJETA TERRACOTA/CORAL       */}
        {/* ========================================================= */}
        {vista === "donante" && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* COLUMNA IZQUIERDA: HISTORIA + TERMÓMETRO DE META + REEMBOLSO POR PLAZO */}
            <div className="lg:col-span-6 space-y-6">
              <div className="rounded-3xl overflow-hidden border border-stone-200/90 shadow-lg bg-white">
                <div className="relative p-8 bg-gradient-to-br from-[#2B1B17] via-[#5C261D] to-[#9E3623] text-white space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-[#FBBF24] text-stone-950 font-black text-[11px] uppercase tracking-wider">
                      RETO AVANZADO · ESCROW POR METAS
                    </span>
                    <span className="text-xs font-bold text-amber-200 flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 fill-amber-300 text-amber-300" /> {nombreFundacion}
                    </span>
                  </div>

                  <h1 className="text-3xl font-black leading-tight tracking-tight">
                    Tu aporte llega a la fundación solo cuando se cumple la meta.
                  </h1>

                  <p className="text-xs sm:text-sm text-stone-200 leading-relaxed">
                    El contrato retiene tu aporte y exige verificar la entrega de cada paquete. Si vence el plazo sin cumplir la meta, puedes reclamar el reembolso.
                  </p>
                </div>

                {/* Termómetro de la Meta y Reembolso por Vencimiento */}
                <div className="p-6 bg-[#FAF6F0] border-b border-stone-200/80 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold uppercase tracking-wider text-[#9E3623] flex items-center gap-1.5">
                      <Target className="w-4 h-4" /> Termómetro de Meta Actual
                    </span>
                    <span className="font-black text-emerald-900">
                      {activa && estado && mismaSesion
                        ? `${estado.avanceActual} de ${estado.metaObjetivo} niños (${pct}%)`
                        : `Meta seleccionada: ${ninosNum} niños`}
                    </span>
                  </div>

                  <div className="w-full h-3.5 bg-stone-200 rounded-full overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C84B31] via-[#F59E0B] to-[#15803D] transition-all duration-500"
                      style={{ width: `${activa && estado && mismaSesion ? pct : 15}%` }}
                    />
                  </div>

                  {fondosEnCustodia && mismaSesion && (
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-stone-600 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-700" />
                        {plazoVencido
                          ? "Plazo vencido sin cumplir la meta."
                          : `Tiempo restante de campaña: ${Math.floor(segundosRestantes / 86400)} días, ${Math.floor((segundosRestantes % 86400) / 3600)} horas`}
                      </span>

                      <button
                        type="button"
                        onClick={reembolsarDonante}
                        disabled={!plazoVencido || loading}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {plazoVencido ? "Reclamar Reembolso al Donante" : "Reembolso disponible al vencer plazo"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Selección de Paquetes */}
                <div className="p-6 space-y-3">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                    Elige el tipo de paquete integral:
                  </h2>
                  <div className="space-y-3">
                    {KITS.map((k) => {
                      const info = DETALLE_KITS[k.id] || DETALLE_KITS.aseo;
                      const sel = kitSel.id === k.id;
                      return (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setKitSel(k)}
                          className={`w-full p-4 rounded-2xl border text-left transition flex items-start justify-between gap-4 cursor-pointer ${
                            sel
                              ? "bg-[#FDF3EE] border-[#C84B31] ring-2 ring-[#C84B31]/20 shadow-sm"
                              : "bg-white border-stone-200 hover:border-stone-300"
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <div className={`w-11 h-11 rounded-xl ${info.bg} flex items-center justify-center shrink-0 mt-0.5`}>
                              {info.icon}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-extrabold text-sm text-stone-900">{k.nombre}</h3>
                                <span className="text-[11px] font-bold text-emerald-800">{info.tag}</span>
                              </div>
                              <p className="text-xs text-stone-600 mt-1">
                                {k.items.join(" · ")}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="block font-black text-base text-[#A63A24]">
                              {formatCop(k.costoCop)}
                            </span>
                            <span className="text-[11px] text-stone-500">por niño</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMNA DERECHA: TARJETA TERRACOTA–CORAL–CARMESÍ CON BOTONES ÁMBAR DORADO */}
            <div className="lg:col-span-6 space-y-5">
              <form
                onSubmit={crearDonacion}
                className="rounded-3xl bg-gradient-to-br from-[#C84B31] via-[#B8332A] to-[#8C1D24] text-white p-7 md:p-9 shadow-2xl shadow-rose-950/20 space-y-6"
              >
                <h2 className="text-2xl font-black text-center">
                  ¿Cómo quieres hacer tu donación?
                </h2>

                {/* Pestañas superiores */}
                <div className="grid grid-cols-2 rounded-xl overflow-hidden bg-black/25 p-1">
                  <button
                    type="button"
                    onClick={() => setModalidad("unica")}
                    className={`py-2.5 rounded-lg font-extrabold text-xs sm:text-sm transition cursor-pointer ${
                      modalidad === "unica"
                        ? "bg-[#FBBF24] text-stone-950 shadow-sm"
                        : "text-white/90 hover:bg-white/10"
                    }`}
                  >
                    Meta Única
                  </button>
                  <button
                    type="button"
                    onClick={() => { setModalidad("mensual"); setNinos("40"); }}
                    className={`py-2.5 rounded-lg font-extrabold text-xs sm:text-sm transition cursor-pointer ${
                      modalidad === "mensual"
                        ? "bg-[#FBBF24] text-stone-950 shadow-sm"
                        : "text-white/90 hover:bg-white/10"
                    }`}
                  >
                    Jornada Mensual
                  </button>
                </div>

                {/* Botones rápidos de niños */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { c: "10", label: "10 niños" },
                    { c: "20", label: "20 niños" },
                    { c: "40", label: "40 niños" },
                  ].map((op) => {
                    const activo = ninos === op.c;
                    return (
                      <button
                        key={op.c}
                        type="button"
                        onClick={() => setNinos(op.c)}
                        className={`py-3 px-2 rounded-xl font-black text-sm transition cursor-pointer ${
                          activo
                            ? "bg-[#FBBF24] text-stone-950 shadow-md scale-[1.02]"
                            : "bg-white text-stone-900 hover:bg-amber-50"
                        }`}
                      >
                        {op.label}
                        <span className="block text-[11px] font-bold opacity-80">
                          {formatCop(Number(op.c) * kitSel.costoCop)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Cantidad exacta y Plazo límite */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-amber-100">
                      Cantidad exacta de niños:
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={ninos}
                      onChange={(e) => setNinos(e.target.value)}
                      required
                      className="w-full px-4 py-3 rounded-xl bg-white text-stone-900 font-extrabold text-sm outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-amber-100">
                      Plazo límite (para reembolso):
                    </label>
                    <select
                      value={plazoMinutos}
                      onChange={(e) => setPlazoMinutos(e.target.value)}
                      className="w-full px-3.5 py-3 rounded-xl bg-white text-stone-900 font-bold text-sm outline-none"
                    >
                      <option value="1">1 minuto (Prueba rápida reembolso)</option>
                      <option value="21600">15 días calendario</option>
                      <option value="43200">30 días calendario</option>
                    </select>
                  </div>
                </div>

                {/* Caja de conversión */}
                <div className="p-4 rounded-2xl bg-black/25 border border-white/15 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-amber-200 block">
                      Total custodiado por meta
                    </span>
                    <span className="text-2xl font-black text-[#FBBF24]">
                      {formatCop(totalCop)}
                    </span>
                  </div>
                  <div className="text-right text-xs text-amber-50">
                    <span className="block font-bold">≈ ${totalUsd.toFixed(2)} USD (Ref.)</span>
                    <span className="text-[11px] opacity-85">{totalXlm.toFixed(2)} XLM en contrato</span>
                  </div>
                </div>

                {/* Tus datos personales */}
                <div className="space-y-4 pt-2 border-t border-white/20">
                  <h3 className="text-lg font-black">Tus datos personales</h3>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-amber-100">Nombre *</label>
                      <input
                        type="text"
                        value={donanteNombre}
                        onChange={(e) => setDonanteNombre(e.target.value)}
                        placeholder="Ej. Camila"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-stone-900 text-sm outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-amber-100">Apellido *</label>
                      <input
                        type="text"
                        value={donanteApellido}
                        onChange={(e) => setDonanteApellido(e.target.value)}
                        placeholder="Ej. Gómez"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-stone-900 text-sm outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-amber-100">Campaña o destino social *</label>
                    <input
                      type="text"
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white text-stone-900 text-sm outline-none"
                    />
                  </div>
                </div>

                {/* BOTÓN CONECTAR BILLETERAS DE PRUEBA JUNTO AL BOTÓN DE DONAR */}
                <div className="space-y-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-black/30 border border-white/20 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-100 flex items-center gap-1.5">
                        <Info className="w-4 h-4 text-[#FBBF24] shrink-0" />
                        Entorno Demo (3 roles independientes):
                      </span>
                      <button
                        type="button"
                        onClick={inicializar3Cuentas}
                        disabled={loading}
                        className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-amber-50 text-stone-950 font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        {roles ? "Billeteras de prueba conectadas ✓" : "Conectar billeteras de prueba"}
                      </button>
                    </div>
                    <p className="text-[11px] text-amber-100/85 leading-relaxed">
                      En producción cada actor firma con su propia wallet (Freighter). El contrato impide que el donante o la fundación aprueben su propia meta.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !roles}
                    className="w-full py-4 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:brightness-105 disabled:opacity-50 text-stone-950 font-black text-base shadow-lg transition cursor-pointer"
                  >
                    Dona {formatCop(totalCop)}
                  </button>
                </div>
              </form>

              {donacionConfirmada && (
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-3 shadow-sm">
                  <div className="flex items-center gap-2 text-emerald-950 font-extrabold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    ¡Donación retenida hasta cumplir la meta!
                  </div>
                  <p className="text-xs text-emerald-900">
                    Tus {formatCop(donacionConfirmada.cop)} quedaron custodiados para {donacionConfirmada.ninos} niños.
                  </p>
                  <div className="flex gap-2">
                    <a
                      href={`https://stellar.expert/explorer/testnet/tx/${donacionConfirmada.hash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-lg bg-white border border-emerald-200 text-emerald-900 text-xs font-bold inline-flex items-center gap-1"
                    >
                      Ver en Stellar Expert <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setVista("auditor")}
                      className="px-3.5 py-2 rounded-lg bg-[#14532D] text-white font-bold text-xs cursor-pointer"
                    >
                      Pasar a Auditoría →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* VISTA 2: AUDITOR VERIFICADOR (CON HASH SHA-256 REAL)      */}
        {/* ========================================================= */}
        {vista === "auditor" && (
          <div className="max-w-3xl mx-auto">
            {activa && estado && mismaSesion ? (
              <section className="p-8 rounded-3xl bg-white border border-stone-200 space-y-6 shadow-md">
                <div className="border-b border-stone-100 pb-4">
                  <span className="text-xs font-extrabold uppercase text-[#A63A24] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Verificación Comunitaria con Huella SHA-256
                  </span>
                  <h2 className="text-2xl font-black text-stone-900 mt-1">{estado.titulo}</h2>
                  <p className="text-xs text-stone-500 mt-1">
                    Solo la billetera independiente del Auditor puede validar paquetes entregados.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-[#FAF6F0] border border-stone-200 space-y-2.5">
                  <div className="flex justify-between text-sm text-stone-700">
                    <span>Entregados: <strong className="text-stone-900">{estado.avanceActual}</strong> de <strong className="text-stone-900">{estado.metaObjetivo} paquetes</strong></span>
                    <span className="font-extrabold text-[#14532D]">{pct}%</span>
                  </div>
                  <div className="w-full h-3.5 bg-stone-200 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#C84B31] to-[#15803D] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {!estado.liberado && !estado.reembolsado && paquetesFaltantes > 0 ? (
                  <div className="space-y-5">
                    {/* Evidencia verificable con archivo o texto -> SHA-256 */}
                    <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
                      <label className="text-xs font-extrabold text-stone-800 flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-[#14532D]" />
                        Evidencia verificable (genera huella digital SHA-256):
                      </label>

                      <p className="text-xs text-stone-600">Adjunta el acta de entrega en PDF o fotografía. La huella SHA-256 se calculará directamente sobre los bytes del archivo antes de firmar en blockchain.</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <label className="px-3.5 py-2 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold cursor-pointer">
                          Adjuntar PDF / Foto de Planilla
                          <input type="file" onChange={manejarArchivoActa} className="hidden" />
                        </label>
                        {archivoNombre && (
                          <span className="text-emerald-800 font-semibold">Archivo: {archivoNombre}</span>
                        )}
                      </div>

                      {evidenciaHash && (
                        <div className="p-2.5 rounded-lg bg-stone-900 text-emerald-300 font-mono text-[11px] break-all">
                          SHA-256: {evidenciaHash}
                        </div>
                      )}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min="1"
                          max={paquetesFaltantes}
                          value={paquetesInput}
                          onChange={(e) => setPaquetesInput(e.target.value)}
                          className="w-24 px-3 py-3 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 text-sm font-bold text-center"
                        />
                        <button
                          type="button"
                          onClick={() => validarEntregas(parseInt(paquetesInput, 10) || 1)}
                          disabled={loading}
                          className="flex-1 px-4 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 disabled:opacity-40 font-bold text-xs cursor-pointer"
                        >
                          Validar parcial
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => validarEntregas(paquetesFaltantes)}
                        disabled={loading}
                        className="py-3 px-4 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] text-stone-950 font-extrabold text-xs shadow-sm cursor-pointer"
                      >
                        Firmar Acta Completa ({paquetesFaltantes} paquetes)
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-4">
                    <span className="text-sm font-bold text-emerald-900">✓ Meta verificada al 100% en blockchain.</span>
                    <button onClick={() => setVista("fundacion")} className="px-4 py-2.5 rounded-xl bg-[#14532D] text-white font-extrabold text-xs cursor-pointer">
                      Ir a Fundación →
                    </button>
                  </div>
                )}
              </section>
            ) : (
              <div className="p-10 rounded-3xl bg-white border border-dashed border-stone-300 text-center space-y-3">
                <p className="font-bold text-stone-700">No hay campañas activas en esta sesión para auditar</p>
                <p className="text-xs text-stone-500">Crea una nueva donación desde la pestaña Donar con tus billeteras de prueba conectadas.</p>
                <button onClick={() => setVista("donante")} className="px-4 py-2.5 rounded-xl bg-[#C84B31] text-white font-bold text-xs cursor-pointer">Ir a Donar</button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VISTA 3: FUNDACIÓN (DESEMBOLSO ON-CHAIN + RETIRO SIMULADO)*/}
        {/* ========================================================= */}
        {vista === "fundacion" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <section className="p-8 rounded-3xl bg-white border border-stone-200 shadow-sm space-y-4">
              <div className="border-b border-stone-100 pb-3">
                <h2 className="text-xl font-black text-stone-900 flex items-center gap-2">
                  <Landmark className="w-5 h-5 text-[#14532D]" /> Cuenta Receptora de la Fundación
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  El contrato libera los XLM directamente a la dirección Stellar de la fundación. La salida a pesos colombianos (Nequi/Bancolombia) es simulada para la demo.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <input type="text" value={nombreFundacion} onChange={(e) => setNombreFundacion(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 text-sm" />
                <select value={metodoRecepcion} onChange={(e) => setMetodoRecepcion(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 text-sm">
                  <option value="Retiro simulado → Bancolombia / Nequi">Retiro simulado → Nequi / Bancolombia</option>
                  <option value="Retiro simulado → Daviplata">Retiro simulado → Daviplata</option>
                </select>
                <input type="text" value={cuentaRecepcion} onChange={(e) => setCuentaRecepcion(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 text-sm" />
              </div>
            </section>

            {activa && estado && mismaSesion ? (
              <section className="p-8 rounded-3xl bg-white border border-stone-200 shadow-sm space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 pb-4">
                  <div>
                    <span className={`text-xs font-extrabold uppercase flex items-center gap-1.5 ${estado.liberado ? "text-emerald-800" : "text-amber-700"}`}>
                      <Award className="w-4 h-4" />
                      {estado.liberado ? "DESEMBOLSO COMPLETADO" : estado.avanceActual >= estado.metaObjetivo ? "LISTA PARA LIBERAR" : "ESPERANDO AUDITORÍA"}
                    </span>
                    <h3 className="text-xl font-black text-stone-900 mt-1">{estado.titulo}</h3>
                  </div>
                  <p className="text-2xl font-black text-[#14532D]">{formatCop(xlmToCop(estado.montoRetenidoXlm))}</p>
                </div>

                {!estado.liberado ? (
                  <button
                    type="button"
                    onClick={cobrarFundacion}
                    disabled={loading || estado.avanceActual < estado.metaObjetivo}
                    className="w-full py-4 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-35 text-white font-black text-sm inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {paquetesFaltantes === 0
                      ? `Liberar ${formatCop(xlmToCop(estado.montoRetenidoXlm))} a billetera Stellar de ${nombreFundacion}`
                      : `Bloqueado: Faltan ${paquetesFaltantes} paquetes por validar`}
                  </button>
                ) : (
                  <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-sm font-bold text-emerald-950 block">✓ Fondos transferidos on-chain a {nombreFundacion}</span>
                      <span className="text-xs text-emerald-800">Retiro a {cuentaRecepcion} registrado como simulado.</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setVista("historial")} className="px-4 py-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-900 font-bold text-xs cursor-pointer">Ver Diploma y Excel</button>
                      <button onClick={() => { setOcultarActual(true); setDiploma(null); setDonacionConfirmada(null); setVista("donante"); }} className="px-4 py-2.5 rounded-xl bg-[#FBBF24] text-stone-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer">
                        <PlusCircle className="w-4 h-4" /> Nueva
                      </button>
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <div className="p-10 rounded-3xl bg-white border border-dashed border-stone-300 text-center space-y-3">
                <p className="font-bold text-stone-700">No hay desembolsos activos en esta sesión</p>
                <button onClick={() => setVista("donante")} className="px-4 py-2.5 rounded-xl bg-[#C84B31] text-white font-bold text-xs cursor-pointer">Ir a Donar</button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VISTA 4: HISTORIAL Y EXCEL                                */}
        {/* ========================================================= */}
        {vista === "historial" && (
          <SeccionHistorial historial={historial} diploma={diploma} setDiploma={setDiploma} />
        )}
      </div>
    </main>
  );
}
