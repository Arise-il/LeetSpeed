import { BadRequestException, Body, Controller, Query, Get, Param, Patch, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiBody, ApiConsumes, ApiOperation } from '@nestjs/swagger';
import 'multer';
import { avatarUploadConfig } from './avatar-upload.config.js';
import { SearchUsersDto } from './dto/search-users.dto.js';

@UseGuards(AuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Get()
  all(@Query() query: SearchUsersDto) {
    return this.usersService.searchUsers(query);
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.usersService.getOwnProfile(req.user.id);
  }

  @Patch('me')
  updateMe(@Req() req: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateCallerUsername(req.user.id, dto.username);
  }

  @Get(':id')
  publicProfile(@Param() id: number) {
    return this.usersService.findPublicProfileById(id);
  }

  @ApiOperation({ summary: 'Upload user avatar' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Avatar image (maximum size: 2 MB)',
        },
      },
      required: ['file'],
    },
  })
  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file', avatarUploadConfig))
  uploadAvatar(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Send the image in a multipart field named "file".');
    }
    return this.usersService.uploadOwnAvatar(req.user.id, file);
  }
}
