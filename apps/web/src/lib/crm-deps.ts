/**
 * CRM dependency factory.
 *
 * Centraliza la creación de las dependencias de infraestructura para los
 * route handlers del CRM. Los routes solo importan desde /application
 * (que el tsconfig raíz resuelve correctamente), nunca de /infrastructure.
 */
import { type Database } from "@tonala/shared/database";
import { type ContactsReader } from "@tonala/modules/contacts/contracts";
import { type UsersReader } from "@tonala/modules/governance/contracts";
import { SystemClock } from "@tonala/shared/kernel";

export type CrmDependencies = Readonly<{
  contactsReader: ContactsReader;
  usersReader: UsersReader;
}>;

export async function createCrmDependencies(db: Database): Promise<CrmDependencies> {
  // Importaciones dinámicas de infraestructura para evitar que ESLint
  // intente resolver los módulos en tiempo de lint (solo se resuelven en runtime).
  const { DrizzleContactsReader } = await import("@tonala/modules/contacts/infrastructure");
  const { DrizzleUsersReader } = await import("@tonala/modules/governance/infrastructure");

  return {
    contactsReader: new DrizzleContactsReader(db),
    usersReader: new DrizzleUsersReader(db)
  };
}

/**
 * Los casos de uso de los módulos avisan de lo que pasó por su puerto `OutboxWriter`. Nadie lee ya esos eventos:
 * el worker del outbox, el motor de proyecciones y el centro de mando salieron con la Fase 4 del plan de limpieza.
 * Escribirlos solo llenaría `transactional_outbox` de pendientes (y `/api/health` avisaría de un worker parado), así
 * que la aplicación les da este puerto, que no escribe nada. La tabla se queda en la base, sin uso.
 */
const sinEventos = {
  writeContactRegistered: async (): Promise<void> => {},
  writeResponsibleAssigned: async (): Promise<void> => {}
};

export async function createExtendedContactsMutationsDependencies(db: Database) {
  const {
    CryptoIdGenerator,
    DrizzleAuditWriter,
    DrizzleExtendedContactRepository,
    DrizzleTransactionManager
  } = await import("@tonala/modules/contacts/infrastructure");

  return {
    extendedContactRepository: new DrizzleExtendedContactRepository(),
    transactionManager: new DrizzleTransactionManager(db),
    outboxWriter: sinEventos,
    auditWriter: new DrizzleAuditWriter(),
    clock: new SystemClock(),
    idGenerator: new CryptoIdGenerator()
  };
}

export async function createAssignmentsMutationsDependencies(db: Database) {
  const {
    CryptoIdGenerator,
    DrizzleAuditWriter,
    DrizzleContactAssignmentRepository,
    DrizzleTransactionManager,
    DrizzleUserDirectoryReader
  } = await import("@tonala/modules/assignments/infrastructure");
  const { DrizzleContactsReader } = await import("@tonala/modules/contacts/infrastructure");

  return {
    contactsReader: new DrizzleContactsReader(db),
    userDirectoryReader: new DrizzleUserDirectoryReader(db),
    contactAssignmentRepository: new DrizzleContactAssignmentRepository(db),
    transactionManager: new DrizzleTransactionManager(db),
    outboxWriter: sinEventos,
    auditWriter: new DrizzleAuditWriter(),
    clock: new SystemClock(),
    idGenerator: new CryptoIdGenerator()
  };
}
