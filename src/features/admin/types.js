/**
 * @typedef {'buyer' | 'realtor' | 'admin'} AdminUserRole
 * @typedef {'owner' | 'editor' | 'view'} AdminAccessRole
 * @typedef {'active' | 'suspended' | 'invited' | 'deleted'} AdminUserStatus
 * @typedef {'active' | 'hidden' | 'pending' | 'archived'} AdminListingStatus
 * @typedef {'mls' | 'zillow' | 'redfin' | 'manual' | 'api'} AdminListingSource
 * @typedef {'healthy' | 'degraded' | 'down'} AdminHealthStatus
 * @typedef {'open' | 'assigned' | 'resolved' | 'closed'} AdminTicketStatus
 * @typedef {'bug' | 'feature' | 'report' | 'billing'} AdminTicketType
 * @typedef {'production' | 'staging'} AdminEnvironment
 */

export const ADMIN_ACCESS_ROLE_VALUES = ['owner', 'editor', 'view'];

export {};
