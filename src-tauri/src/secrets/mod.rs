use std::sync::{Arc, Mutex};

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Key, Nonce};
use argon2::Argon2;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use rand::rngs::OsRng;
use rand::RngCore;
use rusqlite::OptionalExtension;
use serde::Serialize;

use crate::appdb::AppDb;
use crate::error::{Error, Result};

const VERIFIER_TOKEN: &[u8] = b"matrix-data-explorer-vault";
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;
const KEY_LEN: usize = 32;
const OS_KEY_SERVICE: &str = "matrix-data-explorer";
const OS_KEY_ACCOUNT: &str = "vault-key";

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum VaultStatus {
    Uninitialized,
    Locked,
    Unlocked,
}

pub struct SecretVault {
    db: Arc<AppDb>,
    key: Mutex<Option<[u8; KEY_LEN]>>,
}

impl SecretVault {
    pub fn new(db: Arc<AppDb>) -> Self {
        Self {
            db,
            key: Mutex::new(None),
        }
    }

    pub fn status(&self) -> Result<VaultStatus> {
        if self.is_unlocked()? {
            return Ok(VaultStatus::Unlocked);
        }
        if self.is_initialized()? {
            Ok(VaultStatus::Locked)
        } else {
            Ok(VaultStatus::Uninitialized)
        }
    }

    pub fn initialize(&self, master_password: &str) -> Result<()> {
        if self.is_initialized()? {
            return Err(Error::VaultAlreadyInitialized);
        }
        let mut salt = [0u8; SALT_LEN];
        OsRng.fill_bytes(&mut salt);
        let key = Self::derive_key(master_password, &salt)?;
        let (verifier_nonce, verifier) = Self::encrypt_with(&key, VERIFIER_TOKEN)?;
        self.db.with_connection(|conn| {
            conn.execute(
                "INSERT INTO vault_meta (id, salt, verifier_nonce, verifier) VALUES (1, ?1, ?2, ?3)",
                rusqlite::params![salt.to_vec(), verifier_nonce.to_vec(), verifier],
            )?;
            Ok(())
        })?;
        self.set_key(Some(key))
    }

    pub fn unlock(&self, master_password: &str) -> Result<()> {
        let meta = self.load_meta()?.ok_or(Error::VaultUninitialized)?;
        let key = Self::derive_key(master_password, &meta.salt)?;
        let decrypted = Self::decrypt_with(&key, &meta.verifier_nonce, &meta.verifier)
            .map_err(|_| Error::InvalidMasterPassword)?;
        if decrypted != VERIFIER_TOKEN {
            return Err(Error::InvalidMasterPassword);
        }
        self.set_key(Some(key))
    }

    pub fn unlock_auto(&self) -> Result<()> {
        if self.is_unlocked()? {
            return Ok(());
        }
        let entry = keyring::Entry::new(OS_KEY_SERVICE, OS_KEY_ACCOUNT)?;
        let key = match entry.get_password() {
            Ok(encoded) => Self::decode_key(&encoded)?,
            Err(keyring::Error::NoEntry) => {
                let mut key = [0u8; KEY_LEN];
                OsRng.fill_bytes(&mut key);
                entry.set_password(&BASE64.encode(key))?;
                key
            }
            Err(error) => return Err(Error::from(error)),
        };
        self.set_key(Some(key))
    }

    #[allow(dead_code)]
    pub fn lock(&self) -> Result<()> {
        self.set_key(None)
    }

    pub fn store_secret(&self, reference: &str, plaintext: &str) -> Result<()> {
        let key = self.current_key()?;
        let (nonce, ciphertext) = Self::encrypt_with(&key, plaintext.as_bytes())?;
        self.db.with_connection(|conn| {
            conn.execute(
                "INSERT INTO secrets (ref, nonce, ciphertext) VALUES (?1, ?2, ?3)
                 ON CONFLICT(ref) DO UPDATE SET nonce = excluded.nonce, ciphertext = excluded.ciphertext",
                rusqlite::params![reference, nonce.to_vec(), ciphertext],
            )?;
            Ok(())
        })
    }

    pub fn read_secret(&self, reference: &str) -> Result<Option<String>> {
        let key = self.current_key()?;
        let row = self.db.with_connection(|conn| {
            conn.query_row(
                "SELECT nonce, ciphertext FROM secrets WHERE ref = ?1",
                rusqlite::params![reference],
                |row| Ok((row.get::<_, Vec<u8>>(0)?, row.get::<_, Vec<u8>>(1)?)),
            )
            .optional()
            .map_err(Error::from)
        })?;
        match row {
            Some((nonce, ciphertext)) => {
                let plaintext = Self::decrypt_with(&key, &nonce, &ciphertext)?;
                let text = String::from_utf8(plaintext).map_err(|_| Error::Crypto)?;
                Ok(Some(text))
            }
            None => Ok(None),
        }
    }

    pub fn delete_secret(&self, reference: &str) -> Result<()> {
        self.db.with_connection(|conn| {
            conn.execute(
                "DELETE FROM secrets WHERE ref = ?1",
                rusqlite::params![reference],
            )?;
            Ok(())
        })
    }

    pub fn has_secret(&self, reference: &str) -> Result<bool> {
        self.db.with_connection(|conn| {
            let count: i64 = conn.query_row(
                "SELECT COUNT(*) FROM secrets WHERE ref = ?1",
                rusqlite::params![reference],
                |row| row.get(0),
            )?;
            Ok(count > 0)
        })
    }

    fn derive_key(password: &str, salt: &[u8]) -> Result<[u8; KEY_LEN]> {
        let mut key = [0u8; KEY_LEN];
        Argon2::default()
            .hash_password_into(password.as_bytes(), salt, &mut key)
            .map_err(|_| Error::Crypto)?;
        Ok(key)
    }

    fn decode_key(encoded: &str) -> Result<[u8; KEY_LEN]> {
        let bytes = BASE64.decode(encoded).map_err(|_| Error::Crypto)?;
        bytes.try_into().map_err(|_| Error::Crypto)
    }

    fn encrypt_with(key: &[u8; KEY_LEN], plaintext: &[u8]) -> Result<([u8; NONCE_LEN], Vec<u8>)> {
        let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
        let mut nonce_bytes = [0u8; NONCE_LEN];
        OsRng.fill_bytes(&mut nonce_bytes);
        let nonce = Nonce::from_slice(&nonce_bytes);
        let ciphertext = cipher
            .encrypt(nonce, plaintext)
            .map_err(|_| Error::Crypto)?;
        Ok((nonce_bytes, ciphertext))
    }

    fn decrypt_with(key: &[u8; KEY_LEN], nonce: &[u8], ciphertext: &[u8]) -> Result<Vec<u8>> {
        let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
        let nonce = Nonce::from_slice(nonce);
        cipher.decrypt(nonce, ciphertext).map_err(|_| Error::Crypto)
    }

    fn is_initialized(&self) -> Result<bool> {
        self.db.with_connection(|conn| {
            let count: i64 =
                conn.query_row("SELECT COUNT(*) FROM vault_meta", [], |row| row.get(0))?;
            Ok(count > 0)
        })
    }

    fn is_unlocked(&self) -> Result<bool> {
        let guard = self
            .key
            .lock()
            .map_err(|_| Error::message("vault key lock poisoned"))?;
        Ok(guard.is_some())
    }

    fn set_key(&self, value: Option<[u8; KEY_LEN]>) -> Result<()> {
        let mut guard = self
            .key
            .lock()
            .map_err(|_| Error::message("vault key lock poisoned"))?;
        *guard = value;
        Ok(())
    }

    fn current_key(&self) -> Result<[u8; KEY_LEN]> {
        let guard = self
            .key
            .lock()
            .map_err(|_| Error::message("vault key lock poisoned"))?;
        guard.ok_or(Error::VaultLocked)
    }

    fn load_meta(&self) -> Result<Option<VaultMeta>> {
        self.db.with_connection(|conn| {
            conn.query_row(
                "SELECT salt, verifier_nonce, verifier FROM vault_meta WHERE id = 1",
                [],
                |row| {
                    Ok(VaultMeta {
                        salt: row.get(0)?,
                        verifier_nonce: row.get(1)?,
                        verifier: row.get(2)?,
                    })
                },
            )
            .optional()
            .map_err(Error::from)
        })
    }
}

struct VaultMeta {
    salt: Vec<u8>,
    verifier_nonce: Vec<u8>,
    verifier: Vec<u8>,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vault() -> SecretVault {
        let db = Arc::new(AppDb::open_in_memory().unwrap());
        SecretVault::new(db)
    }

    #[test]
    fn initialize_then_store_and_read_round_trips() {
        let vault = vault();
        assert_eq!(vault.status().unwrap(), VaultStatus::Uninitialized);
        vault.initialize("correct horse").unwrap();
        assert_eq!(vault.status().unwrap(), VaultStatus::Unlocked);
        vault.store_secret("ds:1:password", "s3cr3t").unwrap();
        assert_eq!(
            vault.read_secret("ds:1:password").unwrap().as_deref(),
            Some("s3cr3t")
        );
    }

    #[test]
    fn unlock_rejects_wrong_password() {
        let vault = vault();
        vault.initialize("right").unwrap();
        vault.lock().unwrap();
        assert_eq!(vault.status().unwrap(), VaultStatus::Locked);
        assert!(matches!(
            vault.unlock("wrong"),
            Err(Error::InvalidMasterPassword)
        ));
        vault.unlock("right").unwrap();
        assert_eq!(vault.status().unwrap(), VaultStatus::Unlocked);
    }

    #[test]
    fn locked_vault_blocks_secret_access() {
        let vault = vault();
        vault.initialize("pw").unwrap();
        vault.store_secret("k", "v").unwrap();
        vault.lock().unwrap();
        assert!(matches!(vault.read_secret("k"), Err(Error::VaultLocked)));
    }
}
