# Raiz: Donacion que se libera por metas (Soroban Escrow)

Proyecto para Stellar Builder Day Colombia - Reto Avanzado.

## Problema
Los donantes quieren asegurar que su aporte llegue a la fundacion unicamente cuando se cumpla y verifique una meta real de impacto.

## Solucion
Contrato inteligente en Soroban (Stellar Testnet) que retiene los fondos en custodia (escrow) y los libera automaticamente a la wallet de la fundacion cuando un verificador autorizado confirma que se alcanzo la meta objetivo.

## Arquitectura
- **Smart Contract (Rust / Soroban):** Retencion de fondos, registro de progreso y liberacion condicional.
- **Frontend (Next.js + Freighter):** Tablero publico de progreso en tiempo real, portal del donante y panel del verificador.
