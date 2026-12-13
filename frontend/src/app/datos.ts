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
    nombre: "Kit de Aseo Personal",
    costoCop: 15000,
    items: ["Cepillo y crema dental", "Jabon antibacterial", "Shampoo y toalla"],
    color: "from-cyan-500 to-blue-500",
  },
  {
    id: "escolar",
    nombre: "Kit Escolar Completo",
    costoCop: 25000,
    items: ["3 cuadernos cosidos", "Lapices, colores y borrador", "Morral escolar"],
    color: "from-fuchsia-500 to-pink-500",
  },
  {
    id: "nutricion",
    nombre: "Kit de Nutricion Infantil",
    costoCop: 30000,
    items: ["Leche fortificada y avena", "Cereal y fruta seca", "Suplemento vitaminico"],
    color: "from-amber-400 to-orange-500",
  },
];

export interface RegistroExcel {
  id: string;
  fecha: string;
  categoria: string;
  programa: string;
  donante: string;
  kits: number;
  montoCop: number;
  montoXlm: number;
  montoUsd: number;
  estado: string;
  txHash: string;
}
