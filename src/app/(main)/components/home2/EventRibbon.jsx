"use client";

import { useState } from "react";
import { ArrowRight, CalendarDays, Pause, Play } from "lucide-react";
import styles from "./EventRibbon.module.css";

const registrationMessage =
  "Join Dholera's biggest investment meetup in Gurgaon.";
const registrationUrl = `https://wa.me/919958993549?text=${encodeURIComponent(registrationMessage)}`;

function RegisterLink() {
  return (
    <a
      href={registrationUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.register}
      aria-label="Register now for the Dholera investment event on WhatsApp"
    >
      Register Now
      <ArrowRight aria-hidden="true" size={16} />
    </a>
  );
}

function Announcement() {
  return (
    <span className={styles.announcement}>
      <CalendarDays className={styles.eventIcon} aria-hidden="true" />
      <span className={styles.title}>
        Upcoming Event: <strong>Dholera Investment event</strong>
      </span>
      <span className={styles.divider} />
      <span className={styles.date}>
        <CalendarDays aria-hidden="true" size={18} />
        <time dateTime="2026-12-12">12 December 2026</time>
      </span>
    </span>
  );
}

export default function EventRibbon() {
  const [isPaused, setIsPaused] = useState(false);

  return (
    <aside
      aria-label="Upcoming investment event"
      className={styles.ribbon}
      data-paused={isPaused}
    >
      <p className="sr-only">
        Upcoming Event: Dholera Investment event, 12 December 2026.
        Join Dholera&apos;s biggest investment meetup in Gurgaon.
      </p>
      <div className={styles.inner}>
        <div className={styles.viewport} aria-hidden="true">
          <div className={styles.track}>
            <Announcement />
            <Announcement />
          </div>
        </div>
        <button
          type="button"
          className={styles.pause}
          onClick={() => setIsPaused((paused) => !paused)}
          aria-label={isPaused ? "Play event announcement" : "Pause event announcement"}
        >
          {isPaused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <RegisterLink />
      </div>
    </aside>
  );
}
