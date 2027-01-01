"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { CARD_COLUMNS, CLUB_REWARDS, CUTOUTS, type Wall } from "@/data/vitrina-vertical";
import type { GoogleWidget } from "@/components/tv-showcase/useGoogleWidget";
import { SHORT_REVIEWS, type ScreenReview } from "@/data/vitrina-reviews";
import type { ScenePhoto, ScenePiece, ScenePrice, VerticalTvSlide } from "@/lib/vitrina-vertical";
import s from "./vertical.module.css";

type Role = "prev" | "current" | "next";
type Of<K extends VerticalTvSlide["kind"]> = Extract<VerticalTvSlide, { kind: K }>;

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
const vars = (v: Record<string, string | number>) => v as CSSProperties;
const scene = (name: string) => `/vitrina/scene/${name}.webp`;
const wallVars = (w: Wall) => vars({ "--light": w.light, "--shade": w.shade, "--niche": w.niche });

/** Font size that keeps a name on one line beside the QR. */
function nameSize(name: string): number {
  return name.length > 20 ? 62 : name.length > 16 ? 74 : name.length > 14 ? 88 : name.length > 12 ? 100 : 118;
}

function Qr({ src }: { src: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI
  return src ? <img src={src} alt="" className={s.qr} /> : null;
}

function Scan({ qr, children }: { qr: string | null; children: ReactNode }) {
  return <div className={s.scan}><Qr src={qr} />{children}</div>;
}

function Medal({ corner }: { corner?: boolean }) {
  return (
    <div className={cx(s.medal, corner && s.medalCorner)}>
      <Image src={scene("logo-peonies")} alt="Maky the Diva Flowers" width={560} height={560} loading="eager" />
    </div>
  );
}

function Petals({ count, seed }: { count: number; seed: number }) {
  return Array.from({ length: count }, (_, j) => {
    const i = j + seed * 3;
    return (
      <div
        key={j}
        className={s.petal}
        aria-hidden="true"
        style={vars({
          left: `${(i * 197 + 60) % 1040}px`,
          scale: 0.6 + ((i * 37) % 10) / 12,
          "--drift": `${(i % 2 ? 1 : -1) * (80 + ((i * 43) % 160))}px`,
          animationDuration: `${8 + ((i * 31) % 6)}s`,
          animationDelay: `${-((i * 2.7) % 9)}s`,
        })}
      />
    );
  });
}

function Photo({ photo, sizes, className, style }: { photo: ScenePhoto; sizes: string; className?: string; style?: CSSProperties }) {
  return (
    <Image src={photo.src} alt="" width={photo.width} height={photo.height} sizes={sizes} loading="eager" className={className} style={style} />
  );
}

/** As long as the slide's fade in the stylesheet. */
const FADE_MS = 1200;

/** Plays only while its slide is on screen or fading out: a hidden video slows the one that shows. */
function LoopingFilm({ name, role }: { name: string; role: Role }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (role === "current") {
      v.currentTime = 0;
      v.play()?.catch(() => {});
      return;
    }
    const id = setTimeout(() => v.pause(), FADE_MS);
    return () => clearTimeout(id);
  }, [name, role]);
  return <video ref={ref} src={`/vitrina/film/${name}-30.mp4`} muted playsInline loop preload="auto" className={s.cover} />;
}

/** Wall, arched niche and marble counter with a piece on it. A photo without a cutout fills the niche instead. */
function Niche({ piece, film = null, role = "current" }: { piece: ScenePiece; film?: string | null; role?: Role }) {
  if (film) {
    return (
      <>
        {/* No grain, leaves or petals here: blending them on every frame makes the video stutter. */}
        <div className={cx(s.wall, s.wallPlain)} />
        <div className={s.arch}><div className={s.archInner}><LoopingFilm name={film} role={role} /></div></div>
        <div className={s.counterTop} />
      </>
    );
  }
  return (
    <>
      <div className={s.wall} />
      <div className={s.arch}>
        <div className={s.archInner}>{!piece.photo.cut && <Photo photo={piece.photo} sizes="872px" className={cx(s.cover, s.zoom)} />}</div>
      </div>
      <div className={s.leaves} />
      <div className={s.counterTop} />
      {piece.photo.cut && <><div className={s.contact} /><Photo photo={piece.photo} sizes="1010px" className={s.piece} /></>}
    </>
  );
}

/** Wall with a tall arched window and the counter below it. */
function Window({ top, film = false, children }: { top: number; film?: boolean; children: ReactNode }) {
  return (
    <>
      <div className={cx(s.wall, film && s.wallPlain)} />
      <div className={cx(s.arch, s.archTall)}><div className={s.archInner}>{children}</div></div>
      {!film && <div className={s.leaves} style={{ opacity: 0.45 }} />}
      <div className={s.counterTop} style={{ top }} />
    </>
  );
}

function From({ price }: { price: ScenePrice }) {
  return <>{price.from && <small>From</small>}{price.text}</>;
}

function Hero({ slide, role }: { slide: Of<"hero">; role: Role }) {
  const { piece } = slide;
  return (
    <>
      <Niche piece={piece} film={slide.film} role={role} />
      <Medal />
      {!slide.film && <Petals count={6} seed={piece.name.en.length} />}
      <div className={s.counter}>
        <div className={s.split}>
          <div className={s.rise}>
            <div className={s.pill}>{slide.label}</div>
            <h2 className={s.title} style={{ whiteSpace: "nowrap", fontSize: nameSize(piece.name.en) }}>{piece.name.en}</h2>
            <p className={s.es}>{piece.name.es}</p>
            <p className={s.price} style={piece.price.from ? undefined : { fontSize: 64 }}><From price={piece.price} /></p>
          </div>
          <Scan qr={slide.qr}>Order<br /><i>Pide aquí</i></Scan>
        </div>
      </div>
    </>
  );
}

const BAYS = [{ top: 404, board: 1000 }, { top: 1126, board: 1712 }];

function Shelf({ slide }: { slide: Of<"shelf"> }) {
  return (
    <>
      <div className={s.wall} />
      {!slide.sympathy && <div className={s.leaves} style={{ opacity: 0.5 }} />}
      <div className={s.shelfHead}>
        <div><h2 className={s.title}>{slide.title.en}</h2><p className={s.es}>{slide.title.es}</p></div>
        <Qr src={slide.qr} />
      </div>
      {BAYS.map(({ top, board }) => <div key={top} className={s.bay} style={{ top, height: board - top }} />)}
      {BAYS.map(({ board }) => <div key={board} className={s.slab} style={{ top: board }} />)}
      {slide.pieces.map((p, i) => (
        <div key={p.id} className={s.onShelf} style={vars({ "--i": i, left: i % 2 ? 556 : 54, top: BAYS[i >> 1].board + 6 - 560 })}>
          <Photo photo={p.photo} sizes="470px" />
        </div>
      ))}
      {slide.pieces.map((p, i) => (
        <div key={p.id} className={s.tag} style={vars({ "--i": i + 2, left: i % 2 ? 576 : 74, top: BAYS[i >> 1].board + 26 })}>
          <b style={{ fontSize: p.name.en.length > 22 ? 32 : p.name.en.length > 18 ? 36 : 42 }}>{p.name.en}</b>
          {p.price.from && <small>From</small>}<span>{p.price.text}</span>
        </div>
      ))}
    </>
  );
}

function Film({ slide, role, onEnd }: { slide: Of<"film">; role: Role; onEnd: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const playing = role === "current";
  useEffect(() => {
    const v = ref.current;
    if (!v || !playing) return;
    v.currentTime = 0;
    v.play()?.catch(() => {});
  }, [playing]);
  const { film } = slide;
  return (
    <>
      <div className={s.head}><h2 className={s.title}>{film.title.en}</h2><p className={s.es}>{film.title.es}</p></div>
      <div className={s.phone}>
        <div className={s.phoneScreen}>
          <video
            ref={ref}
            src={`/vitrina/film/${film.file}.mp4`}
            muted
            playsInline
            preload="auto"
            onEnded={playing ? onEnd : undefined}
            onError={playing ? onEnd : undefined}
          />
        </div>
      </div>
      <div className={s.foot}>
        <Qr src={slide.qr} />
        <div><b>{film.cta.en}</b><p className={s.es}>{film.cta.es}{slide.price && `. ${slide.price}`}</p></div>
      </div>
    </>
  );
}

function Club({ slide }: { slide: Of<"club"> }) {
  const reward = new Map(CLUB_REWARDS.map((r) => [r.stamps, r.percent]));
  const best = Math.max(...CLUB_REWARDS.map((r) => r.percent));
  return (
    <>
      <Petals count={7} seed={2} />
      <div className={s.clubHead}>
        <h2 className={s.title} style={{ fontSize: 168 }}>Earn up to {best}% off</h2>
        <p className={s.es} style={{ marginTop: 12, fontSize: 54 }}>Gana hasta {best}% de descuento</p>
      </div>
      <div className={s.card}>
        <div className={s.cardInner}>
          <p style={{ font: "500 60px/1.05 var(--serif)" }}>Every purchase earns a stamp</p>
          <p className={s.es} style={{ fontSize: 40, color: "var(--soft)" }}>Cada compra suma un sello</p>
          <div className={s.rewards}>
            {CLUB_REWARDS.map((r) => <div key={r.stamps}>{r.percent}% off<span>at {r.stamps} stamps</span></div>)}
          </div>
          <div className={s.stamps}>
            {Array.from({ length: 10 }, (_, i) => {
              const percent = reward.get(i + 1);
              return (
                <div key={i} style={vars({ "--i": i })}>
                  {i + 1}
                  <div className={cx(s.stamp, percent !== undefined && s.stampReward)}>
                    {percent !== undefined
                      ? <>{percent}%<small>off</small></>
                      : <Image src={scene("petal")} alt="" width={120} height={140} loading="eager" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className={s.counter} style={{ top: 1350, padding: "52px 64px" }}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", gap: 52 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI */}
          {slide.qr && <img src={slide.qr} alt="" className={s.qr} style={{ width: 440, height: 440 }} />}
          <div className={s.rise}>
            <h2 className={s.title} style={{ fontSize: 92, color: "#8d1f45" }}>Scan and join free</h2>
            <p className={s.es} style={{ fontSize: 46 }}>¡Escanea y únete gratis!</p>
            <p style={{ marginTop: 22, fontSize: 34 }}>Each friend who joins earns you 2 more stamps. No app needed.</p>
          </div>
        </div>
      </div>
    </>
  );
}

function Valentine({ slide }: { slide: Of<"valentine"> }) {
  const { piece, countdown } = slide;
  return (
    <>
      <Petals count={12} seed={4} />
      <div style={{ left: 64, top: 56, width: 760 }}>
        <p style={{ font: "500 66px/1.05 var(--serif)" }}>Valentine’s Day is</p>
        <p className={cx(s.title, s.foilText)} style={{ fontSize: countdown.en.includes(" ") ? 210 : 170, lineHeight: 1.05, whiteSpace: "nowrap" }}>{countdown.en}</p>
        <p className={s.es}>{countdown.es}</p>
      </div>
      <Medal corner />
      <div className={s.counterTop} />
      <div className={s.contact} />
      <Photo photo={piece.photo} sizes="1010px" className={s.piece} style={{ maxHeight: 900, bottom: 500 }} />
      <div className={s.counter} style={{ color: "#1a1816" }}>
        <div className={s.split}>
          <div className={s.rise}>
            <h2 className={s.title} style={{ fontSize: 104 }}>Reserve yours today</h2>
            <p className={s.es} style={{ fontSize: 44, color: "var(--soft)" }}>Reserva el tuyo hoy, aquí mismo</p>
            <p style={{ marginTop: 24, font: "500 50px/1.2 var(--serif)" }}>{piece.name.en} <span style={{ color: "#b8345e" }}>{piece.price.text}</span></p>
          </div>
          <Scan qr={slide.qr}>Order<br /><i>Pide aquí</i></Scan>
        </div>
      </div>
    </>
  );
}

const BALLOONS = [
  { id: "rouge", light: "#e87a9c", dark: "#a82853", left: 40, top: 60, width: 230 },
  { id: "gold", light: "#f3d58a", dark: "#b98a2e", left: 810, top: 40, width: 250 },
  { id: "blush", light: "#f7c9d4", dark: "#d17c93", left: 660, top: 210, width: 190 },
  { id: "lilac", light: "#c3a6d8", dark: "#6d4a8a", left: 230, top: 210, width: 180 },
];

function Balloons() {
  return BALLOONS.map(({ id, light, dark, left, top, width }, i) => (
    <svg key={id} className={s.balloon} viewBox="0 0 200 620" aria-hidden="true" style={{ left, top, width, animationDelay: `${-i * 1.3}s` }}>
      <defs>
        <radialGradient id={`balloon-${id}`} cx=".36" cy=".28" r=".8">
          <stop offset="0" stopColor="#fff" /><stop offset=".16" stopColor={light} /><stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <path d="M100 252C96 340 112 420 98 620" fill="none" stroke="#fff9" strokeWidth="2.5" />
      <path d="M100 8C160 8 190 56 190 108C190 172 138 226 104 240L112 256H88L96 240C62 226 10 172 10 108C10 56 40 8 100 8Z" fill={`url(#balloon-${id})`} />
      <ellipse cx="62" cy="70" rx="13" ry="28" fill="#fff" opacity=".55" transform="rotate(28 62 70)" />
    </svg>
  ));
}

const [teddySrc, teddyWidth, teddyHeight] = CUTOUTS["/products/baby-blue-teddy.jpg"];
const TEDDY: ScenePhoto = { src: teddySrc, width: teddyWidth, height: teddyHeight, cut: true };

function Extras({ slide }: { slide: Of<"extras"> }) {
  return (
    <>
      <div className={s.wall} />
      <div className={s.leaves} />
      <Balloons />
      <div className={s.counterTop} style={{ top: 1130 }} />
      <div className={s.contact} style={{ top: 1150 }} />
      <Photo photo={TEDDY} sizes="720px" className={s.piece} style={{ maxHeight: 850, bottom: 738 }} />
      <div className={s.counter} style={{ top: 1222, paddingTop: 36 }}>
        <h2 className={s.title} style={{ fontSize: 100 }}>Add a little extra</h2>
        <p className={s.es} style={{ marginTop: 4 }}>Agrégale un detalle a tu ramo</p>
        <div className={s.extras}>
          {slide.rows.map((r) => <div key={r.name.en}><span>{r.name.en}<i>{r.name.es}</i></span><b>{r.price}</b></div>)}
        </div>
      </div>
    </>
  );
}

function Cards({ slide }: { slide: Of<"cards"> }) {
  return (
    <>
      {CARD_COLUMNS.map((files, i) => (
        <div key={i} className={s.column} style={vars({ left: 56 + i * 334, "--from": i % 2 ? "-560px" : "0px", "--to": i % 2 ? "0px" : "-560px" })}>
          {files.map((f) => <div key={f}><Image src={`/vitrina/cards/${f}`} alt="" width={330} height={715} loading="eager" className={s.cover} /></div>)}
        </div>
      ))}
      <div className={s.columnFade} />
      <div className={s.head}><h2 className={s.title}>A card for every occasion</h2><p className={s.es}>Una tarjeta para cada ocasión</p></div>
      <div className={s.foot}>
        <Qr src={slide.qr} />
        <div><b>Your words, photos and music</b><p className={s.es}>Tus palabras, tus fotos y tu música{slide.price && `. ${slide.price}`}</p></div>
      </div>
    </>
  );
}

const FRAMES = [
  { file: "event-quince", width: 1080, height: 1447, box: { left: 64, top: 70, width: 640, height: 880 } },
  { file: "event-wedding", width: 700, height: 938, box: { left: 560, top: 430, width: 456, height: 620 } },
  { file: "event-table", width: 700, height: 933, box: { left: 130, top: 830, width: 400, height: 510 } },
];

function Events({ slide }: { slide: Of<"events"> }) {
  return (
    <>
      <div className={s.wall} />
      <div className={s.leaves} />
      {FRAMES.map(({ file, width, height, box }, i) => (
        <div key={file} className={s.frame} style={vars({ "--i": i * 1.4, ...box })}>
          <div><Image src={scene(file)} alt="" width={width} height={height} sizes={`${box.width}px`} loading="eager" className={cx(s.cover, s.zoom)} /></div>
        </div>
      ))}
      <h2 className={s.title} style={{ left: 64, right: 64, bottom: 330, fontSize: 116 }}>Weddings, quinces and events</h2>
      <div className={s.foot}>
        <Qr src={slide.qr} />
        <div><b>Tell Maky your date</b><p className={s.es}>Bodas, quinceañeras y eventos. Cuéntale tu fecha</p></div>
      </div>
    </>
  );
}

function Stars() {
  return <span className={s.stars} role="img" aria-label="5 out of 5 stars">★★★★★</span>;
}

function ReviewCard({ review, big, i }: { review: ScreenReview; big?: boolean; i: number }) {
  return (
    <figure className={cx(s.review, s.rise, big && s.reviewBig)} style={vars({ "--i": i })}>
      <Stars />
      <blockquote>{review.text}</blockquote>
      <figcaption>{review.author}<span>Google review</span></figcaption>
    </figure>
  );
}

/** The newest short reviews from the live widget, then those kept in the code. */
function shortReview(widget: GoogleWidget | null, position: number): ScreenReview {
  const recent = widget?.recent ?? [];
  const authors = new Set(recent.map((r) => r.author));
  const all = [...recent, ...SHORT_REVIEWS.filter((r) => !authors.has(r.author))];
  return all[position % all.length];
}

function Reviews({ slide, widget }: { slide: Of<"reviews">; widget: GoogleWidget | null }) {
  return (
    <>
      <Petals count={6} seed={slide.position + 5} />
      <div className={s.reviewHead}>
        <p className={s.score}>{widget?.rating ?? slide.rating}</p>
        <div>
          <Stars />
          <p style={{ font: "500 56px/1.1 var(--serif)" }}>{widget?.total ?? slide.total} reviews on Google</p>
          <p className={s.es} style={{ fontSize: 42 }}>Lo que dicen nuestros clientes</p>
        </div>
      </div>
      <div className={s.reviews}>
        <ReviewCard review={slide.long} big i={0} />
        <ReviewCard review={shortReview(widget, slide.position)} i={3} />
      </div>
      <div className={s.foot}>
        <Qr src={slide.qr} />
        <div><b>Tell us how we did</b><p className={s.es}>Déjanos tu reseña en Google</p></div>
      </div>
    </>
  );
}

function Maky({ slide, widget }: { slide: Of<"maky">; widget: GoogleWidget | null }) {
  return (
    <>
      <Window top={1300}><Image src={scene("maky")} alt="" width={1000} height={1333} loading="eager" className={cx(s.cover, s.zoom)} /></Window>
      <div className={s.counter}>
        <div className={s.split}>
          <div className={s.rise}>
            <h2 className={s.title} style={{ fontSize: 112 }}>Made by hand, by Maky</h2>
            <p className={s.es}>Hecho a mano en Albertson desde 2014</p>
            <p style={{ marginTop: 26, fontSize: 40 }}><b style={{ color: "#b8345e", font: "500 58px var(--serif)" }}>{widget?.rating ?? slide.rating}</b> on Google, {widget?.total ?? slide.reviews} reviews</p>
          </div>
          <Scan qr={slide.qr}>Our story</Scan>
        </div>
      </div>
    </>
  );
}

function Subscriptions({ slide }: { slide: Of<"subscriptions"> }) {
  return (
    <>
      <Window top={1190}><Image src={scene("subscription")} alt="" width={816} height={768} loading="eager" className={cx(s.cover, s.zoom)} /></Window>
      <div className={s.counter} style={{ top: 1282 }}>
        <div className={s.split}>
          <div className={s.rise}>
            <h2 className={s.title} style={{ fontSize: 104 }}>Fresh flowers, on repeat</h2>
            <p className={s.es} style={{ fontSize: 42 }}>Flores frescas cada semana o cada dos</p>
            <div style={{ display: "flex", gap: 46, marginTop: 26 }}>
              {slide.plans.map((p) => (
                <div key={p.name} style={{ fontSize: 34, color: "var(--soft)" }}>
                  {p.name}<div style={{ color: "#b8345e", font: "500 74px/1 var(--serif)" }}>{p.price}</div>
                </div>
              ))}
            </div>
            <p style={{ marginTop: 20, fontSize: 32 }}>Per delivery. Cancel anytime.</p>
          </div>
          <Scan qr={slide.qr}>Subscribe<br /><i>Suscríbete</i></Scan>
        </div>
      </div>
    </>
  );
}

function Delivery({ slide, role }: { slide: Of<"delivery">; role: Role }) {
  return (
    <>
      <Window top={1190} film><LoopingFilm name="studio" role={role} /></Window>
      <div className={s.counter} style={{ top: 1282 }}>
        <div className={s.split}>
          <div className={s.rise}>
            <h2 className={s.title} style={{ fontSize: 98 }}>Order by {slide.cutoff.replace(" ", "\u00a0")}. Delivered today.</h2>
            <p className={s.es} style={{ marginTop: 16, fontSize: 42 }}>Pide antes de las {slide.cutoff} y llega hoy a Nassau y Queens</p>
            <p className={s.price} style={{ fontSize: 72 }}>{slide.phone}</p>
          </div>
          <Scan qr={slide.qr}>Shop<br /><i>Compra aquí</i></Scan>
        </div>
      </div>
    </>
  );
}

function Sympathy({ slide }: { slide: Of<"sympathy"> }) {
  return (
    <>
      <Niche piece={slide.piece} />
      <Medal />
      <div className={s.counter}>
        <div className={s.split}>
          <div className={s.rise}>
            <h2 className={s.title} style={{ fontSize: 112 }}>With sympathy</h2>
            <p className={s.es}>Con nuestro más sentido pésame</p>
            <p style={{ marginTop: 26, fontSize: 37 }}>We coordinate with the funeral home and set everything up for you.</p>
            <p className={s.es} style={{ fontSize: 36 }}>Coordinamos todo con la funeraria por ti.</p>
          </div>
          <Scan qr={slide.qr}>{slide.phone}</Scan>
        </div>
      </div>
    </>
  );
}

type ViewProps = { slide: VerticalTvSlide; role: Role; widget: GoogleWidget | null; onFilmEnd: () => void };

function Body({ slide, role, widget, onFilmEnd }: ViewProps) {
  switch (slide.kind) {
    case "hero": return <Hero slide={slide} role={role} />;
    case "shelf": return <Shelf slide={slide} />;
    case "film": return <Film slide={slide} role={role} onEnd={onFilmEnd} />;
    case "club": return <Club slide={slide} />;
    case "valentine": return <Valentine slide={slide} />;
    case "extras": return <Extras slide={slide} />;
    case "cards": return <Cards slide={slide} />;
    case "events": return <Events slide={slide} />;
    case "maky": return <Maky slide={slide} widget={widget} />;
    case "reviews": return <Reviews slide={slide} widget={widget} />;
    case "subscriptions": return <Subscriptions slide={slide} />;
    case "delivery": return <Delivery slide={slide} role={role} />;
    case "sympathy": return <Sympathy slide={slide} />;
  }
}

function backgroundOf(slide: VerticalTvSlide): string | null {
  switch (slide.kind) {
    case "film": return slide.film.background;
    case "club":
    case "reviews": return "blush";
    case "valentine":
    case "cards": return "satin";
    default: return null;
  }
}

function isOnDark(slide: VerticalTvSlide): boolean {
  if (slide.kind === "film") return slide.film.onDark;
  return slide.kind === "shelf" || slide.kind === "valentine" || slide.kind === "cards" || slide.kind === "events";
}

export function VerticalSlideView({ slide, role, widget, onFilmEnd }: ViewProps) {
  const background = backgroundOf(slide);
  return (
    <section
      data-testid="vertical-slide"
      data-kind={slide.kind}
      data-role={role}
      aria-hidden={role !== "current"}
      className={cx(s.slide, role === "current" && s.current, role !== "next" && s.run, isOnDark(slide) && s.onDark)}
      style={{ ...("wall" in slide ? wallVars(slide.wall) : {}), ...(background ? { backgroundImage: `url(${scene(background)})` } : {}) }}
    >
      <Body slide={slide} role={role} widget={widget} onFilmEnd={onFilmEnd} />
    </section>
  );
}
