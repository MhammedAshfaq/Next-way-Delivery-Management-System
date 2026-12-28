import { Prisma } from '@prisma/client';

export class UniqueConstraintViolation extends Error {
  constructor() {
    super('A unique database constraint was violated');
    this.name = 'UniqueConstraintViolation';
  }
}

export function translatePrismaError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new UniqueConstraintViolation();
  }
  throw error;
}

export async function withUniqueConstraintTranslation<T>(
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    translatePrismaError(error);
  }
}
