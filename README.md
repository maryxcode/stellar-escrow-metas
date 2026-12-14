# Stellar Escrow Metas — Fundación Semillas de Amor

Plataforma descentralizada de donaciones condicionadas a metas verificadas sobre **Stellar (Soroban Smart Contracts)** para **Fundación Semillas de Amor**.

Proyecto desarrollado para **Stellar Builder Day Colombia — Reto Avanzado**.

## Problema

Los donantes quieren asegurar que su aporte llegue a la fundación únicamente cuando se cumpla y verifique una meta real de impacto, con respaldo verificable y garantía de reembolso si no se cumple el plazo establecido.

## Solución

Contrato inteligente en **Soroban (Stellar Testnet)** que retiene los fondos en custodia (*escrow*) y únicamente los libera a la billetera de **Fundación Semillas de Amor** cuando un **Auditor / Verificador** independiente confirma el cumplimiento del 100 % de la meta y ancla la huella **SHA-256** del acta de entrega on-chain. Si vence el plazo sin alcanzar la meta, el donante puede reclamar el reembolso directamente desde el contrato.

## Enlaces en Producción

* **Aplicación Web (Vercel):** https://stellar-escrow-metas-k3k6vc2lp-mary-e259.vercel.app
* **Dominio Principal (Vercel):** https://stellar-escrow-metas-git-main-mary-e259.vercel.app
* **Contrato Inteligente (Soroban Testnet):** `CAKFDHHSBLI35ARORLFRH2LMTVHF76KAUOFXJNYDEGBWULGEG3GSXCSV`
* **Explorador On-Chain (Stellar Expert):** https://stellar.expert/explorer/testnet/contract/CAKFDHHSBLI35ARORLFRH2LMTVHF76KAUOFXJNYDEGBWULGEG3GSXCSV
* **Laboratorio Stellar:** https://lab.stellar.org/r/testnet/contract/CAKFDHHSBLI35ARORLFRH2LMTVHF76KAUOFXJNYDEGBWULGEG3GSXCSV

## Arquitectura y Roles Independientes

* **Smart Contract (Rust / Soroban):** Retención de fondos en custodia, control de plazo límite (`plazo_segundos`), registro de avance con huella SHA-256 (`registrar_avance`), liberación condicionada al 100 % (`liberar_fondos`) y reembolso por vencimiento (`reembolsar`).
* **Frontend (Next.js + Stellar SDK):** Tablero público de progreso en tiempo real, gestión de 3 billeteras independientes en Testnet (Donante, Auditor y Fundación Semillas de Amor), cálculo local de hash SHA-256 de actas PDF/imagen y generación de diploma verificable con código QR.

## Funciones del Contrato Soroban

| Función | Parámetros | Descripción |
| :--- | :--- | :--- |
| `crear_donacion` | `donante`, `fundacion`, `verificador`, `token`, `monto`, `meta_objetivo`, `plazo_segundos` | Inicia la campaña, transfiere los fondos al escrow y fija el plazo límite. |
| `registrar_avance` | `cantidad`, `hash_acta` | Registra paquetes entregados y guarda el hash SHA-256 del acta on-chain (firma del verificador). |
| `liberar_fondos` | — | Desembolsa los fondos custodiados hacia la fundación al cumplir el 100 % de la meta. |
| `reembolsar` | — | Devuelve los fondos al donante si vence el plazo límite sin cumplir la meta. |
| `obtener_estado` | — | Consulta el estado completo de la campaña en blockchain. |

## Demo
Link: https://youtube.com/shorts/pmmk5GBiiZw
## Ejecución Local

### Frontend (Next.js)
```bash
cd frontend
npm install
cp .env.example .env.local
# Configurar NEXT_PUBLIC_CONTRACT_ID=CAKFDHHSBLI35ARORLFRH2LMTVHF76KAUOFXJNYDEGBWULGEG3GSXCSV
npm run dev
