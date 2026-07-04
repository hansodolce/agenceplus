import { PaginationQuery } from '../types';

const ALLOWED_SORT_FIELDS = [
  'createdAt', 'updatedAt', 'name', 'email', 'slug',
  'startDate', 'endDate', 'amount', 'status', 'type',
  'reference', 'dueDate', 'paymentDate', 'firstName', 'lastName',
  'date', 'title', 'priority', 'phone', 'isActive'
];

export function getPaginationParams(query: PaginationQuery) {
  const page = Math.max(1, parseInt(query.page || '1'));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20')));
  const skip = (page - 1) * limit;
  const search = query.search || '';
  const sortBy = ALLOWED_SORT_FIELDS.includes(query.sortBy || '') ? query.sortBy! : 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

  return { page, limit, skip, search, sortBy, sortOrder };
}

export function paginatedResponse<T>(data: T[], total: number, page: number, limit: number) {
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}
