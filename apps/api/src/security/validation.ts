import { z } from "zod";
export const uuidSchema = z.string().uuid();
export const paginationSchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25) });
export const safeText = (max = 5000) => z.string().trim().min(1).max(max);
