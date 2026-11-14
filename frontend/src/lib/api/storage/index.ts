export type { StorageDriver, StorageStatus, StorageMode } from './storage-driver.interface';
export { APPLICATION_STORAGE_PREFIX } from './storage-driver.interface';
export { MemoryStorageDriver } from './memory-storage-driver';
export { LocalStorageDriver } from './local-storage-driver';
export {
  MOCK_STORAGE_KEY,
  CURRENT_SCHEMA_VERSION,
  isValidDatabaseState,
  validateDatabaseState,
  isValidUUID,
  isValidISODate,
} from './mock-database.schema';
export type { MockDatabaseState, ValidationResult } from './mock-database.schema';
export {
  StorageError,
  StorageWriteError,
  StorageQuotaError,
  StorageRecoveryError,
  UnsupportedSchemaVersionError,
  DatabaseIntegrityError,
} from './storage-errors';
export {
  DEMO_USERS,
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
  createInitialSeedData,
} from './seed-data';
export { MockDatabase } from './mock-database';
