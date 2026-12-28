import { Injectable } from '@nestjs/common';
import { AuditContext, AuditRepository } from '../db/audit/audit.repository';

@Injectable()
export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

  async record(eventType: string, context: AuditContext = {}): Promise<void> {
    await this.repository.record(eventType, context);
  }
}
