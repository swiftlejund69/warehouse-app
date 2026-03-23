import { UserRole, OrderStatus } from '../types/database';

export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    admin: 'Admin',
    warehouse_manager: 'Warehouse Manager',
    warehouse_staff: 'Warehouse Staff',
    maintenance_manager: 'Maintenance Manager',
    maintenance_staff: 'Maintenance Staff',
    maintenance_trusted: 'Trusted Maintenance',
  };
  return labels[role] || role;
}

export function getStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    pending_approval: 'Pending Approval',
    approved: 'Approved',
    rejected: 'Rejected',
    picking: 'Picking',
    ready: 'Ready for Collection',
    collected: 'Collected',
    cancelled: 'Cancelled',
  };
  return labels[status] || status;
}

export function getStatusVariant(status: OrderStatus): 'default' | 'success' | 'warning' | 'danger' | 'info' {
  const variants: Record<OrderStatus, 'default' | 'success' | 'warning' | 'danger' | 'info'> = {
    pending_approval: 'warning',
    approved: 'info',
    rejected: 'danger',
    picking: 'info',
    ready: 'success',
    collected: 'success',
    cancelled: 'default',
  };
  return variants[status] || 'default';
}

export function canApproveOrders(role: UserRole): boolean {
  return ['admin', 'warehouse_manager', 'maintenance_manager'].includes(role);
}

export function canManageInventory(role: UserRole): boolean {
  return ['admin', 'warehouse_manager'].includes(role);
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'admin';
}

export function canManageLocations(role: UserRole): boolean {
  return ['admin', 'warehouse_manager', 'maintenance_manager'].includes(role);
}

export function canPickOrders(role: UserRole): boolean {
  return ['admin', 'warehouse_manager', 'warehouse_staff'].includes(role);
}

export function needsApproval(role: UserRole): boolean {
  return role === 'maintenance_staff';
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
