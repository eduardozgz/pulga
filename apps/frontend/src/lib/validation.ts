import { z } from "zod/v4";

/**
 * Creates a Formik-compatible validation function from a Zod schema
 * @param schema - The Zod schema to validate against
 * @returns A validation function that returns Formik-compatible error objects
 */
export function createZodValidator<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
) {
  return (values: z.infer<typeof schema>) => {
    try {
      schema.parse(values);
      return {};
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        for (const issue of error.issues) {
          const fieldName = issue.path[0];
          if (fieldName && typeof fieldName === "string") {
            errors[fieldName] = issue.message;
          }
        }
        return errors;
      }
      return {};
    }
  };
}

/**
 * Alternative validator that handles nested object paths
 * @param schema - The Zod schema to validate against
 * @returns A validation function that supports nested field paths
 */
export function createZodValidatorWithNestedPaths<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
) {
  return (values: z.infer<typeof schema>) => {
    try {
      schema.parse(values);
      return {};
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        for (const issue of error.issues) {
          const fieldPath = issue.path.join(".");
          if (fieldPath) {
            errors[fieldPath] = issue.message;
          }
        }
        return errors;
      }
      return {};
    }
  };
}
