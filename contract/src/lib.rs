#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, String};

#[contracttype]
#[derive(Clone)]
pub struct Campana {
    pub titulo: String,
    pub donante: Address,
    pub fundacion: Address,
    pub verificador: Address,
    pub token: Address,
    pub monto_retenido: i128,
    pub meta_objetivo: u32,
    pub avance_actual: u32,
    pub fecha_limite: u64,
    pub hash_acta: String,
    pub liberado: bool,
    pub reembolsado: bool,
}

#[contracttype]
pub enum DataKey {
    Campana,
}

#[contract]
pub struct DonacionPorMetas;

#[contractimpl]
impl DonacionPorMetas {
    pub fn crear_donacion(
        env: Env,
        titulo: String,
        donante: Address,
        fundacion: Address,
        verificador: Address,
        token: Address,
        monto: i128,
        meta_objetivo: u32,
        plazo_segundos: u64,
    ) {
        donante.require_auth();

        if monto <= 0 {
            panic!("El monto debe ser mayor a cero");
        }
        if meta_objetivo == 0 {
            panic!("La meta objetivo debe ser mayor a cero");
        }
        if plazo_segundos == 0 {
            panic!("El plazo debe ser mayor a cero");
        }

        let cliente_token = token::Client::new(&env, &token);
        cliente_token.transfer(&donante, &env.current_contract_address(), &monto);

        let fecha_limite = env.ledger().timestamp() + plazo_segundos;

        let campana = Campana {
            titulo,
            donante,
            fundacion,
            verificador,
            token,
            monto_retenido: monto,
            meta_objetivo,
            avance_actual: 0,
            fecha_limite,
            hash_acta: String::from_str(&env, ""),
            liberado: false,
            reembolsado: false,
        };

        env.storage().instance().set(&DataKey::Campana, &campana);
    }

    pub fn registrar_avance(env: Env, incremento: u32, hash_acta: String) -> u32 {
        let mut campana: Campana = env.storage().instance().get(&DataKey::Campana).unwrap();
        campana.verificador.require_auth();

        if campana.liberado || campana.reembolsado {
            panic!("La campana ya fue cerrada");
        }
        if hash_acta.len() == 0 {
            panic!("Se requiere la huella SHA-256 del acta");
        }

        campana.avance_actual += incremento;
        campana.hash_acta = hash_acta;
        let nuevo_avance = campana.avance_actual;
        env.storage().instance().set(&DataKey::Campana, &campana);
        nuevo_avance
    }

    pub fn liberar_fondos(env: Env) -> bool {
        let mut campana: Campana = env.storage().instance().get(&DataKey::Campana).unwrap();
        campana.fundacion.require_auth();

        if campana.liberado || campana.reembolsado {
            panic!("Los fondos ya fueron procesados previamente");
        }
        if campana.avance_actual < campana.meta_objetivo {
            panic!("Aun no se alcanza la meta verificada para liberar");
        }

        let cliente_token = token::Client::new(&env, &campana.token);
        cliente_token.transfer(
            &env.current_contract_address(),
            &campana.fundacion,
            &campana.monto_retenido,
        );

        campana.liberado = true;
        env.storage().instance().set(&DataKey::Campana, &campana);
        true
    }

    pub fn reembolsar(env: Env) -> bool {
        let mut campana: Campana = env.storage().instance().get(&DataKey::Campana).unwrap();
        campana.donante.require_auth();

        if campana.liberado || campana.reembolsado {
            panic!("Los fondos ya fueron liberados o reembolsados");
        }
        if env.ledger().timestamp() <= campana.fecha_limite {
            panic!("El plazo de entrega aun sigue vigente");
        }

        let cliente_token = token::Client::new(&env, &campana.token);
        cliente_token.transfer(
            &env.current_contract_address(),
            &campana.donante,
            &campana.monto_retenido,
        );

        campana.reembolsado = true;
        env.storage().instance().set(&DataKey::Campana, &campana);
        true
    }

    pub fn obtener_estado(env: Env) -> Campana {
        env.storage().instance().get(&DataKey::Campana).unwrap()
    }
}