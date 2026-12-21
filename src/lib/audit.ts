import prisma from './db'

export async function logAudit(
  adminId: string,
  action: string,
  targetId: string,
  details: Record<string, unknown>
) {
  console.log(`[AUDIT] Admin ${adminId} performed ${action} on ${targetId}`, details)

  try {
    const delegate = (
      prisma as unknown as {
        auditLog?: { create?: (args: { data: Record<string, unknown> }) => Promise<unknown> }
      }
    )?.auditLog
    if (delegate && typeof delegate.create === 'function') {
      await delegate.create({
        data: {
          adminId,
          action,
          targetId,
          details: JSON.parse(JSON.stringify(details || {})),
        },
      })
    }
  } catch (err) {
    // Non-blocking fallback, but always surface audit write failures in server logs
    console.error('[AUDIT] DB persistence failed:', (err as Error)?.message || err)
  }
}
