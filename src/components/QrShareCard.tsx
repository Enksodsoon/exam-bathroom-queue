"use client";

import { RoomSharePanel } from "./RoomSharePanel";

interface QrShareCardProps {
  sessionId: string;
  roomName?: string;
  memberCount?: number;
}

export function QrShareCard({
  sessionId,
  roomName,
  memberCount,
}: QrShareCardProps) {
  return (
    <section
      aria-label="Share Room"
      className="rounded-xl border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-[#161922]"
    >
      <RoomSharePanel
        roomCode={sessionId}
        roomName={roomName}
        memberCount={memberCount}
      />
    </section>
  );
}
