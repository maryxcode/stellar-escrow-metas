export const CONTRACT_ID = "CC645264L42VDFG4J736455264L42VDFG4J736455264L42VDFG4J73645"; // Tu Contract ID actual
export const XLM_SAC = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const RPC_URL = "https://soroban-testnet.stellar.org";

export const TASA_COP_POR_XLM = 500; // Tasa fija de referencia para Testnet
export const TASA_COP_POR_USD = 4350;

export interface KitSocial {
  id: string;
  nombre: string;
  costoCop: number;
  items: string[];
}

export const KITS: KitSocial[] = [
  {
    id: "aseo",
    nombre: "Paquete de Higiene y Aseo",
    costoCop: 15000,
    items: ["Cepillo y crema dental", "Jabón antibacterial", "Shampoo infantil", "Toalla de manos"],
  },
  {
    id: "escolar",
    nombre: "Paquete Escolar Completo",
    costoCop: 35000,
    items: ["Morral resistente", "4 cuadernos cosidos", "Cartuchera con colores", "Regla y lápices"],
  },
  {
    id: "nutricion",
    nombre: "Paquete Nutricional Infantil",
    costoCop: 25000,
    items: ["Avena fortificada", "Leche en polvo", "Granos y legumbres", "Bienestarina / cereal"],
  },
];

export interface RegistroExcel {
  id: string;
  fecha: string;
  categoria: string;
  programa: string;
  donante: string;
  fundacionNombre: string;
  destinoPago: string;
  kits: number;
  montoCop: number;
  montoXlm: number;
  montoUsd: number;
  evidenciaHash: string;
  estado: string;
  txHash: string;
  esEjemplo?: boolean;
}

export function copToXlm(cop: number): number {
  return cop / TASA_COP_POR_XLM;
}

export function xlmToCop(xlm: number): number {
  return Math.round(xlm * TASA_COP_POR_XLM);
}

export function copToUsd(cop: number): number {
  return cop / TASA_COP_POR_USD;
}

export function formatCop(valor: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(valor);
}

export async function calcularSha256(contenido: string | ArrayBuffer): Promise<string> {
  const buffer =
    typeof contenido === "string"
      ? new TextEncoder().encode(contenido)
      : contenido;
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function descargarExcelFormateado(registros: RegistroExcel[]) {
  const filas = registros
    .map((r) => {
      const urlExplorer = r.esEjemplo
        ? "Dato de ejemplo (sin transacción real)"
        : `https://stellar.expert/explorer/testnet/tx/${r.txHash}`;
      return `
        <tr>
          <td>${r.id}${r.esEjemplo ? " (EJEMPLO)" : ""}</td>
          <td>${r.fecha}</td>
          <td>${r.categoria}</td>
          <td>${r.programa}</td>
          <td>${r.donante}</td>
          <td>${r.fundacionNombre}</td>
          <td style="text-align:center;">${r.kits}</td>
          <td>${formatCop(r.montoCop)}</td>
          <td>${r.montoXlm.toFixed(2)} XLM</td>
          <td>$${r.montoUsd.toFixed(2)} USD</td>
          <td style="font-family:monospace;">${r.evidenciaHash}</td>
          <td>${r.destinoPago}</td>
          <td>${r.estado}</td>
          <td><a href="${urlExplorer}">${urlExplorer}</a></td>
        </tr>`;
    })
    .join("");

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;">
          <thead>
            <tr style="background:#14532D;color:#ffffff;font-weight:bold;">
              <th>ID</th>
              <th>Fecha</th>
              <th>Paquete</th>
              <th>Programa</th>
              <th>Donante</th>
              <th>Fundación</th>
              <th>Niños</th>
              <th>Monto COP (Ref.)</th>
              <th>Monto XLM (Testnet)</th>
              <th>Monto USD (Ref.)</th>
              <th>Hash Evidencia SHA-256</th>
              <th>Destino (Simulado)</th>
              <th>Estado</th>
              <th>Enlace Verificación Stellar Testnet</th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `RAIZ_Reporte_Auditorias_${new Date().toISOString().slice(0, 10)}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}
