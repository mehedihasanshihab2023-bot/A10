import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarClock, MapPin, Video } from "lucide-react";
import { Avatar, Badge } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { StarRating } from "@/components/stars";
import { formatCurrency, formatDate, formatTime } from "@/lib/utils";
import type { DoctorDTO } from "@/types";

export function DoctorCard({ doctor }: { doctor: DoctorDTO }) {
  const next = doctor.nextAvailable;

  return (
    <article className="card card-lift group flex h-full flex-col p-5">
      <div className="flex items-start gap-3.5">
        <div className="relative">
          <Avatar src={doctor.image} name={doctor.name} size={58} className="rounded-2xl" />
          {doctor.verified && (
            <span
              className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-fg ring-2 ring-surface"
              title="BMDC verified"
            >
              <BadgeCheck className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15.5px] font-bold text-fg">{doctor.name}</h3>
          <p className="mt-0.5 line-clamp-1 text-[13px] font-medium text-primary-strong dark:text-primary">
            {doctor.specialty || doctor.department}
          </p>
          <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">{doctor.qualifications}</p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <Badge>{doctor.department}</Badge>
        <Badge tone="bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300">
          {doctor.experienceYears}+ yrs exp
        </Badge>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[40px] text-[13px] leading-relaxed text-muted">{doctor.bio}</p>

      <div className="mt-3 space-y-1.5 text-[12.5px] text-muted">
        <p className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">
            {doctor.clinicName} · {doctor.location}
          </span>
        </p>
        <div className="flex items-center justify-between gap-2">
          <StarRating value={doctor.rating} showValue count={doctor.reviewCount} />
          <span className="text-right">
            <span className="text-base font-bold text-fg">{formatCurrency(doctor.fee)}</span>
            <span className="text-[11px] text-muted"> / visit</span>
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-line bg-bg px-3 py-2 text-[12px]">
        {next ? (
          <span className="flex items-center gap-2 text-fg">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">
              Next slot: <strong className="font-semibold">{formatDate(next.date, { day: "numeric", month: "short" })}, {formatTime(next.startTime)}</strong>
            </span>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-muted">
              {next.mode === "Online" ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
              {next.mode}
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-2 text-muted">
            <CalendarClock className="h-3.5 w-3.5" /> No open slots right now — check back soon
          </span>
        )}
      </div>

      <div className="mt-4 flex gap-2 pt-0.5">
        <Link href={`/doctors/${doctor._id}`} className={buttonClass("secondary", "sm", "flex-1")}>
          View profile
        </Link>
        <Link href={`/doctors/${doctor._id}#slots`} className={buttonClass("primary", "sm", "flex-1")}>
          Book now
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
