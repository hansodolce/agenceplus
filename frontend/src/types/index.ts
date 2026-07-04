export type Role = 'SUPER_ADMIN' | 'AGENCY_ADMIN' | 'AGENCY_MANAGER' | 'AGENCY_AGENT';

export type PropertyType = 'APARTMENT' | 'STUDIO' | 'VILLA' | 'HOUSE' | 'LAND' | 'OFFICE' | 'SHOP' | 'WAREHOUSE' | 'COMMERCIAL';

export type ContractStatus = 'ACTIVE' | 'RENEWED' | 'TERMINATED' | 'ARCHIVED';
export type PaymentMethod = 'CASH' | 'MOBILE_MONEY' | 'TRANSFER' | 'CHECK' | 'OTHER';
export type PaymentStatus = 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID';
export type MaintenanceStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type MaintenancePriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type MaintenanceProviderType = 'ELECTRICIAN' | 'PLUMBER' | 'HVAC' | 'MASON' | 'CARPENTER' | 'GENERAL' | 'OTHER';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatar?: string;
  role: Role;
  isActive?: boolean;
  agency: Agency;
}

export interface Agency {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone?: string;
  logo?: string;
  isActive: boolean;
  address?: string;
  city?: string;
  country?: string;
  taxId?: string;
  website?: string;
}

export interface AuthResponse {
  token: string;
  refreshToken: string;
  user: User;
}

export interface Owner {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  secondaryPhone?: string;
  address?: string;
  cin?: string;
  isActive: boolean;
  createdAt: string;
  _count?: { buildings: number; properties: number; contracts: number };
}

export interface Tenant {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  secondaryPhone?: string;
  address?: string;
  cin?: string;
  profession?: string;
  employer?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  isActive: boolean;
  createdAt: string;
  _count?: { contracts: number; payments: number };
}

export interface Building {
  id: string;
  name: string;
  description?: string;
  address: string;
  city?: string;
  totalFloors: number;
  totalUnits: number;
  status: string;
  owner?: { id: string; firstName: string; lastName: string };
  _count?: { floors: number; units: number };
  createdAt: string;
}

export interface Floor {
  id: string;
  buildingId: string;
  name: string;
  number: number;
  description?: string;
  totalUnits: number;
}

export interface Unit {
  id: string;
  buildingId: string;
  floorId?: string;
  name: string;
  type: PropertyType;
  size?: number;
  rentAmount?: number;
  chargesAmount?: number;
  totalRent?: number;
  status: string;
  bedrooms?: number;
  bathrooms?: number;
  hasBalcony: boolean;
  hasParking: boolean;
  charges?: Charge[];
  building?: { id: string; name: string };
  floor?: { id: string; name: string; number: number };
}

export interface Property {
  id: string;
  name: string;
  type: PropertyType;
  description?: string;
  address: string;
  city?: string;
  size?: number;
  rentAmount?: number;
  chargesAmount?: number;
  totalRent?: number;
  status: string;
  images?: string[];
  charges?: Charge[];
  features?: Record<string, unknown>;
  owner?: { id: string; firstName: string; lastName: string };
  _count?: { contracts: number };
  createdAt: string;
}

export interface Charge {
  id?: string;
  name: string;
  type: string;
  amount: number;
  isActive?: boolean;
}

export interface Contract {
  id: string;
  reference: string;
  type: string;
  startDate: string;
  endDate: string;
  rentAmount: number;
  chargesAmount: number;
  totalAmount: number;
  depositAmount: number;
  commissionPercent: number;
  status: ContractStatus;
  tenant: { id: string; firstName: string; lastName: string; phone: string };
  property?: { id: string; name: string; address?: string; city?: string };
  unit?: { id: string; name: string; building?: { id: string; name: string } };
  owner?: { id: string; firstName: string; lastName: string };
  _count?: { rents: number; payments: number };
  createdAt: string;
}

export interface Payment {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paymentDate: string;
  fees: number;
  commissionAmount: number;
  ownerAmount: number;
  receiptNumber?: string;
  contract: { id: string; reference: string };
  tenant: { id: string; firstName: string; lastName: string };
  createdAt: string;
}

export interface Rent {
  id: string;
  agencyId: string;
  contractId: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  status: PaymentStatus;
  lateDays: number;
  lateFee: number;
  paidAt?: string;
  createdAt: string;
  contract: {
    id: string;
    reference: string;
    tenant: { id: string; firstName: string; lastName: string; phone: string };
    property?: { id: string; name: string; address?: string; city?: string };
    unit?: { id: string; name: string; building?: { id: string; name: string } };
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  meta?: PaginatedResponse<unknown>['meta'];
}

export interface DashboardKPIs {
  revenue: number;
  expenses: number;
  commissions: number;
  profit: number;
  collectedRents: number;
  unpaidRents: number;
  activeContracts: number;
  occupancyRate: number;
  totalProperties: number;
  totalTenants: number;
  totalOwners: number;
  totalSettled: number;
  totalDeposits: number;
}

export interface ChartDataPoint {
  month: string;
  value: number;
  label?: string;
}

export interface RevenueChartData {
  revenue: ChartDataPoint[];
  expenses: ChartDataPoint[];
  commissions: ChartDataPoint[];
}
