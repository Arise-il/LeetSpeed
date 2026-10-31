import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class AdminSigninDto {
    @IsEmail()
    email: string;

    @IsString()
    @IsNotEmpty()
    password: string;
}