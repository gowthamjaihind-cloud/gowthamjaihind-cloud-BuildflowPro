import React from "react";
import { Composition } from "remotion";
import { Hero, Social } from "./Hero";
import { WalkEndCard } from "./film/Titles";
import { LAUNCH_FPS, LAUNCH_FRAMES, Launch } from "./film/Launch";
import { Kinetic, KineticVertical } from "./kinetic/Kinetic";
import { FPS as KINETIC_FPS, KINETIC_FRAMES } from "./kinetic/grid";
import { Pulse, PULSE_FPS, PULSE_FRAMES } from "./pulse/Pulse";
import { Problems, PROBLEMS_FPS, PROBLEMS_FRAMES } from "./problems/Problems";
import { Swell, SWELL_FPS, SWELL_FRAMES } from "./swell/Swell";

export const RemotionRoot: React.FC = () => (
  <>
    {/*
      The launch film. Its length is not written here: LAUNCH_FRAMES comes from
      the measured narration, so a script edit changes the composition's
      duration without anyone remembering to update a number.
    */}
    <Composition
      id="Launch"
      component={Launch}
      durationInFrames={LAUNCH_FRAMES}
      fps={LAUNCH_FPS}
      width={1920}
      height={1080}
    />

    {/*
      The end card on its own, full bleed, for the WALKTHROUGH to close on.

      The walkthrough is a screen recording assembled by ffmpeg, not a Remotion
      composition, so it cannot mount the component -- it can only composite a
      still. Rendering that still from the launch film would carry the launch
      film's letterbox: 56px of black top and bottom, which is a deliberate
      treatment there and simply wrong on a full-frame recording.

      So the card renders here instead, at the recording's own dimensions and
      without the bars, and `npm run endcard` writes the PNG the recorder
      composites. One design, two films.
    */}
    <Composition
      id="WalkEndCard"
      component={WalkEndCard}
      durationInFrames={70}
      fps={30}
      width={1920}
      height={1080}
    />

    {/*
      The kinetic cut: the landing-page hero. Its length is derived from
      kinetic/film.json rather than written here, so lengthening a scene there
      moves the composition with it -- the same reason LAUNCH_FRAMES is
      imported above rather than typed.

      Render at --concurrency=2. This composition mounts `Fonts`, and at higher
      concurrency the headless tabs race its delayRender past the 30s default.
      See the note in Kinetic.tsx.
    */}
    <Composition
      id="Kinetic"
      component={Kinetic}
      durationInFrames={KINETIC_FRAMES}
      fps={KINETIC_FPS}
      width={1920}
      height={1080}
    />
    {/* The same cut laid out for phones: Reels, Shorts, WhatsApp Status. */}
    <Composition
      id="KineticVertical"
      component={KineticVertical}
      durationInFrames={KINETIC_FRAMES}
      fps={KINETIC_FPS}
      width={1080}
      height={1920}
    />

    {/*
      Pulse: the fast cut. 40s at 120 BPM, every cut on a beat; the score is
      composed from the same pulse.json (films/pulse.mjs). Wide and tall.
    */}
    <Composition id="Pulse" component={Pulse} durationInFrames={PULSE_FRAMES} fps={PULSE_FPS} width={1920} height={1080} />
    <Composition id="PulseVertical" component={Pulse} durationInFrames={PULSE_FRAMES} fps={PULSE_FPS} width={1080} height={1920} />

    {/* The earlier silent cuts, kept: they are the captioned versions, which
        still suit a muted autoplay on a page where the launch film would not. */}
    <Composition
      id="Hero"
      component={Hero}
      durationInFrames={2500}
      fps={30}
      width={1920}
      height={1080}
    />
    {/* Vertical cutdown for WhatsApp status, Instagram and YouTube Shorts. */}
    <Composition
      id="Social"
      component={Social}
      durationInFrames={1050}
      fps={30}
      width={1080}
      height={1920}
    />
      {/*
      "Three problems": real site problems, answered by real use of the app on a
      phone (films/problems/record.mjs films it; films/problems.mjs scores it).
    */}
    <Composition id="Problems" component={Problems} durationInFrames={PROBLEMS_FRAMES} fps={PROBLEMS_FPS} width={1080} height={1920} />
      {/* "Swell": 13.5 s UI-animation spot in the minimal SaaS-demo style (films/swell.mjs scores it). */}
    <Composition id="Swell" component={Swell} durationInFrames={SWELL_FRAMES} fps={SWELL_FPS} width={1080} height={1920} />
  </>
);
