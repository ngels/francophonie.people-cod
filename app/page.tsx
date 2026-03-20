"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const carouselImages = ["/1.jpg", "/2.jpg", "/3.jpg", "/4.jpg", "/5.jpg"];
const visitorSessionStorageKey = "visitor-session-id";
const visitorTrackingStorageKey = "visitor-tracking-status";
const visitorIdStorageKey = "visitor-id";
const visitorNameStorageKey = "visitor-random-name";

const visitorNameAdjectives = [
  "brave",
  "swift",
  "vivid",
  "bright",
  "steady",
  "curious",
  "kind",
  "bold",
];

const visitorNameNouns = [
  "lion",
  "river",
  "horizon",
  "forest",
  "falcon",
  "star",
  "voyager",
  "ember",
];

type VisitorIdentity = {
  visitorId: string;
  randomName: string;
};

type NavigatorWithDeviceMemory = Navigator & {
  deviceMemory?: number;
};

function buildSessionId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `session-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildVisitorId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `visitor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildRandomName() {
  const adjective =
    visitorNameAdjectives[Math.floor(Math.random() * visitorNameAdjectives.length)];
  const noun = visitorNameNouns[Math.floor(Math.random() * visitorNameNouns.length)];
  const suffix = Math.floor(1000 + Math.random() * 9000);

  return `${adjective}-${noun}-${suffix}`;
}

function getCookieValue(key: string) {
  const encodedPrefix = `${encodeURIComponent(key)}=`;
  const cookieParts = document.cookie.split(";");

  for (const cookiePart of cookieParts) {
    const normalizedCookiePart = cookiePart.trim();

    if (normalizedCookiePart.startsWith(encodedPrefix)) {
      return decodeURIComponent(normalizedCookiePart.slice(encodedPrefix.length));
    }
  }

  return null;
}

function setCookieValue(key: string, value: string) {
  document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; path=/; max-age=${60 * 60 * 24 * 365}`;
}

function getOrCreateVisitorIdentity(): VisitorIdentity {
  const fallbackIdentity = {
    visitorId: buildVisitorId(),
    randomName: buildRandomName(),
  };

  try {
    const localVisitorId = window.localStorage.getItem(visitorIdStorageKey);
    const localRandomName = window.localStorage.getItem(visitorNameStorageKey);
    const cookieVisitorId = getCookieValue(visitorIdStorageKey);
    const cookieRandomName = getCookieValue(visitorNameStorageKey);

    const visitorId = localVisitorId || cookieVisitorId || fallbackIdentity.visitorId;
    const randomName =
      localRandomName || cookieRandomName || fallbackIdentity.randomName;

    window.localStorage.setItem(visitorIdStorageKey, visitorId);
    window.localStorage.setItem(visitorNameStorageKey, randomName);
    setCookieValue(visitorIdStorageKey, visitorId);
    setCookieValue(visitorNameStorageKey, randomName);

    return {
      visitorId,
      randomName,
    };
  } catch {
    return fallbackIdentity;
  }
}

function getSessionId() {
  try {
    const existingSessionId = window.sessionStorage.getItem(visitorSessionStorageKey);

    if (existingSessionId) {
      return existingSessionId;
    }

    const newSessionId = buildSessionId();
    window.sessionStorage.setItem(visitorSessionStorageKey, newSessionId);

    return newSessionId;
  } catch {
    return buildSessionId();
  }
}

function getTrackingStatus() {
  try {
    return window.sessionStorage.getItem(visitorTrackingStorageKey);
  } catch {
    return null;
  }
}

function setTrackingStatus(status: "pending" | "sent") {
  try {
    window.sessionStorage.setItem(visitorTrackingStorageKey, status);
  } catch {
    // Ignore write errors for restricted session storage environments.
  }
}

function clearTrackingStatus() {
  try {
    window.sessionStorage.removeItem(visitorTrackingStorageKey);
  } catch {
    // Ignore remove errors for restricted session storage environments.
  }
}

export default function Home() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [visitorCount, setVisitorCount] = useState(469);

  useEffect(() => {
    const carouselTimer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % carouselImages.length);
    }, 4500);

    return () => window.clearInterval(carouselTimer);
  }, []);

  useEffect(() => {
    const countTimer = window.setInterval(() => {
      setVisitorCount((current) => current + 1);
    }, 8000);

    return () => window.clearInterval(countTimer);
  }, []);

  useEffect(() => {
    const trackingStatus = getTrackingStatus();

    if (trackingStatus === "pending" || trackingStatus === "sent") {
      return;
    }

    setTrackingStatus("pending");

    const visitorIdentity = getOrCreateVisitorIdentity();

    const payload = {
      visitorId: visitorIdentity.visitorId,
      randomName: visitorIdentity.randomName,
      sessionId: getSessionId(),
      path: window.location.pathname,
      href: window.location.href,
      referrer: document.referrer || null,
      browserLanguage: navigator.language || null,
      languages: navigator.languages || [],
      platform: navigator.platform || null,
      userAgent: navigator.userAgent,
      deviceMemory: (navigator as NavigatorWithDeviceMemory).deviceMemory ?? null,
      hardwareConcurrency: navigator.hardwareConcurrency || null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      screen: {
        width: window.screen.width,
        height: window.screen.height,
      },
    };

    const trackingRequest = new AbortController();

    fetch("/api/visitor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: trackingRequest.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to store visitor metadata.");
        }

        setTrackingStatus("sent");
      })
      .catch(() => {
        clearTrackingStatus();
      });

    return () => {
      trackingRequest.abort();
    };
  }, []);

  const showPreviousSlide = () => {
    setActiveIndex((current) =>
      current === 0 ? carouselImages.length - 1 : current - 1,
    );
  };

  const showNextSlide = () => {
    setActiveIndex((current) => (current + 1) % carouselImages.length);
  };

  const markPdfDownload = () => {
    const visitorIdentity = getOrCreateVisitorIdentity();

    void fetch("/api/visitor", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        visitorId: visitorIdentity.visitorId,
        randomName: visitorIdentity.randomName,
        pdf: 1,
      }),
      keepalive: true,
    }).catch(() => {
      // Ignore client-side tracking errors.
    });
  };

  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <header className="mb-8">
        <Image
          src="/amb_vers.png"
          alt="People of COD logo"
          width={140}
          height={56}
          priority
        />
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center gap-7">
        <section className="w-full rounded-3xl border border-black/10 bg-[var(--surface)] p-3 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.4)] sm:p-5">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-black/5">
            <Image
              src={carouselImages[activeIndex]}
              alt={`Carousel image ${activeIndex + 1}`}
              fill
              className="object-cover object-[50%_28%]"
              priority
            />

            <button
              type="button"
              onClick={showPreviousSlide}
              aria-label="Show previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-2 text-lg text-white transition hover:bg-black"
            >
              ←
            </button>
            <button
              type="button"
              onClick={showNextSlide}
              aria-label="Show next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-2 text-lg text-white transition hover:bg-black"
            >
              →
            </button>
          </div>

          <div className="mt-4 flex justify-center gap-2">
            {carouselImages.map((imagePath, index) => {
              const isActive = index === activeIndex;

              return (
                <button
                  key={imagePath}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Go to image ${index + 1}`}
                  className={`h-2.5 rounded-full transition ${
                    isActive ? "w-7 bg-[var(--accent)]" : "w-2.5 bg-black/25"
                  }`}
                />
              );
            })}
          </div>
        </section>

        <div className="text-center">
          <p className="text-sm uppercase tracking-[0.24em] text-black/50">Visitors</p>
          <p className="mt-2 text-4xl font-semibold text-[var(--accent-strong)] sm:text-5xl">
            {visitorCount.toLocaleString()} visitors
          </p>
        </div>

        <div className="pb-8">
          <a
            href="/peopleOfCOD.pdf"
            download
            onClick={markPdfDownload}
            className="inline-flex items-center justify-center rounded-full bg-yellow-400 px-7 py-3 text-base font-semibold text-black transition hover:bg-yellow-500"
          >
            Telecharger la version pdf
          </a>
        </div>
      </main>
    </div>
  );
}
