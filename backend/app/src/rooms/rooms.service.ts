import { Injectable } from '@nestjs/common';
import { CreateRoomDto } from './dto/create-room.dto.js';
import { UpdateRoomDto } from './dto/update-room.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomStatus } from '../generated/prisma/enums.js';
import { AppException } from '../common/app.exception.js';

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(createRoomDto: CreateRoomDto, id: number) {
    let roomCode = generateRoomCode();

    while (await this.prisma.room.findUnique({
      where: { roomCode },
    })) {
      roomCode = generateRoomCode();
    }

    const user = await this.prisma.user.findUnique({ where: { id } });

    const room = await this.prisma.room.create({
      data: {
        roomCode,
        ownerId: id,
        difficulty: createRoomDto.difficulty,
        paragraphMode: createRoomDto.paragraphMode,
        maxTime: createRoomDto.maxTime,
        maxPlayers: createRoomDto.maxPlayers,
        customParagraph: createRoomDto.paragraph || generateRandomParagraph(createRoomDto.difficulty),
        status: RoomStatus.WAITING,
      },
    });
    
    const participant = await this.prisma.roomParticipant.create({
      data: {
        roomId: room.id,
        userId: id,
        isReady: false,
      },
    });

    return {
      roomId: room.id,
      roomCode: room.roomCode,
      ownerId: room.ownerId,
      status: room.status,
      config: {
        paragraphMode: room.paragraphMode,
        difficulty: room.difficulty,
        paragraph: room.customParagraph ?? '',
        maxTime: room.maxTime,
        maxPlayers: room.maxPlayers,
      },
      players: [
        {
          id: user?.id,
          name: user?.username,
          rating: user?.eloRating,
          avatar: user?.avatarUrl,
          isReady: false,
        },
      ],
      currentMatchId: null,
    };
  }

  async findOne(id: number) {
    const room = await this.prisma.room.findUnique({
      where: { id }, include: {
        participants: {
          select: {
            isReady: true,
            user: {
              select: {
                id: true,
                username: true,
                eloRating: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });
    if (!room) {
      throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
    }
    return {
      roomId: room?.id,
      roomCode: room?.roomCode,
      ownerId: room?.ownerId,
      status: room?.status,
      config: {
        paragraphMode: room?.paragraphMode,
        difficulty: room?.difficulty,
        paragraph: room?.customParagraph ?? '',
        maxTime: room?.maxTime,
        maxPlayers: room?.maxPlayers,
      },
      players: room?.participants.map((participant) => ({
          id: participant.user.id,
          name: participant.user.username,
          rating: participant.user.eloRating,
          avatar: participant.user.avatarUrl,
          isReady: participant.isReady,
        })),
      currentMatchId: null,
    };
  }

  async join(updateRoomDto: UpdateRoomDto, userId: number) {
    const room = await this.prisma.room.findUnique(
      { where:{roomCode: updateRoomDto.roomCode} }
    );
    if (!room) {
      throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
    }
    const participant = await this.prisma.roomParticipant.create({
      data: {
        roomId: room.id,
        userId: userId,
        isReady: false,
      },
    });
  }

  remove(id: number) {
    return `This action removes a #${id} room`;
  }
}

function generateRoomCode() {
  let roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
  return roomCode;
}

function generateRandomParagraph(difficulty: string): any {
  switch (difficulty) {
    case 'EASY':
      return 'The quick brown fox jumps over the lazy dog.';
    case 'MEDIUM':
      return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';
    case 'HARD':
      return 'In a village of La Mancha, the name of which I have no desire to call to mind, there lived not long since one of those gentlemen that keep a lance in the lance-rack, an old buckler, a lean hack, and a greyhound for coursing.';
    default:
      return 'The quick brown fox jumps over the lazy dog.';
  }
}

