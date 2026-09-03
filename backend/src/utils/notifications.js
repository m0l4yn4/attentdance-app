import prisma from '../lib/prisma.js'
import { logger } from './logger.js'
import webpush from 'web-push'

let pushConfigured = false

function configurePush() {
  if (pushConfigured) return true
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) return false
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
    publicKey,
    privateKey
  )
  pushConfigured = true
  return true
}

export function getVapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY || null
}

export function adminNotificationData(roomId, { type, title, message, link }) {
  return {
    roomId,
    recipientRole: 'admin',
    type,
    title,
    message,
    link: link || null
  }
}

export function memberNotificationData(member, { type, title, message, link }) {
  if (!member?.id || !member?.roomId) return null
  return {
    roomId: member.roomId,
    memberId: member.id,
    recipientRole: 'member',
    type,
    title,
    message,
    link: link || null
  }
}

export function superAdminNotificationData(roomId, { type, title, message, link }) {
  return {
    roomId,
    recipientRole: 'superadmin',
    type,
    title,
    message,
    link: link || null
  }
}

export async function createNotificationRecord(client, data) {
  return client.notification.create({ data })
}

export async function sendPushForNotification(notification) {
  if (!notification || !configurePush()) return

  const where = notification.recipientRole === 'member'
    ? { memberId: notification.memberId, recipientRole: 'member' }
    : { roomId: notification.roomId, recipientRole: notification.recipientRole }

  const subscriptions = await prisma.pushSubscription.findMany({ where })
  if (!subscriptions.length) return

  const payload = JSON.stringify({
    title: notification.title,
    body: notification.message,
    url: notification.link || '/',
    notificationId: notification.id,
    type: notification.type
  })

  const results = await Promise.allSettled(subscriptions.map(sub => {
    return webpush.sendNotification({
      endpoint: sub.endpoint,
      keys: { p256dh: sub.p256dh, auth: sub.auth }
    }, payload)
  }))

  await Promise.all(results.map((result, index) => {
    if (result.status !== 'rejected') return null
    const code = result.reason?.statusCode
    if (code !== 404 && code !== 410) return null
    return prisma.pushSubscription.delete({ where: { id: subscriptions[index].id } }).catch(() => null)
  }))
}

async function createNotification(data) {
  try {
    const notification = await createNotificationRecord(prisma, data)
    await sendPushForNotification(notification)
    return notification
  } catch (e) {
    logger.error(`notification create error: ${e.message}`, { stack: e.stack })
    return null
  }
}

export function notifyAdmin(roomId, { type, title, message, link }) {
  return createNotification(adminNotificationData(roomId, { type, title, message, link }))
}

export function notifyMember(member, { type, title, message, link }) {
  const data = memberNotificationData(member, { type, title, message, link })
  if (!data) return null
  return createNotification(data)
}

export function notifySuperAdmin(roomId, { type, title, message, link }) {
  if (!roomId) return null
  return createNotification(superAdminNotificationData(roomId, { type, title, message, link }))
}
