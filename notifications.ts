import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications'
import type { Word } from './types'

const CHANNEL_ID = 'memora-reviews'
const MAX_SCHEDULED_DAYS = 45

function notificationId(key: string) {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (Math.abs(hash) % 1_900_000_000) + 1000
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    if (!('Notification' in window)) return false
    return (await Notification.requestPermission()) === 'granted'
  }

  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'MEMORA takrorlash eslatmalari',
    description: 'So‘zlarni takrorlash vaqti kelganda eslatadi',
    importance: 4,
    visibility: 1
  })
  let permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted') {
    permission = await LocalNotifications.requestPermissions()
  }
  return permission.display === 'granted'
}

/**
 * Rebuilds all pending reminders from the saved word schedule.
 * Future normal reviews are grouped at 09:00 local time by date.
 * Short "Again" reviews are scheduled at their exact due time.
 */
export async function refreshReviewNotifications(words: Word[]) {
  if (!Capacitor.isNativePlatform()) return
  const permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted') return

  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map(n => ({ id: n.id }))
    })
  }

  const now = Date.now()
  const groups = new Map<string, { at: Date; words: Word[] }>()
  const sorted = [...words].filter(w => w.dueAt > now).sort((a, b) => a.dueAt - b.dueAt)

  for (const word of sorted) {
    const due = new Date(word.dueAt)
    const soon = word.dueAt - now < 12 * 60 * 60 * 1000
    let at: Date
    let key: string
    if (soon) {
      at = new Date(Math.max(word.dueAt, now + 60_000))
      key = `soon-${Math.floor(at.getTime() / 60_000)}`
    } else {
      at = new Date(due)
      at.setHours(9, 0, 0, 0)
      if (at.getTime() <= now) at.setTime(now + 60_000)
      key = `day-${at.getFullYear()}-${at.getMonth()}-${at.getDate()}`
    }
    const group = groups.get(key) ?? { at, words: [] }
    group.words.push(word)
    groups.set(key, group)
  }

  const notifications: LocalNotificationSchema[] = [...groups.entries()]
    .sort((a, b) => a[1].at.getTime() - b[1].at.getTime())
    .slice(0, MAX_SCHEDULED_DAYS)
    .map(([key, group]) => ({
      id: notificationId(key),
      channelId: CHANNEL_ID,
      title: 'MEMORA — takrorlash vaqti',
      body: group.words.length === 1
        ? `“${group.words[0].english}” so‘zini takrorlang.`
        : `${group.words.length} ta so‘zni takrorlash vaqti keldi.`,
      schedule: { at: group.at, allowWhileIdle: true },
      smallIcon: 'ic_stat_icon_config_sample',
      ongoing: false,
      autoCancel: true
    }))

  if (notifications.length) {
    await LocalNotifications.schedule({ notifications })
  }
}
