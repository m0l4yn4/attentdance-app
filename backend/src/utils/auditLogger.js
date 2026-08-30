import prisma from '../lib/prisma.js'

/**
 * Utility function to create an AuditLog entry
 * @param {Object} param0
 * @param {string} param0.action - Action name e.g., 'SUPERADMIN_LOGIN', 'CREATE_ROOM', 'DELETE_ROOM'
 * @param {string} param0.actorRole - 'superadmin', 'admin', 'member'
 * @param {string} [param0.actorId] - User or Room ID
 * @param {string} [param0.actorName] - Display name of actor
 * @param {string} [param0.details] - JSON string or descriptive text
 * @param {string} [param0.ipAddress] - IP address of request
 */
export async function logAuditAction({ action, actorRole, actorId = null, actorName = null, details = null, ipAddress = null }) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        actorRole,
        actorId,
        actorName,
        details: typeof details === 'object' ? JSON.stringify(details) : details,
        ipAddress
      }
    })
  } catch (err) {
    console.error('Failed to log audit action:', err)
  }
}
