export function validateFeedback({ type, message }: { type: string; message: string }): { type?: string; message?: string } {
  const errors: { type?: string; message?: string } = {}
  if (!type) errors.type = 'Please select a message type'
  if (message.length < 10) errors.message = 'Message is required (at least 10 characters)'
  return errors
}

export function cooldownRemaining(lastTs: number | null, now: number, ms: number): number {
  if (!lastTs) return 0
  const left = ms - (now - lastTs)
  return left > 0 ? Math.ceil(left / 1000) : 0
}
