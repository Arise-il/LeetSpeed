import type { CSSProperties } from "react";
import type { RacePlayer } from "../../types/race";
import UserAvatar from "../ui/UserAvatar";

export default function RaceLane({ player, isSelf }: { player: RacePlayer; isSelf: boolean }) {
  const percentage = Math.max(0, Math.min(100, player.progress));
  return (
    <div
      className="flex h-[72px] items-center gap-4 rounded-[21px] border-[3px] border-[var(--lane-color)]/50 pr-3 pl-5 max-[900px]:gap-2 max-[900px]:pl-[10px] max-[580px]:h-16 max-[580px]:gap-1 max-[580px]:rounded-[15px] max-[580px]:border-2 max-[580px]:px-[6px] [@media(min-width:581px)_and_(max-height:900px)]:h-[60px]"
      style={{ "--lane-color": player.color } as CSSProperties}
    >
      <div className="flex min-w-0 flex-[0_0_220px] items-center gap-[14px] [&_strong]:block [&_strong]:text-lg [&_strong]:font-semibold [&_strong]:whitespace-nowrap [&_small]:mt-[5px] [&_small]:block [&_small]:text-xs [&_small]:text-[#898989] max-[900px]:basis-[155px] max-[900px]:gap-[9px] max-[900px]:[&_strong]:text-sm max-[580px]:basis-[105px] max-[580px]:gap-1 max-[580px]:[&_strong]:text-xs max-[580px]:[&_small]:text-[10px]">
        <UserAvatar
          username={player.name}
          avatarUrl={player.avatarUrl}
          className="size-11 border-2 border-[var(--lane-color)] bg-[var(--lane-color)]/15 font-semibold text-[var(--lane-color)] max-[580px]:size-7 max-[580px]:text-xs"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <strong className="truncate" title={player.name}>{player.name}</strong>
            {isSelf && <span className="shrink-0 text-xs font-semibold text-[var(--lane-color)] max-[580px]:text-[10px]">(You)</span>}
          </div>
          <small>{player.wpm} WPM</small>
        </div>
      </div>
      <div
        className="relative mx-6 h-[54px] min-w-0 flex-1 max-[580px]:mx-[17px] max-[580px]:h-11"
        role="progressbar"
        aria-label={player.name}
        aria-valuenow={Math.floor(percentage)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="absolute inset-x-0 bottom-[7px] h-[6px] rounded opacity-25 bg-[repeating-linear-gradient(to_right,var(--lane-color)_0_22px,transparent_22px_36px)] max-[580px]:h-1" />
        <div
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${percentage}%` }}
        >
          <div className="absolute inset-x-0 bottom-[7px] h-[6px] rounded bg-[repeating-linear-gradient(to_right,var(--lane-color)_0_22px,transparent_22px_36px)] max-[580px]:h-1" />
        </div>
        {/* Position changes instantly. No transition, keyframes or animation. */}
        <img
          className="absolute bottom-0 size-[60px] -translate-x-1/2 animate-none object-contain transition-none max-[580px]:size-[42px] [@media(min-width:581px)_and_(max-height:900px)]:size-[52px]"
          src={player.car}
          alt=""
          style={{ left: `${percentage}%` }}
        />
      </div>
      <span className="w-[34px] text-right text-xs text-[var(--lane-color)] tabular-nums max-[580px]:w-[27px] max-[580px]:text-[10px]">
        {Math.floor(percentage)}%
      </span>
      <img
        className="h-[59px] w-[50px] shrink-0 object-contain max-[580px]:h-9 max-[580px]:w-[23px]"
        src={player.flag}
        alt=""
      />
    </div>
  );
}
