import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Server } from 'socket.io';
import { MatchGateway } from './match.gateway.js';

describe('MatchGateway.publishMatchStarting', () => {
  let gateway: MatchGateway;
  const emit = vi.fn();
  const to = vi.fn(() => ({ emit }));

  beforeEach(() => {
    vi.clearAllMocks();
    gateway = new MatchGateway();
    gateway.server = { to } as unknown as Server;
  });

  it('emits the match event only to the participant user rooms', () => {
    gateway.publishMatchStarting(42, 500, [7, 9]);

    expect(to).toHaveBeenNthCalledWith(1, 'user:7');
    expect(to).toHaveBeenNthCalledWith(2, 'user:9');
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenNthCalledWith(1, 'match:starting', {
      roomId: 42,
      matchId: 500,
    });
    expect(emit).toHaveBeenNthCalledWith(2, 'match:starting', {
      roomId: 42,
      matchId: 500,
    });
  });
});
