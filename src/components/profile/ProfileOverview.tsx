"use client";

import { useState, type ReactNode } from "react";
import { PencilLine, UserRound } from "lucide-react";
import { ProgressRing } from "../layout/OverviewMetrics";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import { ValueInfo } from "../ui/value-info";
import { ResidenceScene } from "./ResidenceScene";
import "./profile.css";

export function ProfileHeader({
  name, photoUrl, badge, children, photoControl, onPreview, onEdit, disabled,
}: {
  name: string;
  photoUrl: string | null;
  badge: ReactNode;
  children: ReactNode;
  photoControl?: ReactNode;
  onPreview?: () => void;
  onEdit: () => void;
  disabled: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const portrait = (
    <Avatar className="profile-avatar">
      {photoUrl && failedUrl !== photoUrl ? (
        <AvatarImage src={photoUrl} alt="" onError={() => setFailedUrl(photoUrl)} />
      ) : (
        <AvatarFallback>{initials || <UserRound />}</AvatarFallback>
      )}
    </Avatar>
  );

  return (
    <header className="profile-banner">
      <ResidenceScene />
      <div className="profile-portrait">
        {onPreview ? (
          <button type="button" className="block cursor-zoom-in rounded-full"
            aria-label="Preview profile picture" onClick={onPreview}>
            {portrait}
          </button>
        ) : portrait}
        {photoControl}
      </div>
      <div className="profile-intro">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2>{name}</h2>
          {badge}
        </div>
        <p className="profile-subtitle">{children}</p>
        <Button size="sm" disabled={disabled} onClick={onEdit}>
          <PencilLine /> Edit profile
        </Button>
      </div>
    </header>
  );
}

export function ProfileProgress({ percent, label, detail, children }: {
  percent: number;
  label: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <div className="profile-progress">
      <div className="occupancy-ring">
        <ProgressRing rate={percent} />
        <ValueInfo label={label} detail={detail}>{percent}%</ValueInfo>
      </div>
      <div>{children}</div>
    </div>
  );
}
