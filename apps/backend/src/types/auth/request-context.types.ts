/** Where a request came from. Used for session records and audit logs. */
export interface ClientContext {
  ipAddress?: string;
  userAgent?: string;
}

/** Details saved with a login session. */
export interface SessionContext extends ClientContext {
  deviceName?: string;
}

/** The signed-in user making a request, and where it came from. */
export interface ActorContext extends ClientContext {
  userId: string;
}
