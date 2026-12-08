import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Server, Socket } from 'socket.io';
import { MatchGateway } from './match.gateway.js';

describe('MatchGateway', () => {
  let gateway: MatchGateway;
  const emit = vi.fn();
  const to = vi.fn(() => ({ emit }));
  const service = {
    getRoomSnapshot: vi.fn(),
    scheduleRaceStart: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    gateway = new MatchGateway(service as never);
    gateway.server = { to } as unknown as Server;
  });

  it('schedules the race before emitting the match start event to participant rooms', async () => {
    await gateway.publishMatchStarting(42, 500, [7, 9]);

    expect(service.scheduleRaceStart).toHaveBeenCalledWith(42, 500);
    expect(to).toHaveBeenNthCalledWith(1, 'user:7');
    expect(to).toHaveBeenNthCalledWith(2, 'user:9');
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenNthCalledWith(1, 'match:starting', { roomId: 42, matchId: 500 });
    expect(emit).toHaveBeenNthCalledWith(2, 'match:starting', { roomId: 42, matchId: 500 });
  });

  it('authorizes the room before joining and sends the snapshot to the caller', async () => {
    const snapshot = { roomId: 42, sessionId: null, selfId: 7, phase: 'waiting' };
    service.getRoomSnapshot.mockResolvedValue(snapshot);
    const client = makeClient(7);

    await gateway.handleSyncRoom(client, { roomId: 42 });

    expect(service.getRoomSnapshot).toHaveBeenCalledWith(42, 7);
    expect(client.join).toHaveBeenCalledWith('room:42');
    expect(client.emit).toHaveBeenCalledWith('room:snapshot', snapshot);
    expect(client.data.matchRoomId).toBe(42);
  });

  it('does not join a room when the service denies access', async () => {
    service.getRoomSnapshot.mockResolvedValue(null);
    const client = makeClient(7);

    await gateway.handleSyncRoom(client, { roomId: 42 });

    expect(client.join).not.toHaveBeenCalled();
    expect(client.emit).toHaveBeenCalledWith('room:error', {
      code: 'NOT_ROOM_PARTICIPANT',
      message: 'You are not a participant in this room or match.',
    });
    expect(client.emit).not.toHaveBeenCalledWith('room:snapshot', expect.anything());
  });

  it('rejects malformed room IDs before calling the service', async () => {
    const client = makeClient(7);

    await gateway.handleSyncRoom(client, { roomId: '42' });

    expect(service.getRoomSnapshot).not.toHaveBeenCalled();
    expect(client.join).not.toHaveBeenCalled();
    expect(client.emit).toHaveBeenCalledWith('room:error', {
      code: 'INVALID_ROOM_ID',
      message: 'A valid roomId is required.',
    });
  });

  it('leaves the previously synced room after authorizing a different room', async () => {
    service.getRoomSnapshot.mockResolvedValue({ roomId: 43, sessionId: null, selfId: 7, phase: 'waiting' });
    const client = makeClient(7);
    client.data.matchRoomId = 42;

    await gateway.handleSyncRoom(client, { roomId: 43 });

    expect(client.leave).toHaveBeenCalledWith('room:42');
    expect(client.join).toHaveBeenCalledWith('room:43');
  });

  function makeClient(userId: number): Socket {
    return {
      data: { user: { id: userId }, matchRoomId: undefined },
      emit: vi.fn(),
      join: vi.fn().mockResolvedValue(undefined),
      leave: vi.fn().mockResolvedValue(undefined),
    } as unknown as Socket;
  }
});
