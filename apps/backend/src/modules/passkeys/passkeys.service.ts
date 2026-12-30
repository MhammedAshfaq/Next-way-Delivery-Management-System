import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { ERROR_MESSAGES } from "../../common/constants/messages.constants";
import {
  LoginPasskey,
  PasskeysRepository,
} from "../../db/passkeys/passkeys.repository";
import { UniqueConstraintViolation } from "../../db/repository-errors";
import { passkeyLoginTransformer } from "../../transformers/auth/auth.transformer";
import {
  listPasskeysTransformer,
  loginOptionsTransformer,
  registerPasskeyTransformer,
  registrationOptionsTransformer,
} from "../../transformers/passkeys/passkeys.transformer";
import { AuditContext } from "../../types/audit/audit.types";
import {
  ActorContext,
  ClientContext,
} from "../../types/auth/request-context.types";
import { AuditService } from "../audit/audit.service";
import { accountLockedException } from "../auth/account-locked.exception";
import { AuthService } from "../auth/auth.service";
import { TokenResponseDto } from "../auth/dto/response/token-response.dto";
import { PasskeyLoginDto } from "./dto/request/passkey-login.dto";
import { PasskeyRegistrationOptionsDto } from "./dto/request/passkey-registration-options.dto";
import { RegisterPasskeyDto } from "./dto/request/register-passkey.dto";
import {
  PasskeyLoginOptionsResponseDto,
  PasskeyRegistrationOptionsResponseDto,
} from "./dto/response/passkey-options-response.dto";
import { PasskeyResponseDto } from "./dto/response/passkey-response.dto";
import {
  PASSKEY_APP_NAME,
  PASSKEY_LOGIN_TTL_MS,
  PASSKEY_REGISTRATION_TTL_MS,
} from "./passkeys.constants";

@Injectable()
export class PasskeysService {
  private readonly origin: string;
  /** The domain passkeys belong to. Changing it makes every registered passkey unusable. */
  private readonly rpID: string;

  constructor(
    config: ConfigService,
    private readonly passkeysRepository: PasskeysRepository,
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
  ) {
    this.origin = config.getOrThrow<string>("WEB_APP_ORIGIN");
    this.rpID = new URL(this.origin).hostname;
  }

  async loginOptions(): Promise<PasskeyLoginOptionsResponseDto> {
    // No username is asked for, so this cannot reveal which accounts exist or have passkeys.
    const options = await generateAuthenticationOptions({
      rpID: this.rpID,
      userVerification: "required",
      timeout: PASSKEY_LOGIN_TTL_MS,
    });
    console.log("loginOptions generated", { options });
    await this.passkeysRepository.saveChallenge({
      challenge: options.challenge,
      purpose: "LOGIN",
      expiresAt: new Date(Date.now() + PASSKEY_LOGIN_TTL_MS),
    });
    return loginOptionsTransformer(options);
  }

  async login(
    dto: PasskeyLoginDto,
    client: ClientContext,
  ): Promise<TokenResponseDto> {
    const { id: credentialId } = dto.response;
    const passkey =
      typeof credentialId === "string"
        ? await this.passkeysRepository.findForLogin(credentialId)
        : null;
    if (!passkey) {
      return this.rejectLogin(client);
    }

    const verified = await this.verifyLogin(dto.response, passkey);
    const accepted =
      verified !== null &&
      (await this.passkeysRepository.consumeChallenge(
        verified.challenge,
        "LOGIN",
        null,
      )) &&
      (await this.passkeysRepository.recordUse(
        passkey.id,
        passkey.counter,
        verified.counter,
      ));
    if (!accepted || passkey.user.status !== "ACTIVE") {
      return this.rejectLogin(client, passkey.userId);
    }
    if (passkey.user.lockedUntil && passkey.user.lockedUntil > new Date()) {
      return this.rejectLogin(
        client,
        passkey.userId,
        accountLockedException(passkey.user.lockedUntil),
      );
    }

    const tokens = await this.authService.startSession({
      userId: passkey.userId,
      session: { ...client, deviceName: dto.deviceName },
      eventType: "auth.passkey_login.succeeded",
    });
    if (!tokens) {
      return this.rejectLogin(client, passkey.userId);
    }
    return passkeyLoginTransformer(tokens.accessToken, tokens.refreshToken);
  }

  async registrationOptions(
    dto: PasskeyRegistrationOptionsDto,
    actor: ActorContext,
  ): Promise<PasskeyRegistrationOptionsResponseDto> {
    // Otherwise anyone at an unlocked computer could add a passkey of their own.
    await this.authService.assertCurrentPassword(
      actor.userId,
      dto.currentPassword,
    );
    const user = await this.passkeysRepository.findRegistrationUser(
      actor.userId,
    );
    if (!user) {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }

    const options = await generateRegistrationOptions({
      rpName: PASSKEY_APP_NAME,
      rpID: this.rpID,
      userID: new TextEncoder().encode(actor.userId),
      userName: user.username,
      userDisplayName: `${user.firstName} ${user.lastName}`,
      timeout: PASSKEY_REGISTRATION_TTL_MS,
      excludeCredentials: user.passkeys.map(({ credentialId, transports }) => ({
        id: credentialId,
        transports,
      })),
      // A resident key lets the device offer the passkey without a username being typed.
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
      },
    });
    await this.passkeysRepository.saveChallenge({
      challenge: options.challenge,
      purpose: "REGISTRATION",
      userId: actor.userId,
      expiresAt: new Date(Date.now() + PASSKEY_REGISTRATION_TTL_MS),
    });
    return registrationOptionsTransformer(options);
  }

  async register(
    dto: RegisterPasskeyDto,
    actor: ActorContext,
  ): Promise<PasskeyResponseDto> {
    const verified = await this.verifyRegistration(dto.response);
    if (
      !verified ||
      !(await this.passkeysRepository.consumeChallenge(
        verified.challenge,
        "REGISTRATION",
        actor.userId,
      ))
    ) {
      throw new BadRequestException(
        ERROR_MESSAGES.PASSKEYS.REGISTRATION_FAILED,
      );
    }

    const { credential } = verified;
    try {
      const passkey = await this.passkeysRepository.create(
        {
          userId: actor.userId,
          name: dto.name.trim(),
          credentialId: credential.id,
          publicKey: credential.publicKey,
          counter: credential.counter,
          transports: knownTransports(credential.transports),
        },
        toAuditContext(actor),
      );
      return registerPasskeyTransformer(passkey);
    } catch (error) {
      if (error instanceof UniqueConstraintViolation) {
        throw new ConflictException(ERROR_MESSAGES.PASSKEYS.DUPLICATE);
      }
      throw error;
    }
  }

  async list(actor: ActorContext): Promise<PasskeyResponseDto[]> {
    return listPasskeysTransformer(
      await this.passkeysRepository.findManyByUser(actor.userId),
    );
  }

  async remove(id: string, actor: ActorContext): Promise<void> {
    if (
      !(await this.passkeysRepository.remove(
        id,
        actor.userId,
        toAuditContext(actor),
      ))
    ) {
      throw new NotFoundException(ERROR_MESSAGES.PASSKEYS.NOT_FOUND);
    }
  }

  /**
   * Checks the signature, website, and that the device verified the user. The caller must then
   * consume the returned challenge, which proves this server issued it and it was not used before.
   */
  private async verifyLogin(
    response: AuthenticationResponseJSON,
    passkey: LoginPasskey,
  ): Promise<{ challenge: string; counter: number } | null> {
    let challenge = "";
    try {
      const result = await verifyAuthenticationResponse({
        response,
        expectedChallenge: (signedChallenge) => {
          challenge = signedChallenge;
          return true;
        },
        expectedOrigin: this.origin,
        expectedRPID: this.rpID,
        requireUserVerification: true,
        credential: {
          id: passkey.credentialId,
          publicKey: new Uint8Array(passkey.publicKey),
          counter: Number(passkey.counter),
        },
      });
      return result.verified
        ? { challenge, counter: result.authenticationInfo.newCounter }
        : null;
    } catch {
      // The library throws for every malformed or mismatched response.
      return null;
    }
  }

  /** The caller must consume the returned challenge, as for verifyLogin. */
  private async verifyRegistration(response: RegistrationResponseJSON) {
    let challenge = "";
    try {
      const result = await verifyRegistrationResponse({
        response,
        expectedChallenge: (signedChallenge) => {
          challenge = signedChallenge;
          return true;
        },
        expectedOrigin: this.origin,
        expectedRPID: this.rpID,
        requireUserVerification: true,
      });
      return result.verified
        ? { challenge, credential: result.registrationInfo.credential }
        : null;
    } catch {
      return null;
    }
  }

  private async rejectLogin(
    client: ClientContext,
    targetUserId?: string,
    exception: Error = new UnauthorizedException(
      ERROR_MESSAGES.PASSKEYS.LOGIN_FAILED,
    ),
  ): Promise<never> {
    await this.auditService.record("auth.login.failed", {
      targetUserId,
      ...client,
      metadata: { method: "passkey" },
    });
    throw exception;
  }
}

/** Browser-supplied hints about how to reach the device, limited to what the column can hold. */
function knownTransports(transports: unknown): string[] {
  return Array.isArray(transports)
    ? transports
        .filter(
          (item): item is string =>
            typeof item === "string" && item.length <= 32,
        )
        .slice(0, 10)
    : [];
}

function toAuditContext(actor: ActorContext): AuditContext {
  return {
    actorUserId: actor.userId,
    targetUserId: actor.userId,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  };
}
