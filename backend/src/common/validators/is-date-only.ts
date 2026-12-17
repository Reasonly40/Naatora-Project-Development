import { ValidationOptions, registerDecorator } from 'class-validator';
import { isValidDateOnly } from '../utils/date-only';

/** Validasi field tanggal berformat YYYY-MM-DD (tanpa jam). */
export function IsDateOnly(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isDateOnly',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a valid date in YYYY-MM-DD format`,
        ...options,
      },
      validator: { validate: (value: unknown) => isValidDateOnly(value) },
    });
}