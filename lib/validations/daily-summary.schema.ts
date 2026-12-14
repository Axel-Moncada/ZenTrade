import { z } from "zod";

// Schema para actualizar daily summary (notas y/o foto paths)
export const updateDailySummarySchema = z.object({
  notes: z
    .string()
    .max(2000, "Notes can't be longer than 2000 characters")
    .optional()
    .nullable(),
  micro_photo_path: z.string().max(500).optional().nullable(),
  macro_photo_path: z.string().max(500).optional().nullable(),
});

// Backwards-compat alias
export const updateDailySummaryNotesSchema = updateDailySummarySchema;

export type UpdateDailySummaryInput = z.infer<typeof updateDailySummarySchema>;
export type UpdateDailySummaryNotesInput = UpdateDailySummaryInput;
