import type { ErrorRequestHandler, Request, RequestHandler } from "express";
import { ZodError, type z } from "zod";
import { MulterError } from "multer";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
export const notFound = (what = "That") => new ApiError(404, "NOT_FOUND", `${what} does not exist or is not public.`);
export const forbidden = (message = "You do not have access to this.") => new ApiError(403, "FORBIDDEN", message);
export const conflict = (message: string, fields?: Record<string, string>) => new ApiError(409, "CONFLICT", message, fields);

export const body = <S extends z.ZodType>(schema: S, req: Request): z.output<S> => schema.parse(req.body ?? {});
export const param = (req: Request, name = "id") => String(req.params[name]);
export const queryText = (req: Request, name: string) => {
  const v = req.query[name];
  return typeof v === "string" && v ? v.slice(0, 100) : undefined;
};
export const pageOf = (req: Request) => Math.min(1000, Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1));

export const apiNotFound: RequestHandler = () => {
  throw new ApiError(404, "NOT_FOUND", "No such endpoint.");
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const i of err.issues) fields[i.path.join(".") || "form"] ??= i.message;
    res.status(400).json({ error: { code: "INVALID", message: "Check the highlighted fields.", fields } });
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } });
    return;
  }
  if (err instanceof MulterError) {
    res.status(400).json({ error: { code: "UPLOAD", message: err.code === "LIMIT_FILE_SIZE" ? "Images must be 5 MB or smaller." : "That upload was not accepted." } });
    return;
  }
  const status = Number(err?.status ?? err?.statusCode);
  if (status >= 400 && status < 500) {
    res.status(status).json({ error: { code: "BAD_REQUEST", message: "The request could not be read." } });
    return;
  }
  if (err?.code === "P2002") {
    res.status(409).json({ error: { code: "CONFLICT", message: "That already exists." } });
    return;
  }
  console.error(`${req.method} ${req.path}`, err);
  res.status(500).json({ error: { code: "SERVER", message: "Something broke on our side. Try again." } });
};
