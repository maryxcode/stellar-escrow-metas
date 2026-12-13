export const CONTRACT_ID =
  process.env.NEXT_PUBLIC_CONTRACT_ID ||
  "CBL57URQQIA3WSCL2SPZN77XUSXMOP56I6DYYRGF7Z2N3QNOXDCWPMSS";
export const XLM_SAC =
  process.env.NEXT_PUBLIC_XLM_SAC ||
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || "https://soroban-testnet.stellar.org";

export const COP_PER_XLM = 500;
export const COP_PER_USD = 4350;

export const copToXlm = (cop: number) => cop / COP_PER_XLM;
export const xlmToCop = (xlm: number) => Math.round(xlm * COP_PER_XLM);
export const copToUsd = (cop: number) => cop / COP_PER_USD;
export const formatCop = (cop: number) =>
  `$${Math.round(cop).toLocaleString("es-CO")} COP`;

export const KITS = [
  {
    id: "aseo",
    nombre: "Paquete de Higiene y Aseo",
    costoCop: 15000,
    items: ["Cepillo y crema dental", "Jabón antibacterial", "Shampoo y toalla personal"],
    color: "from-cyan-500 to-blue-500",
  },
  {
    id: "escolar",
    nombre: "Paquete Escolar Completo",
    costoCop: 25000,
    items: ["3 cuadernos cosidos", "Lápices, colores y borrador", "Morral escolar resistente"],
    color: "from-fuchsia-500 to-pink-500",
  },
  {
    id: "nutricion",
    nombre: "Paquete de Nutrición Infantil",
    costoCop: 30000,
    items: ["Leche fortificada y avena", "Cereal y fruta deshidratada", "Suplemento vitamínico"],
    color: "from-amber-400 to-orange-500",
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
  estado: string;
  txHash: string;
}

export function descargarExcelFormateado(registros: RegistroExcel[]) {
  const totalKits = registros.reduce((a, b) => a + b.kits, 0);
  const totalCop = registros.reduce((a, b) => a + b.montoCop, 0);
  const totalUsd = registros.reduce((a, b) => a + b.montoUsd, 0);

  const filasHtml = registros
    .map(
      (r, idx) => `
      <tr style="background-color:${idx % 2 === 0 ? "#ffffff" : "#f5f3ff"};">
        <td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;color:#4f46e5;">${r.id}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;">${r.fecha}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${r.categoria}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;">${r.programa}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;">${r.donante}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;">${r.fundacionNombre} (${r.destinoPago})</td>
        <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;font-weight:bold;">${r.kits}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;color:#047857;font-weight:bold;">$${r.montoCop.toLocaleString("es-CO")}</td>
        <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;">${r.montoXlm} XLM</td>
        <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;">$${r.montoUsd.toFixed(2)} USD</td>
        <td style="border:1px solid #cbd5e1;padding:8px;color:#047857;font-weight:bold;">${r.estado}</td>
      </tr>`
    )
    .join("");

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8" /></head>
    <body>
      <table style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt;">
        <tr>
          <td colspan="11" style="background-color:#1e1b4b;color:#ffffff;font-size:15pt;font-weight:bold;padding:14px;">
            REPORTE OFICIAL DE METAS Y PAQUETES ENTREGADOS A NIÑOS · RAÍZ PROTOCOL
          </td>
        </tr>
        <tr>
          <td colspan="11" style="background-color:#eef2ff;color:#312e81;padding:8px;font-size:10pt;">
            Generado el ${new Date().toLocaleDateString("es-CO")} · Tasa referencial: 1 XLM = $500 COP | 1 USD ≈ $4.350 COP
          </td>
        </tr>
        <tr><td colspan="11"></td></tr>
        <tr style="background-color:#4f46e5;color:#ffffff;font-weight:bold;text-align:center;">
          <th style="border:1px solid #3730a3;padding:10px;width:90px;">ID Meta</th>
          <th style="border:1px solid #3730a3;padding:10px;width:100px;">Fecha</th>
          <th style="border:1px solid #3730a3;padding:10px;width:190px;">Tipo de Paquete</th>
          <th style="border:1px solid #3730a3;padding:10px;width:230px;">Programa Social</th>
          <th style="border:1px solid #3730a3;padding:10px;width:170px;">Donante</th>
          <th style="border:1px solid #3730a3;padding:10px;width:220px;">Fundación y Destino de Pago</th>
          <th style="border:1px solid #3730a3;padding:10px;width:110px;">Niños / Paquetes</th>
          <th style="border:1px solid #3730a3;padding:10px;width:130px;">Valor COP</th>
          <th style="border:1px solid #3730a3;padding:10px;width:100px;">Stellar XLM</th>
          <th style="border:1px solid #3730a3;padding:10px;width:110px;">Dólares USD</th>
          <th style="border:1px solid #3730a3;padding:10px;width:180px;">Estado</th>
        </tr>
        ${filasHtml}
        <tr style="background-color:#ecfdf5;font-weight:bold;">
          <td colspan="6" style="border:1px solid #cbd5e1;padding:10px;text-align:right;">TOTAL ACUMULADO:</td>
          <td style="border:1px solid #cbd5e1;padding:10px;text-align:center;">${totalKits} niños</td>
          <td style="border:1px solid #cbd5e1;padding:10px;text-align:right;color:#047857;">$${totalCop.toLocaleString("es-CO")} COP</td>
          <td style="border:1px solid #cbd5e1;padding:10px;text-align:right;">${(totalCop / 500).toFixed(1)} XLM</td>
          <td style="border:1px solid #cbd5e1;padding:10px;text-align:right;">$${totalUsd.toFixed(2)} USD</td>
          <td style="border:1px solid #cbd5e1;padding:10px;">Auditado</td>
        </tr>
      </table>
    </body>
    </html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Control_Paquetes_Fundacion_${new Date().toISOString().slice(0, 10)}.xls`;
  a.click();
}
