import { z } from "@hono/zod-openapi";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { v7 as uuidv7 } from "uuid";

export const ErrorBodySchema = z
  .object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string(),
  })
  .openapi("ErrorBody");

export const ErrorEnvelopeSchema = z
  .object({
    error: ErrorBodySchema,
  })
  .openapi("ErrorEnvelope");

export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

export class AppError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message: string): AppError {
    return new AppError(400, "VALIDATION_ERROR", message);
  }

  static unauthorized(message: string): AppError {
    return new AppError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message: string): AppError {
    return new AppError(403, "FORBIDDEN", message);
  }

  static notFound(message: string): AppError {
    return new AppError(404, "NOT_FOUND", message);
  }

  static conflict(currentVersion: number, updatedAt: number): AppError {
    return new AppError(
      409,
      "VERSION_CONFLICT",
      "Scene version does not match current server version.",
      {
        currentVersion,
        updatedAt,
      },
    );
  }

  static internal(message: string): AppError {
    return new AppError(500, "INTERNAL_ERROR", message);
  }

  toEnvelope(): ErrorEnvelope {
    const error: ErrorEnvelope["error"] = {
      code: this.code,
      message: this.message,
      requestId: `req_${uuidv7()}`,
    };
    if (this.details !== undefined) {
      error.details = this.details;
    }
    return { error };
  }
}
