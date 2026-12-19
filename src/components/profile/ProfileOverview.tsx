"use client";

import { useState, type ReactNode } from "react";
import { PencilLine, UserRound } from "lucide-react";
import { ProgressRing } from "../layout/OverviewMetrics";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import { ValueInfo } from "../ui/value-info";
import { ResidenceScene } from "./ResidenceScene";
import "./profile.css";

export function ProfilePortrait({
  name, photoUrl, photoControl, onPreview,
}: {
  name: string;
  photoUrl: string | null;
  photoControl?: ReactNode;
  onPreview?: () => void;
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
    <div className="profile-portrait">
      {onPreview ? (
        <button type="button" className="block cursor-zoom-in rounded-full"
          aria-label="Preview profile picture" onClick={onPreview}>
          {portrait}
        </button>
      ) : portrait}
      {photoControl}
    </div>
  );
}

export function ProfileHeader({
  name, photoUrl, badge, children, onEdit, disabled,
}: {
  name: string;
  photoUrl: string | null;
  badge: ReactNode;
  children: ReactNode;
  onEdit: () => void;
  disabled: boolean;
}) {
  return (
    <header className="profile-banner">
      <ResidenceScene />
      <ProfilePortrait name={name} photoUrl={photoUrl} />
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
