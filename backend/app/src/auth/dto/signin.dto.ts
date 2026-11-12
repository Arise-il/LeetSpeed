import { Transform } from 'class-transformer';
import {
    IsEmail,
    IsNotEmpty,
    IsString,
    Length,
    MaxLength,
    MinLength,
} from 'class-validator';

export class SigninDto {
    @Transform(({ value }) => {
        if (typeof value === 'string') {
            return value.trim().toLowerCase();
        }
        return value;
    })
    @IsEmail()
    @MaxLength(254)
    email!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(1024)
    password!: string;
}

// Both request DTOs live here to keep the existing auth file structure.
export class SignupDto {
    @Transform(({ value }) => {
        if (typeof value === 'string') {
            return value.trim();
        }
        return value;
    })
    @IsString()
    @Length(3, 30)
    username!: string;

    @Transform(({ value }) => {
        if (typeof value === 'string') {
            return value.trim().toLowerCase();
        }
        return value;
    })
    @IsEmail()
    @MaxLength(254)
    email!: string;

    @IsString()
    @MinLength(8)
    @MaxLength(1024)
    password!: string;
}
