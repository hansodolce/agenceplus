-- ============================================================================
-- AgencePlus - Schéma de base de données PostgreSQL
-- Généré à partir du schéma Prisma (backend/prisma/schema.prisma)
-- ============================================================================
-- Ce script crée l'ensemble de la structure de la base de données
-- avec les types énumérés, les tables, les contraintes, les index
-- et les données initiales.
-- ============================================================================

-- ============================================================================
-- 1. EXTENSIONS
-- ============================================================================
-- Note: PostgreSQL 13+ intègre gen_random_uuid() nativement.
-- Aucune extension requise pour la génération d'UUID.

-- ============================================================================
-- 2. TYPES ÉNUMÉRÉS (ENUM)
-- ============================================================================

-- Rôles utilisateur
CREATE TYPE "Role" AS ENUM (
    'SUPER_ADMIN',
    'AGENCY_ADMIN',
    'AGENCY_MANAGER',
    'AGENCY_AGENT'
);

-- Types de propriétés
CREATE TYPE "PropertyType" AS ENUM (
    'APARTMENT',
    'STUDIO',
    'VILLA',
    'HOUSE',
    'LAND',
    'OFFICE',
    'SHOP',
    'WAREHOUSE',
    'COMMERCIAL'
);

-- Types de charges
CREATE TYPE "ChargeType" AS ENUM (
    'CLEANING',
    'SECURITY',
    'GUARDING',
    'WATER',
    'INTERNET',
    'ELEVATOR',
    'GARBAGE',
    'GREEN_SPACE',
    'OTHER'
);

-- Statuts des contrats
CREATE TYPE "ContractStatus" AS ENUM (
    'ACTIVE',
    'RENEWED',
    'TERMINATED',
    'ARCHIVED'
);

-- Méthodes de paiement
CREATE TYPE "PaymentMethod" AS ENUM (
    'CASH',
    'MOBILE_MONEY',
    'TRANSFER',
    'CHECK',
    'OTHER'
);

-- Statuts des paiements
CREATE TYPE "PaymentStatus" AS ENUM (
    'PAID',
    'PENDING',
    'OVERDUE',
    'PARTIALLY_PAID'
);

-- Statuts des demandes de maintenance
CREATE TYPE "MaintenanceStatus" AS ENUM (
    'OPEN',
    'ASSIGNED',
    'IN_PROGRESS',
    'RESOLVED',
    'CLOSED'
);

-- Priorités de maintenance
CREATE TYPE "MaintenancePriority" AS ENUM (
    'LOW',
    'NORMAL',
    'HIGH',
    'URGENT'
);

-- Types de prestataires de maintenance
CREATE TYPE "MaintenanceProviderType" AS ENUM (
    'ELECTRICIAN',
    'PLUMBER',
    'HVAC',
    'MASON',
    'CARPENTER',
    'GENERAL',
    'OTHER'
);

-- Types de notifications
CREATE TYPE "NotificationType" AS ENUM (
    'PAYMENT_RECEIVED',
    'PAYMENT_OVERDUE',
    'CONTRACT_EXPIRING',
    'MAINTENANCE_ASSIGNED',
    'MAINTENANCE_RESOLVED',
    'INSPECTION_SCHEDULED',
    'DOCUMENT_UPLOADED',
    'SYSTEM'
);

-- ============================================================================
-- 3. TABLES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Agence - Entité principale représentant une agence immobilière
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Agency" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "name"          VARCHAR(255)    NOT NULL,
    "slug"          VARCHAR(255)    NOT NULL,
    "email"         VARCHAR(255)    NOT NULL,
    "phone"         VARCHAR(50),
    "address"       TEXT,
    "logo"          VARCHAR(500),
    "website"       VARCHAR(500),
    "isActive"      BOOLEAN         NOT NULL DEFAULT TRUE,
    "settings"      JSONB           DEFAULT '{}'::jsonb,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Agency_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Agency_slug_key" UNIQUE ("slug")
);

COMMENT ON TABLE "Agency" IS 'Agences immobilières';

-- ----------------------------------------------------------------------------
-- Utilisateur - Comptes des utilisateurs de l'application
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "User" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "email"         VARCHAR(255)    NOT NULL,
    "passwordHash"  VARCHAR(255)    NOT NULL,
    "firstName"     VARCHAR(100)    NOT NULL,
    "lastName"      VARCHAR(100)    NOT NULL,
    "phone"         VARCHAR(50),
    "avatar"        VARCHAR(500),
    "role"          "Role"          NOT NULL DEFAULT 'AGENCY_ADMIN',
    "isActive"      BOOLEAN         NOT NULL DEFAULT TRUE,
    "refreshToken"  TEXT,
    "lastLoginAt"   TIMESTAMP WITH TIME ZONE,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "User_agencyId_email_key" UNIQUE ("agencyId", "email"),
    CONSTRAINT "User_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "User" IS 'Utilisateurs de l''application';

-- ----------------------------------------------------------------------------
-- Propriétaire - Personne physique ou morale possédant un bien
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Owner" (
    "id"              UUID                     DEFAULT gen_random_uuid(),
    "agencyId"        UUID            NOT NULL,
    "firstName"       VARCHAR(100)    NOT NULL,
    "lastName"        VARCHAR(100)    NOT NULL,
    "email"           VARCHAR(255),
    "phone"           VARCHAR(50)     NOT NULL,
    "secondaryPhone"  VARCHAR(50),
    "address"         TEXT,
    "cin"             VARCHAR(50),
    "taxId"           VARCHAR(50),
    "bankAccount"     VARCHAR(50),
    "bankName"        VARCHAR(255),
    "notes"           TEXT,
    "isActive"        BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"       TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Owner_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Owner_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "Owner" IS 'Propriétaires de biens immobiliers';

-- ----------------------------------------------------------------------------
-- Locataire - Personne louant un bien
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Tenant" (
    "id"              UUID                     DEFAULT gen_random_uuid(),
    "agencyId"        UUID            NOT NULL,
    "firstName"       VARCHAR(100)    NOT NULL,
    "lastName"        VARCHAR(100)    NOT NULL,
    "email"           VARCHAR(255),
    "phone"           VARCHAR(50)     NOT NULL,
    "secondaryPhone"  VARCHAR(50),
    "address"         TEXT,
    "cin"             VARCHAR(50),
    "profession"      VARCHAR(255),
    "employer"        VARCHAR(255),
    "emergencyName"   VARCHAR(200),
    "emergencyPhone"  VARCHAR(50),
    "notes"           TEXT,
    "isActive"        BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"       TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Tenant_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "Tenant" IS 'Locataires de biens immobiliers';

-- ----------------------------------------------------------------------------
-- Bâtiment - Immeuble ou ensemble immobilier
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Building" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "ownerId"       UUID,
    "name"          VARCHAR(255)    NOT NULL,
    "slug"          VARCHAR(255),
    "description"   TEXT,
    "address"       TEXT            NOT NULL,
    "city"          VARCHAR(255),
    "district"      VARCHAR(255),
    "latitude"      DOUBLE PRECISION,
    "longitude"     DOUBLE PRECISION,
    "totalFloors"   INTEGER         NOT NULL DEFAULT 0,
    "totalUnits"    INTEGER         NOT NULL DEFAULT 0,
    "yearBuilt"     INTEGER,
    "status"        VARCHAR(50)     NOT NULL DEFAULT 'active',
    "images"        JSONB           DEFAULT '[]'::jsonb,
    "documents"     JSONB           DEFAULT '[]'::jsonb,
    "notes"         TEXT,
    "isActive"      BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Building_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Building_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Building_ownerId_fkey" FOREIGN KEY ("ownerId")
        REFERENCES "Owner" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Building" IS 'Bâtiments et immeubles';

-- ----------------------------------------------------------------------------
-- Étage - Niveau d'un bâtiment
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Floor" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "buildingId"    UUID            NOT NULL,
    "name"          VARCHAR(255)    NOT NULL,
    "number"        INTEGER         NOT NULL,
    "description"   TEXT,
    "totalUnits"    INTEGER         NOT NULL DEFAULT 0,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "Floor_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Floor_buildingId_number_key" UNIQUE ("buildingId", "number"),
    CONSTRAINT "Floor_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Floor_buildingId_fkey" FOREIGN KEY ("buildingId")
        REFERENCES "Building" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "Floor" IS 'Étages des bâtiments';

-- ----------------------------------------------------------------------------
-- Unité - Logement individuel (appartement, studio, etc.)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Unit" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "buildingId"    UUID            NOT NULL,
    "floorId"       UUID,
    "name"          VARCHAR(255)    NOT NULL,
    "type"          "PropertyType"  NOT NULL,
    "size"          DOUBLE PRECISION,
    "rentAmount"    DOUBLE PRECISION,
    "chargesAmount" DOUBLE PRECISION,
    "totalRent"     DOUBLE PRECISION,
    "status"        VARCHAR(50)     NOT NULL DEFAULT 'available',
    "bedrooms"      INTEGER,
    "livingRooms"   INTEGER,
    "bathrooms"     INTEGER,
    "hasBalcony"    BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasParking"    BOOLEAN         NOT NULL DEFAULT FALSE,
    "description"   TEXT,
    "images"        JSONB           DEFAULT '[]'::jsonb,
    "charges"       JSONB           DEFAULT '[]'::jsonb,
    "isActive"      BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Unit_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Unit_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Unit_buildingId_fkey" FOREIGN KEY ("buildingId")
        REFERENCES "Building" ("id") ON DELETE CASCADE,
    CONSTRAINT "Unit_floorId_fkey" FOREIGN KEY ("floorId")
        REFERENCES "Floor" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Unit" IS 'Unités locatives (appartements, studios, etc.)';

-- ----------------------------------------------------------------------------
-- Propriété - Bien immobilier (vue indépendante d'un bâtiment)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Property" (
    "id"              UUID                     DEFAULT gen_random_uuid(),
    "agencyId"        UUID            NOT NULL,
    "ownerId"         UUID,
    "name"            VARCHAR(255)    NOT NULL,
    "slug"            VARCHAR(255),
    "type"            "PropertyType"  NOT NULL,
    "description"     TEXT,
    "address"         TEXT            NOT NULL,
    "city"            VARCHAR(255),
    "district"        VARCHAR(255),
    "latitude"        DOUBLE PRECISION,
    "longitude"       DOUBLE PRECISION,
    "size"            DOUBLE PRECISION,
    "rentAmount"      DOUBLE PRECISION,
    "chargesAmount"   DOUBLE PRECISION,
    "totalRent"       DOUBLE PRECISION,
    "status"          VARCHAR(50)     NOT NULL DEFAULT 'available',
    "bedrooms"        INTEGER,
    "livingRooms"     INTEGER,
    "bathrooms"       INTEGER,
    "hasBalcony"      BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasParking"      BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasPool"         BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasGarage"       BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasGarden"       BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasDependance"   BOOLEAN         NOT NULL DEFAULT FALSE,
    "landSize"        DOUBLE PRECISION,
    "landZone"        VARCHAR(100),
    "landTitle"       VARCHAR(100),
    "officeRooms"     INTEGER,
    "hasMeetingRoom"  BOOLEAN         NOT NULL DEFAULT FALSE,
    "hasFiber"        BOOLEAN         NOT NULL DEFAULT FALSE,
    "images"          JSONB           DEFAULT '[]'::jsonb,
    "charges"         JSONB           DEFAULT '[]'::jsonb,
    "features"        JSONB           DEFAULT '{}'::jsonb,
    "notes"           TEXT,
    "isActive"        BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"       TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Property_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Property_ownerId_fkey" FOREIGN KEY ("ownerId")
        REFERENCES "Owner" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Property" IS 'Biens immobiliers (vue indépendante)';

-- ----------------------------------------------------------------------------
-- Contrat - Contrat de location entre un propriétaire et un locataire
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Contract" (
    "id"                UUID                     DEFAULT gen_random_uuid(),
    "agencyId"          UUID            NOT NULL,
    "propertyId"        UUID,
    "unitId"            UUID,
    "tenantId"          UUID            NOT NULL,
    "ownerId"           UUID,
    "reference"         VARCHAR(100)    NOT NULL,
    "type"              VARCHAR(50)     NOT NULL DEFAULT 'rental',
    "startDate"         TIMESTAMP WITH TIME ZONE NOT NULL,
    "endDate"           TIMESTAMP WITH TIME ZONE NOT NULL,
    "renewalDate"       TIMESTAMP WITH TIME ZONE,
    "rentAmount"        DOUBLE PRECISION NOT NULL,
    "chargesAmount"     DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount"       DOUBLE PRECISION NOT NULL,
    "depositAmount"     DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commissionPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commissionMonths"  INTEGER         NOT NULL DEFAULT 1,
    "status"            "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
    "terms"             JSONB           DEFAULT '{}'::jsonb,
    "documents"         JSONB           DEFAULT '[]'::jsonb,
    "notes"             TEXT,
    "isActive"          BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"         TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Contract_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Contract_reference_key" UNIQUE ("reference"),
    CONSTRAINT "Contract_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Contract_propertyId_fkey" FOREIGN KEY ("propertyId")
        REFERENCES "Property" ("id") ON DELETE SET NULL,
    CONSTRAINT "Contract_unitId_fkey" FOREIGN KEY ("unitId")
        REFERENCES "Unit" ("id") ON DELETE SET NULL,
    CONSTRAINT "Contract_tenantId_fkey" FOREIGN KEY ("tenantId")
        REFERENCES "Tenant" ("id") ON DELETE CASCADE,
    CONSTRAINT "Contract_ownerId_fkey" FOREIGN KEY ("ownerId")
        REFERENCES "Owner" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Contract" IS 'Contrats de location';

-- ----------------------------------------------------------------------------
-- Loyer - Échéances de loyer d'un contrat
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Rent" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "contractId"    UUID            NOT NULL,
    "dueDate"       TIMESTAMP WITH TIME ZONE NOT NULL,
    "amountDue"     DOUBLE PRECISION NOT NULL,
    "amountPaid"    DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status"        "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "lateDays"      INTEGER         NOT NULL DEFAULT 0,
    "lateFee"       DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAt"        TIMESTAMP WITH TIME ZONE,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "Rent_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Rent_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Rent_contractId_fkey" FOREIGN KEY ("contractId")
        REFERENCES "Contract" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "Rent" IS 'Échéances de loyer';

-- ----------------------------------------------------------------------------
-- Paiement - Enregistrement des paiements reçus
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Payment" (
    "id"                UUID                     DEFAULT gen_random_uuid(),
    "agencyId"          UUID            NOT NULL,
    "contractId"        UUID            NOT NULL,
    "tenantId"          UUID            NOT NULL,
    "rentId"            UUID,
    "amount"            DOUBLE PRECISION NOT NULL,
    "method"            "PaymentMethod" NOT NULL,
    "reference"         VARCHAR(255),
    "paymentDate"       TIMESTAMP WITH TIME ZONE NOT NULL,
    "fees"              DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commissionAmount"  DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ownerAmount"       DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes"             TEXT,
    "receiptNumber"     VARCHAR(100),
    "createdAt"         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"         TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Payment_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Payment_contractId_fkey" FOREIGN KEY ("contractId")
        REFERENCES "Contract" ("id") ON DELETE CASCADE,
    CONSTRAINT "Payment_tenantId_fkey" FOREIGN KEY ("tenantId")
        REFERENCES "Tenant" ("id") ON DELETE CASCADE,
    CONSTRAINT "Payment_rentId_fkey" FOREIGN KEY ("rentId")
        REFERENCES "Rent" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Payment" IS 'Paiements reçus des locataires';

-- ----------------------------------------------------------------------------
-- Commission - Commissions perçues par l'agence sur les transactions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Commission" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "contractId"    UUID,
    "paymentId"     UUID,
    "type"          VARCHAR(50)     NOT NULL DEFAULT 'management',
    "amount"        DOUBLE PRECISION NOT NULL,
    "rate"          DOUBLE PRECISION NOT NULL DEFAULT 0,
    "description"   TEXT,
    "calculatedAt"  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "Commission_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Commission_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Commission_contractId_fkey" FOREIGN KEY ("contractId")
        REFERENCES "Contract" ("id") ON DELETE SET NULL,
    CONSTRAINT "Commission_paymentId_fkey" FOREIGN KEY ("paymentId")
        REFERENCES "Payment" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Commission" IS 'Commissions de l''agence';

-- ----------------------------------------------------------------------------
-- Règlement propriétaire - Versement des loyers aux propriétaires
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "OwnerSettlement" (
    "id"                UUID                     DEFAULT gen_random_uuid(),
    "agencyId"          UUID            NOT NULL,
    "ownerId"           UUID            NOT NULL,
    "periodStart"       TIMESTAMP WITH TIME ZONE NOT NULL,
    "periodEnd"         TIMESTAMP WITH TIME ZONE NOT NULL,
    "totalRents"        DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalCommissions"  DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalExpenses"     DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalMaintenance"  DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netAmount"         DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status"            VARCHAR(50)     NOT NULL DEFAULT 'pending',
    "paidAt"            TIMESTAMP WITH TIME ZONE,
    "documentUrl"       VARCHAR(500),
    "notes"             TEXT,
    "createdAt"         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "OwnerSettlement_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OwnerSettlement_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "OwnerSettlement_ownerId_fkey" FOREIGN KEY ("ownerId")
        REFERENCES "Owner" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "OwnerSettlement" IS 'Règlements des loyers aux propriétaires';

-- ----------------------------------------------------------------------------
-- Dépense - Dépenses liées aux biens (travaux, charges, etc.)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Expense" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "propertyId"    UUID,
    "buildingId"    UUID,
    "category"      VARCHAR(100)    NOT NULL,
    "amount"        DOUBLE PRECISION NOT NULL,
    "description"   TEXT,
    "date"          TIMESTAMP WITH TIME ZONE NOT NULL,
    "receiptUrl"    VARCHAR(500),
    "vendor"        VARCHAR(255),
    "isRecurring"   BOOLEAN         NOT NULL DEFAULT FALSE,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Expense_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Expense_buildingId_fkey" FOREIGN KEY ("buildingId")
        REFERENCES "Building" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Expense" IS 'Dépenses liées aux biens immobiliers';

-- ----------------------------------------------------------------------------
-- Prestataire de maintenance - Entreprises ou artisans intervenant
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "MaintenanceProvider" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "name"          VARCHAR(255)    NOT NULL,
    "type"          "MaintenanceProviderType" NOT NULL,
    "phone"         VARCHAR(50)     NOT NULL,
    "email"         VARCHAR(255),
    "address"       TEXT,
    "specialties"   JSONB           DEFAULT '[]'::jsonb,
    "rating"        DOUBLE PRECISION,
    "isActive"      BOOLEAN         NOT NULL DEFAULT TRUE,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "MaintenanceProvider_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MaintenanceProvider_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "MaintenanceProvider" IS 'Prestataires de services de maintenance';

-- ----------------------------------------------------------------------------
-- Demande de maintenance - Requêtes d'intervention technique
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "MaintenanceRequest" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "propertyId"    UUID,
    "unitId"        UUID,
    "tenantId"      UUID,
    "providerId"    UUID,
    "title"         VARCHAR(255)    NOT NULL,
    "description"   TEXT,
    "category"      VARCHAR(100)    NOT NULL,
    "priority"      "MaintenancePriority" NOT NULL DEFAULT 'NORMAL',
    "status"        "MaintenanceStatus"   NOT NULL DEFAULT 'OPEN',
    "assignedAt"    TIMESTAMP WITH TIME ZONE,
    "resolvedAt"    TIMESTAMP WITH TIME ZONE,
    "cost"          DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes"         TEXT,
    "images"        JSONB           DEFAULT '[]'::jsonb,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "MaintenanceRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MaintenanceRequest_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "MaintenanceRequest_providerId_fkey" FOREIGN KEY ("providerId")
        REFERENCES "MaintenanceProvider" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "MaintenanceRequest" IS 'Demandes d''intervention de maintenance';

-- ----------------------------------------------------------------------------
-- Inspection - Visites d'état des lieux
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Inspection" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "propertyId"    UUID,
    "unitId"        UUID,
    "contractId"    UUID,
    "type"          VARCHAR(50)     NOT NULL DEFAULT 'entry',
    "date"          TIMESTAMP WITH TIME ZONE NOT NULL,
    "inspector"     VARCHAR(255),
    "notes"         TEXT,
    "observations"  JSONB           DEFAULT '[]'::jsonb,
    "photos"        JSONB           DEFAULT '[]'::jsonb,
    "signature"     TEXT,
    "status"        VARCHAR(50)     NOT NULL DEFAULT 'pending',
    "documentUrl"   VARCHAR(500),
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Inspection_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Inspection_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "Inspection" IS 'Inspections et états des lieux';

-- ----------------------------------------------------------------------------
-- Document - Fichiers et documents attachés aux entités
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Document" (
    "id"            UUID                     DEFAULT gen_random_uuid(),
    "agencyId"      UUID            NOT NULL,
    "buildingId"    UUID,
    "propertyId"    UUID,
    "contractId"    UUID,
    "ownerId"       UUID,
    "tenantId"      UUID,
    "folder"        VARCHAR(255)    NOT NULL DEFAULT 'general',
    "name"          VARCHAR(255)    NOT NULL,
    "type"          VARCHAR(100)    NOT NULL DEFAULT 'other',
    "url"           VARCHAR(500)    NOT NULL,
    "size"          INTEGER,
    "mimeType"      VARCHAR(100),
    "notes"         TEXT,
    "createdAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "deletedAt"     TIMESTAMP WITH TIME ZONE,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Document_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE,
    CONSTRAINT "Document_buildingId_fkey" FOREIGN KEY ("buildingId")
        REFERENCES "Building" ("id") ON DELETE SET NULL,
    CONSTRAINT "Document_propertyId_fkey" FOREIGN KEY ("propertyId")
        REFERENCES "Property" ("id") ON DELETE SET NULL
);

COMMENT ON TABLE "Document" IS 'Documents et fichiers joints';

-- ----------------------------------------------------------------------------
-- Notification - Notifications système envoyées aux utilisateurs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Notification" (
    "id"        UUID                     DEFAULT gen_random_uuid(),
    "agencyId"  UUID            NOT NULL,
    "userId"    UUID,
    "type"      "NotificationType" NOT NULL,
    "title"     VARCHAR(255)    NOT NULL,
    "message"   TEXT,
    "data"      JSONB           DEFAULT '{}'::jsonb,
    "isRead"    BOOLEAN         NOT NULL DEFAULT FALSE,
    "readAt"    TIMESTAMP WITH TIME ZONE,
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Notification_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "Notification" IS 'Notifications système';

-- ----------------------------------------------------------------------------
-- Journal d'audit - Trace de toutes les actions importantes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id"         UUID                     DEFAULT gen_random_uuid(),
    "agencyId"   UUID            NOT NULL,
    "userId"     UUID,
    "action"     VARCHAR(100)    NOT NULL,
    "entity"     VARCHAR(100)    NOT NULL,
    "entityId"   UUID,
    "oldValue"   JSONB,
    "newValue"   JSONB,
    "ipAddress"  VARCHAR(50),
    "userAgent"  TEXT,
    "createdAt"  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AuditLog_agencyId_fkey" FOREIGN KEY ("agencyId")
        REFERENCES "Agency" ("id") ON DELETE CASCADE
);

COMMENT ON TABLE "AuditLog" IS 'Journal d''audit des actions utilisateurs';

-- ============================================================================
-- 4. INDEX
-- ============================================================================

-- Index pour la table Agency
CREATE INDEX IF NOT EXISTS "Agency_slug_idx" ON "Agency" ("slug");
CREATE INDEX IF NOT EXISTS "Agency_isActive_idx" ON "Agency" ("isActive");

-- Index pour la table User
CREATE INDEX IF NOT EXISTS "User_agencyId_idx" ON "User" ("agencyId");
CREATE INDEX IF NOT EXISTS "User_email_idx" ON "User" ("email");

-- Index pour la table Owner
CREATE INDEX IF NOT EXISTS "Owner_agencyId_idx" ON "Owner" ("agencyId");
CREATE INDEX IF NOT EXISTS "Owner_agencyId_firstName_lastName_idx" ON "Owner" ("agencyId", "firstName", "lastName");

-- Index pour la table Tenant
CREATE INDEX IF NOT EXISTS "Tenant_agencyId_idx" ON "Tenant" ("agencyId");
CREATE INDEX IF NOT EXISTS "Tenant_agencyId_firstName_lastName_idx" ON "Tenant" ("agencyId", "firstName", "lastName");

-- Index pour la table Building
CREATE INDEX IF NOT EXISTS "Building_agencyId_idx" ON "Building" ("agencyId");
CREATE INDEX IF NOT EXISTS "Building_ownerId_idx" ON "Building" ("ownerId");
CREATE INDEX IF NOT EXISTS "Building_name_idx" ON "Building" ("name");

-- Index pour la table Floor
CREATE INDEX IF NOT EXISTS "Floor_agencyId_idx" ON "Floor" ("agencyId");
CREATE INDEX IF NOT EXISTS "Floor_buildingId_idx" ON "Floor" ("buildingId");

-- Index pour la table Unit
CREATE INDEX IF NOT EXISTS "Unit_agencyId_idx" ON "Unit" ("agencyId");
CREATE INDEX IF NOT EXISTS "Unit_buildingId_idx" ON "Unit" ("buildingId");
CREATE INDEX IF NOT EXISTS "Unit_floorId_idx" ON "Unit" ("floorId");
CREATE INDEX IF NOT EXISTS "Unit_status_idx" ON "Unit" ("status");

-- Index pour la table Property
CREATE INDEX IF NOT EXISTS "Property_agencyId_idx" ON "Property" ("agencyId");
CREATE INDEX IF NOT EXISTS "Property_ownerId_idx" ON "Property" ("ownerId");
CREATE INDEX IF NOT EXISTS "Property_type_idx" ON "Property" ("type");
CREATE INDEX IF NOT EXISTS "Property_status_idx" ON "Property" ("status");

-- Index pour la table Contract
CREATE INDEX IF NOT EXISTS "Contract_agencyId_idx" ON "Contract" ("agencyId");
CREATE INDEX IF NOT EXISTS "Contract_tenantId_idx" ON "Contract" ("tenantId");
CREATE INDEX IF NOT EXISTS "Contract_propertyId_idx" ON "Contract" ("propertyId");
CREATE INDEX IF NOT EXISTS "Contract_unitId_idx" ON "Contract" ("unitId");
CREATE INDEX IF NOT EXISTS "Contract_ownerId_idx" ON "Contract" ("ownerId");
CREATE INDEX IF NOT EXISTS "Contract_reference_idx" ON "Contract" ("reference");
CREATE INDEX IF NOT EXISTS "Contract_status_idx" ON "Contract" ("status");

-- Index pour la table Rent
CREATE INDEX IF NOT EXISTS "Rent_agencyId_idx" ON "Rent" ("agencyId");
CREATE INDEX IF NOT EXISTS "Rent_contractId_idx" ON "Rent" ("contractId");
CREATE INDEX IF NOT EXISTS "Rent_dueDate_idx" ON "Rent" ("dueDate");
CREATE INDEX IF NOT EXISTS "Rent_status_idx" ON "Rent" ("status");

-- Index pour la table Payment
CREATE INDEX IF NOT EXISTS "Payment_agencyId_idx" ON "Payment" ("agencyId");
CREATE INDEX IF NOT EXISTS "Payment_contractId_idx" ON "Payment" ("contractId");
CREATE INDEX IF NOT EXISTS "Payment_tenantId_idx" ON "Payment" ("tenantId");
CREATE INDEX IF NOT EXISTS "Payment_paymentDate_idx" ON "Payment" ("paymentDate");

-- Index pour la table Commission
CREATE INDEX IF NOT EXISTS "Commission_agencyId_idx" ON "Commission" ("agencyId");
CREATE INDEX IF NOT EXISTS "Commission_contractId_idx" ON "Commission" ("contractId");
CREATE INDEX IF NOT EXISTS "Commission_paymentId_idx" ON "Commission" ("paymentId");

-- Index pour la table OwnerSettlement
CREATE INDEX IF NOT EXISTS "OwnerSettlement_agencyId_idx" ON "OwnerSettlement" ("agencyId");
CREATE INDEX IF NOT EXISTS "OwnerSettlement_ownerId_idx" ON "OwnerSettlement" ("ownerId");
CREATE INDEX IF NOT EXISTS "OwnerSettlement_periodStart_periodEnd_idx" ON "OwnerSettlement" ("periodStart", "periodEnd");

-- Index pour la table Expense
CREATE INDEX IF NOT EXISTS "Expense_agencyId_idx" ON "Expense" ("agencyId");
CREATE INDEX IF NOT EXISTS "Expense_date_idx" ON "Expense" ("date");
CREATE INDEX IF NOT EXISTS "Expense_category_idx" ON "Expense" ("category");

-- Index pour la table MaintenanceRequest
CREATE INDEX IF NOT EXISTS "MaintenanceRequest_agencyId_idx" ON "MaintenanceRequest" ("agencyId");
CREATE INDEX IF NOT EXISTS "MaintenanceRequest_status_idx" ON "MaintenanceRequest" ("status");
CREATE INDEX IF NOT EXISTS "MaintenanceRequest_priority_idx" ON "MaintenanceRequest" ("priority");
CREATE INDEX IF NOT EXISTS "MaintenanceRequest_category_idx" ON "MaintenanceRequest" ("category");

-- Index pour la table MaintenanceProvider
CREATE INDEX IF NOT EXISTS "MaintenanceProvider_agencyId_idx" ON "MaintenanceProvider" ("agencyId");
CREATE INDEX IF NOT EXISTS "MaintenanceProvider_type_idx" ON "MaintenanceProvider" ("type");

-- Index pour la table Inspection
CREATE INDEX IF NOT EXISTS "Inspection_agencyId_idx" ON "Inspection" ("agencyId");
CREATE INDEX IF NOT EXISTS "Inspection_type_idx" ON "Inspection" ("type");
CREATE INDEX IF NOT EXISTS "Inspection_date_idx" ON "Inspection" ("date");

-- Index pour la table Document
CREATE INDEX IF NOT EXISTS "Document_agencyId_idx" ON "Document" ("agencyId");
CREATE INDEX IF NOT EXISTS "Document_folder_idx" ON "Document" ("folder");
CREATE INDEX IF NOT EXISTS "Document_buildingId_idx" ON "Document" ("buildingId");
CREATE INDEX IF NOT EXISTS "Document_propertyId_idx" ON "Document" ("propertyId");

-- Index pour la table Notification
CREATE INDEX IF NOT EXISTS "Notification_agencyId_idx" ON "Notification" ("agencyId");
CREATE INDEX IF NOT EXISTS "Notification_userId_idx" ON "Notification" ("userId");
CREATE INDEX IF NOT EXISTS "Notification_isRead_idx" ON "Notification" ("isRead");
CREATE INDEX IF NOT EXISTS "Notification_createdAt_idx" ON "Notification" ("createdAt");

-- Index pour la table AuditLog
CREATE INDEX IF NOT EXISTS "AuditLog_agencyId_idx" ON "AuditLog" ("agencyId");
CREATE INDEX IF NOT EXISTS "AuditLog_userId_idx" ON "AuditLog" ("userId");
CREATE INDEX IF NOT EXISTS "AuditLog_entity_idx" ON "AuditLog" ("entity");
CREATE INDEX IF NOT EXISTS "AuditLog_action_idx" ON "AuditLog" ("action");
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog" ("createdAt");

-- ============================================================================
-- 5. DONNÉES INITIALES (SEED)
-- ============================================================================

-- Agence principale (AgencePlus - agence super admin)
INSERT INTO "Agency" ("id", "name", "slug", "email", "phone", "address", "isActive", "settings")
VALUES
(
    'a0000000-0000-0000-0000-000000000001',
    'AgencePlus',
    'agenceplus',
    'contact@agenceplus.com',
    '+221 33 800 00 00',
    'Dakar, Sénégal',
    TRUE,
    '{"timezone": "Africa/Dakar", "currency": "XOF", "locale": "fr-SN"}'::jsonb
);

-- Super administrateur (rattaché à AgencePlus)
INSERT INTO "User" ("id", "agencyId", "email", "passwordHash", "firstName", "lastName", "role", "isActive")
VALUES
(
    'a0000000-0000-0000-0000-000000000101',
    'a0000000-0000-0000-0000-000000000001',
    'superadmin@agenceplus.com',
    '$2a$12$LJ3m4ys3Lk0TSwHnbfOMiOXPm1Qlq5UwQrq0KjpVqJ8J6fX7qYzK',
    'Super',
    'Admin',
    'SUPER_ADMIN',
    TRUE
);

-- Agence ImmoParis
INSERT INTO "Agency" ("id", "name", "slug", "email", "phone", "address", "isActive", "settings")
VALUES
(
    'a0000000-0000-0000-0000-000000000002',
    'Agence ImmoParis',
    'immo-paris',
    'contact@immo-paris.com',
    '+221 33 800 00 01',
    'Dakar, Sénégal',
    TRUE,
    '{"timezone": "Africa/Dakar", "currency": "XOF", "locale": "fr-SN"}'::jsonb
);

-- Administrateur de l'agence ImmoParis
INSERT INTO "User" ("id", "agencyId", "email", "passwordHash", "firstName", "lastName", "role", "isActive")
VALUES
(
    'a0000000-0000-0000-0000-000000000102',
    'a0000000-0000-0000-0000-000000000002',
    'admin@immo-paris.com',
    '$2a$12$LJ3m4ys3Lk0TSwHnbfOMiOXPm1Qlq5UwQrq0KjpVqJ8J6fX7qYzK',
    'Admin',
    'ImmoParis',
    'AGENCY_ADMIN',
    TRUE
);

-- Propriétaires (rattachés à ImmoParis)
INSERT INTO "Owner" ("id", "agencyId", "firstName", "lastName", "email", "phone", "cin", "isActive")
VALUES
(
    'a0000000-0000-0000-0000-000000000201',
    'a0000000-0000-0000-0000-000000000002',
    'Mamadou',
    'Diop',
    'mamadou.diop@email.com',
    '+221 77 100 00 01',
    'CIN-001',
    TRUE
),
(
    'a0000000-0000-0000-0000-000000000202',
    'a0000000-0000-0000-0000-000000000002',
    'Aïssatou',
    'Ndiaye',
    'aissatou.ndiaye@email.com',
    '+221 77 100 00 02',
    'CIN-002',
    TRUE
);

-- Locataires (rattachés à ImmoParis)
INSERT INTO "Tenant" ("id", "agencyId", "firstName", "lastName", "email", "phone", "cin", "profession", "isActive")
VALUES
(
    'a0000000-0000-0000-0000-000000000301',
    'a0000000-0000-0000-0000-000000000002',
    'Fatou',
    'Sall',
    'fatou.sall@email.com',
    '+221 77 200 00 01',
    'CIN-101',
    'Ingénieure',
    TRUE
),
(
    'a0000000-0000-0000-0000-000000000302',
    'a0000000-0000-0000-0000-000000000002',
    'Ousmane',
    'Ba',
    'ousmane.ba@email.com',
    '+221 77 200 00 02',
    'CIN-102',
    'Commerçant',
    TRUE
),
(
    'a0000000-0000-0000-0000-000000000303',
    'a0000000-0000-0000-0000-000000000002',
    'Khadija',
    'Faye',
    'khadija.faye@email.com',
    '+221 77 200 00 03',
    'CIN-103',
    'Enseignante',
    TRUE
);

-- Bâtiment (Immeuble Résidence Soleil)
INSERT INTO "Building" ("id", "agencyId", "ownerId", "name", "slug", "address", "city", "district", "totalFloors", "totalUnits")
VALUES
(
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000201',
    'Résidence Soleil',
    'residence-soleil',
    '123 Avenue de la République',
    'Dakar',
    'Fann',
    3,
    6
);

-- Étages du bâtiment
INSERT INTO "Floor" ("id", "agencyId", "buildingId", "name", "number", "totalUnits")
VALUES
(
    'a0000000-0000-0000-0000-000000000501',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'Rez-de-chaussée',
    0,
    2
),
(
    'a0000000-0000-0000-0000-000000000502',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    '1er étage',
    1,
    2
),
(
    'a0000000-0000-0000-0000-000000000503',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    '2ème étage',
    2,
    2
);

-- Unités (appartements)
INSERT INTO "Unit" ("id", "agencyId", "buildingId", "floorId", "name", "type", "size", "rentAmount", "chargesAmount", "totalRent", "status", "bedrooms", "livingRooms", "bathrooms", "hasBalcony")
VALUES
(
    'a0000000-0000-0000-0000-000000000601',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000501',
    'Appartement A1',
    'APARTMENT',
    85.00,
    250000.00,
    50000.00,
    300000.00,
    'occupied',
    2,
    1,
    1,
    TRUE
),
(
    'a0000000-0000-0000-0000-000000000602',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000501',
    'Appartement A2',
    'STUDIO',
    35.00,
    120000.00,
    25000.00,
    145000.00,
    'available',
    1,
    1,
    1,
    FALSE
),
(
    'a0000000-0000-0000-0000-000000000603',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000502',
    'Appartement B1',
    'APARTMENT',
    100.00,
    350000.00,
    60000.00,
    410000.00,
    'occupied',
    3,
    1,
    2,
    TRUE
),
(
    'a0000000-0000-0000-0000-000000000604',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000502',
    'Appartement B2',
    'APARTMENT',
    75.00,
    220000.00,
    45000.00,
    265000.00,
    'occupied',
    2,
    1,
    1,
    FALSE
),
(
    'a0000000-0000-0000-0000-000000000605',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000503',
    'Appartement C1',
    'APARTMENT',
    90.00,
    280000.00,
    55000.00,
    335000.00,
    'available',
    2,
    1,
    1,
    TRUE
),
(
    'a0000000-0000-0000-0000-000000000606',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000401',
    'a0000000-0000-0000-0000-000000000503',
    'Appartement C2',
    'STUDIO',
    40.00,
    140000.00,
    30000.00,
    170000.00,
    'available',
    1,
    1,
    1,
    FALSE
);

-- Propriétés (vue indépendante)
INSERT INTO "Property" ("id", "agencyId", "ownerId", "name", "type", "address", "city", "size", "rentAmount", "status", "bedrooms", "bathrooms")
VALUES
(
    'a0000000-0000-0000-0000-000000000701',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000201',
    'Villa Océan',
    'VILLA',
    'Route de la Corniche, Ngor',
    'Dakar',
    350.00,
    800000.00,
    'available',
    4,
    3
),
(
    'a0000000-0000-0000-0000-000000000702',
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000202',
    'Boutique Almadies',
    'SHOP',
    'Zone commerciale des Almadies',
    'Dakar',
    60.00,
    450000.00,
    'available',
    0,
    1
);
