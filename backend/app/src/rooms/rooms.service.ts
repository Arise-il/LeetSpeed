import { Injectable } from '@nestjs/common';
import { CreateRoomDto } from './dto/create-room.dto.js';
import { playerStatusDto, RoomCodeDto, UpdateRoomDto } from './dto/update-room.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  MatchStatus,
  ParagraphMode,
  RoomStatus,
} from '../generated/prisma/enums.js';
import { AppException } from '../common/app.exception.js';
import { MatchGateway } from '../socket/match.gateway.js';

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matchGateway: MatchGateway,
  ) { }

  async create(createRoomDto: CreateRoomDto, id: number) {

    const user = await this.prisma.user.findUnique({ where: { id } });

    let roomCode = generateRoomCode();

    while (await this.prisma.room.findUnique({
      where: { roomCode },
    })) {
      roomCode = generateRoomCode();
    }

    const existingParticipant = await this.prisma.roomParticipant.findFirst({
      where: {
        userId: id,
        room: {
          status: {
            not: RoomStatus.CLOSED,
          },
        },
      },
    });

    if (existingParticipant) {
      throw new AppException(400, 'ALREADY_IN_ROOM', `User is already in a room.`);
    }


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

  async join(updateRoomDto: RoomCodeDto, userId: number) {
    const room = await this.prisma.room.findUnique(
      { where: { roomCode: updateRoomDto.roomCode } }
    );
    if (!room) {
      throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
    }
    if (room.status === RoomStatus.CLOSED) {
      throw new AppException(400, 'ROOM_NOT_JOINABLE', `Room is closed.`);
    }
    if (room.maxPlayers <= (await this.prisma.roomParticipant.count({ where: { roomId: room.id } }))) {
      throw new AppException(400, 'ROOM_FULL', `Room is full.`);
    }
    const existingParticipant = await this.prisma.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId: userId,
        },
      },
    });
    const participantInAnotherRoom = await this.prisma.roomParticipant.findFirst({
      where: {
        userId: userId,
        room: {
          status: {
            not: RoomStatus.CLOSED,
          },
        },
      },
    });

    if (existingParticipant || participantInAnotherRoom) {
      throw new AppException(400, 'ALREADY_JOINED', `User is already in a room.`);
    }
    const participant = await this.prisma.roomParticipant.create({
      data: {
        roomId: room.id,
        userId: userId,
        isReady: false,
      },
    });
    return await this.findOne(room.id);
  }

  async edit(id: number, updateRoomDto: UpdateRoomDto, userId: number) {
    const room = await this.prisma.room.findUnique({
      where: { id: id }
    });
    if (!room) {
      throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
    }

    if (room.ownerId !== userId) {
      throw new AppException(403, 'FORBIDDEN', `User is not the owner of the room.`);
    }

    const updatedRoom = await this.prisma.room.update({
      where: { id: room.id },
      data: {
        difficulty: updateRoomDto?.difficulty,
        paragraphMode: updateRoomDto.paragraphMode,
        maxTime: updateRoomDto.maxTime,
        maxPlayers: updateRoomDto.maxPlayers,
        customParagraph: updateRoomDto.paragraph,
        status: RoomStatus.WAITING,
      },
    });

    return await this.findOne(updatedRoom.id);
  }

  async ready(playerStatusDto: playerStatusDto, id: number, userId: number) {
    const room = await this.prisma.room.findUnique({
      where: { id },
    });
    if (!room) {
      throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
    }
    const participant = await this.prisma.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: id,
          userId: userId,
        },
      },
    });
    if (!participant) {
      throw new AppException(404, 'PARTICIPANT_NOT_FOUND', `Participant not found in the room.`);
    }

    const updatedParticipant = await this.prisma.roomParticipant.update({
      where: {
        roomId_userId: {
          roomId: id,
          userId: userId,
        },
      },
      data: {
        isReady: playerStatusDto.isReady === 'true',
      },
    });
    return {
      roomId: room.id,
      playerId: updatedParticipant.userId,
      isReady: updatedParticipant.isReady,
      canStart: (await this.prisma.roomParticipant.count({ where: { roomId: room.id, isReady: true } })) === room.maxPlayers,
    };
  }

  async leave(id: number, userId: number) {

    const room = await this.prisma.room.findUnique({
      where: { id },
    });
    if (!room) {
      throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
    }
    const participant = await this.prisma.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: id,
          userId: userId,
        },
      },
    });
    if (!participant) {
      throw new AppException(404, 'PARTICIPANT_NOT_FOUND', `Participant not found in the room.`);
    }

    const roomOwner = room.ownerId === userId;

    await this.prisma.roomParticipant.delete({
      where: {
        roomId_userId: {
          roomId: id,
          userId: userId,
        },
      },
    });
    if (roomOwner) {
      await this.prisma.room.update({
        where: { id },
        data: { status: RoomStatus.CLOSED },
      });
    }
    return {
      roomId: room.id,
      "left": true,
      "roomclose": roomOwner,
    };
  }

  async getMyActiveRoom(userId: number) {
    const participant = await this.prisma.roomParticipant.findFirst({
      where: {
        userId,
        room: {
          status: { not: 'CLOSED' },
        },
      },
      select: {
        roomId: true,
      },
    });

    return {
      roomId: participant?.roomId ?? null,
    };
  }

  async start(id: number, userId: number) {
    const result = await this.prisma.$transaction(async (tx) => {
      const room = await tx.room.findUnique({ where: { id } });
      if (!room) {
        throw new AppException(404, 'ROOM_NOT_FOUND', 'Room not found.');
      }
      if (room.ownerId !== userId) {
        throw new AppException(403, 'NOT_ROOM_OWNER', 'Only the room owner can start a match.');
      }
      if (room.status !== RoomStatus.WAITING) {
        throw new AppException(409, 'ROOM_NOT_WAITING', 'The room is not waiting for a match.');
      }

      const unfinishedMatch = await tx.match.findFirst({
        where: {
          roomId: id,
          status: { in: [MatchStatus.STARTING, MatchStatus.RACING] },
        },
        select: { id: true },
      });
      if (unfinishedMatch) {
        throw new AppException(409, 'ROOM_NOT_WAITING', 'The room already has an unfinished match.');
      }

      const participants = await tx.roomParticipant.findMany({
        where: { roomId: id, leftAt: null },
        orderBy: { joinedAt: 'asc' },
        select: {
          userId: true,
          isReady: true,
          user: { select: { username: true } },
        },
      });
      if (participants.length < 2) {
        throw new AppException(409, 'NOT_ENOUGH_PLAYERS', 'At least two active players are required.');
      }
      if (participants.some((participant) => !participant.isReady)) {
        throw new AppException(409, 'PLAYERS_NOT_READY', 'All active players must be ready.');
      }

      let paragraphId: number | null = null;
      let paragraphText: string;
      if (room.paragraphMode === ParagraphMode.CUSTOM) {
        if (!room.customParagraph?.trim()) {
          throw new AppException(400, 'INVALID_CONFIG', 'The room has no custom paragraph.');
        }
        paragraphText = room.customParagraph;
      } else {
        if (!room.difficulty) {
          throw new AppException(409, 'NO_PARAGRAPH_AVAILABLE', 'No paragraph is available for this room.');
        }
        const paragraphs = await tx.paragraph.findMany({
          where: { difficulty: room.difficulty },
          select: { id: true, text: true },
        });
        if (paragraphs.length === 0) {
          throw new AppException(409, 'NO_PARAGRAPH_AVAILABLE', 'No paragraph is available for this room.');
        }
        const paragraph = paragraphs[Math.floor(Math.random() * paragraphs.length)];
        paragraphId = paragraph.id;
        paragraphText = paragraph.text;
      }

      const match = await tx.match.create({
        data: {
          roomId: id,
          paragraphId,
          paragraphText,
          maxTime: room.maxTime,
          status: MatchStatus.STARTING,
          participants: {
            create: participants.map(({ userId: participantId }) => ({ userId: participantId })),
          },
        },
        select: { id: true },
      });

      // The conditional transition makes concurrent start requests single-winner.
      const transition = await tx.room.updateMany({
        where: { id, status: RoomStatus.WAITING },
        data: { status: RoomStatus.STARTING, currentMatchId: match.id },
      });
      if (transition.count !== 1) {
        throw new AppException(409, 'ROOM_NOT_WAITING', 'The room is not waiting for a match.');
      }

      return {
        matchId: match.id,
        roomId: id,
        status: 'starting' as const,
        paragraph: { paragraphId, text: paragraphText },
        maxTime: room.maxTime,
        players: participants.map((participant) => ({
          id: participant.userId,
          name: participant.user.username,
        })),
      };
    });

    this.matchGateway.publishMatchStarting(
      result.roomId,
      result.matchId,
      result.players.map((player) => player.id),
    );

    return result;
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

