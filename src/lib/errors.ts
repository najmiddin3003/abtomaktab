export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const Errors = {
  unauthorized: () => new ApiError(401, "UNAUTHORIZED", "Avval tizimga kiring."),
  forbidden: () => new ApiError(403, "FORBIDDEN", "Bu amal uchun ruxsat yo'q."),
  notFound: (what = "Ma'lumot") => new ApiError(404, "NOT_FOUND", `${what} topilmadi.`),
  badRequest: (message: string, details?: unknown) => new ApiError(400, "BAD_REQUEST", message, details),
  conflict: (message: string) => new ApiError(409, "CONFLICT", message),
  tooMany: () => new ApiError(429, "RATE_LIMITED", "Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring."),
};
