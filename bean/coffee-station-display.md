---
layout: page
title: "A $25 e-ink display that shows your grind setting"
breadcrumb: "Coffee station display"
parent: "Bean"
parent_url: /bean
image: "/bean/guides/coffee-station-display.jpg"
description: "Build a small e-ink display for your coffee station that shows the bag you have open and the grind, dose, yield and ratio you dialed in for it. One ready-made board, no soldering, and settings you can share."
app_id: 6821039584
robots: "noindex"
---

<style>
  #content h2 { margin-top: 2rem; }
  #content figure.shot { margin: 1.25rem 0; max-width: 520px; }
  #content figure.shot img { display: block; width: 100%; height: auto; border-radius: 14px; border: 1px solid rgba(0,0,0,.1); }
  #content figure.shot.narrow { max-width: 340px; }
  #content figure.shot figcaption { font-size: .9rem; opacity: .7; margin-top: .4rem; }
  #content p.small-print { font-size: .9rem; opacity: .75; }
</style>

You dialed in a bag last week. This morning you are standing at the
grinder trying to remember whether it was 14 or 15. The number is in
your phone, and your phone is in another room.

I tried reusable labels on the bags first. They got messy, and they
were annoying to keep up to date.

This is a small screen that sits next to the grinder and shows it: the
bag you have open, and the grind setting, dose, yield and ratio from
the last cup you logged. It is one ready-made board in a case. There is
nothing to solder and nothing to wire.

<figure class="shot">
  <img src="/bean/guides/coffee-station-display.jpg" alt="A small white e-ink display showing Monarch by Onyx: grind 15, dose 19.5 grams, yield 30 grams, ratio 1 to 1.5, with a portafilter icon for espresso.">
  <figcaption>A mockup of the screen on the board's product photo.</figcaption>
</figure>

## What you need

- **The board.** A [Waveshare ESP32-S3 1.54" e-Paper board](https://link.amazon/B0jdEHUei)
  (affiliate link), about $25. It is a 1.54 inch black-and-white e-ink screen with Wi-Fi,
  in a white case, powered over USB-C.
- **A USB-C cable and a USB power supply.** Any phone charger works. The
  display stays plugged in.
- **[Bean](/bean)**, our free coffee journal, with at least one cup
  logged. That is where the numbers come from.
- **A computer** to load the software onto the board, once.

## Why e-ink

An e-ink screen looks like printed paper. It does not glow, so it does
not look like a gadget on the counter, and you can read it in a bright
kitchen. It only uses power when the picture changes. Your grind
setting changes a few times a week, so the screen sits still nearly
all the time.

## How it works

Bean already keeps the bags you have open under Now brewing, each with
the recipe from your last cup. The display shows the same thing as the
Now brewing widget on your iPhone.

The display cannot sign in to your account, so Bean gives it a private
link instead. The link shows your open bags and their recipes and
nothing else. The display checks it once a minute and redraws only when
something has changed. If the link ever gets out, make a new one in the
app and the old one stops working.

## Set it up

1. **Install ESPHome.** It is the free tool that builds the software
   for the board. On a computer with Python: `pip install esphome`.
2. **Download the display's files** from
   [github.com/gxlabs/bean-display](https://github.com/gxlabs/bean-display).
3. **Plug the board into your computer** and run
   `esphome run bean-display.yaml` in that folder. The first build takes
   a few minutes.
4. **Put it on your Wi-Fi.** The board starts a hotspot called "Bean
   display". Join it from your phone and pick your home network.
5. **Make your link.** In Bean, open Settings, then Coffee station
   display, and tap Create link, then Copy link.
6. **Give the link to the display.** Open
   [http://bean-display.local](http://bean-display.local) in a browser
   on the same Wi-Fi and paste the link into "Display link".

A few seconds later the screen shows your bag. Move the board to a USB
charger by the grinder and you are done.

## Using it

Log a cup in Bean as usual. Within a minute the display shows the new
numbers. If you have more than one bag open, press the button on the
side to turn to the next one. When you mark a bag as used up, it leaves
the screen.

<figure class="shot narrow">
  <img src="/bean/guides/coffee-station-display-front.jpg" loading="lazy" alt="The display from the front: the bean and roaster at the top, then grind, dose, yield and ratio in a two by two grid.">
  <figcaption>Bean and roaster on top, then the four numbers you set before a shot.</figcaption>
</figure>

For pour-over, the display shows the water you poured in place of the
yield, and the picture in the corner changes to your brewer.

## Settings you can share

A label only helps the person standing at the grinder. Because the
numbers live in Bean, they are useful to other people too:

- **Start from someone else's settings.** Each bean's page lists where
  people set their grinders for it, with your own grinder first. A new
  bag does not have to start from a guess.
- **Brew with these settings.** On anyone's cup, one tap starts a cup
  of your own from their dose and yield, on your gear. If they use the
  same grinder as you, their grind setting comes along too.
- **Send your recipe to a friend.** Share a cup as a link and they see
  your grinder, grind setting, dose and yield.

You choose who sees each cup: everyone, the people who follow you, or
only you. The display shows your own cups whatever you choose.

## Make it your own

The layout is one file, and the link returns plain JSON, so any screen
that can fetch a web page can show your recipe. The files include the
layout as a short Python script that draws the screen as a picture, so
you can try a new design without touching the board.

{% include app-cta.html app="bean" %}

<p class="small-print">The link to the board is an Amazon affiliate link. As an Amazon Associate, gxlabs earns from qualifying purchases, at no extra cost to you.</p>

