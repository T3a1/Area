import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class NodeRefDto {
  @ApiProperty({ example: 'github' })
  @IsString()
  @IsNotEmpty()
  service: string;

  @ApiProperty({ example: 'issue_opened' })
  @IsString()
  @IsNotEmpty()
  type: string;
}

export class CreateWorkflowDto {
  @ApiProperty({ example: 'Notify on new issue', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiProperty({ type: NodeRefDto })
  @IsObject()
  @ValidateNested()
  @Type(() => NodeRefDto)
  trigger: NodeRefDto;

  @ApiProperty({ type: [NodeRefDto], minItems: 1 })
  @IsArray()
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @Type(() => NodeRefDto)
  reactions: NodeRefDto[];
}

export class WorkflowDto extends CreateWorkflowDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  declare enabled: boolean;
}

/** Shape of the body Nest's ValidationPipe returns on a 400. */
export class ValidationErrorDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ type: [String], example: ['name should not be empty'] })
  message: string[];

  @ApiProperty({ example: 'Bad Request' })
  error: string;
}
