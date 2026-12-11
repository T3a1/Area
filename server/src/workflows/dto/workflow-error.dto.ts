import { BadRequestException, type ValidationError } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import type { SchemaError } from '../../nodes/node-schema.js';

export class FieldErrorDto {
  @ApiProperty({
    description: 'Dot path from the request body root.',
    example: 'definition.then.0.params.channel',
  })
  path: string;

  @ApiProperty({ example: 'is required' })
  message: string;
}

/** Body of every `400` of `/workflows`: one entry per faulty field. */
export class InvalidWorkflowDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Invalid workflow' })
  message: string;

  @ApiProperty({ type: [FieldErrorDto] })
  errors: FieldErrorDto[];
}

export function invalidWorkflow(errors: SchemaError[]): BadRequestException {
  const body: InvalidWorkflowDto = {
    statusCode: 400,
    message: 'Invalid workflow',
    errors,
  };
  return new BadRequestException(body);
}

/** `ValidationPipe` errors (the DTO outline) in the same `{ path, message }` form. */
export function fromValidationErrors(
  errors: ValidationError[],
): BadRequestException {
  const flat: SchemaError[] = [];
  const walk = (list: ValidationError[], prefix: string) => {
    for (const error of list) {
      const path =
        prefix === '' ? error.property : `${prefix}.${error.property}`;
      for (const message of Object.values(error.constraints ?? {})) {
        flat.push({ path, message });
      }
      walk(error.children ?? [], path);
    }
  };
  walk(errors, '');
  return invalidWorkflow(flat);
}
