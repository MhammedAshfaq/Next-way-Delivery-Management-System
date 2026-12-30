import { Injectable } from '@nestjs/common';
import { AuditRepository } from '../../db/audit/audit.repository';
import { AuditContext } from '../../types/audit/audit.types';

@Injectable()
export class AuditService {
  constructor(private readonly auditRepository: AuditRepository) {}

  async record(eventType: string, context: AuditContext = {}): Promise<void> {
    await this.auditRepository.record(eventType, context);
  }
}
