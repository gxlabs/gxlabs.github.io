---
layout: page
title: "Zoey Baby - Home Assistant"
breadcrumb: "Home Assistant"
parent: "Zoey Baby"
parent_url: /zoey-baby
description: "Connect Zoey Baby to Home Assistant to see smart sock vitals, log naps automatically and view a crib camera and room sensors."
app_id: 6786016688
---

<style>
  #content table { border-collapse: collapse; margin: 1rem 0; width: 100%; }
  #content table th, #content table td { border: 1px solid rgba(0,0,0,.12); padding: .5rem .75rem; text-align: left; vertical-align: top; }
  #content table th { background: rgba(23,151,99,.08); }
  #content h2 { margin-top: 2rem; }
  #content h3 { margin-top: 1.5rem; font-size: 1.15rem; }
</style>

Zoey Baby can read live sensor values out of your own Home Assistant
instance. A smart sock gives heart rate, oxygen and sleep state.
Readings show on the Home screen, and with sleep tracking on, naps
land on the timeline that nobody had to log. A crib camera, a room
thermometer and an in-crib sensor put a live view of the crib on Home
and on a Home Screen widget while your baby is in it.

Your phone talks to your Home Assistant directly. Nothing routes
through a gxlabs server. The credentials are kept on your devices and in
your own iCloud, where a partner you share with picks them up too.

## What you need

### 1. A Home Assistant instance

If you don't run one yet, start with the
[Home Assistant installation guide](https://www.home-assistant.io/installation/).
Zoey Baby needs no add-on and no custom component of its own, just an
instance you can sign in to.

### 2. Your devices, set up in Home Assistant

Zoey Baby reads entities, it doesn't talk to the devices. Getting your
sock, baby monitor or thermometer into Home Assistant is a Home
Assistant job: an official
[integration](https://www.home-assistant.io/integrations/), a community
integration, or an add-on, whichever one covers your hardware. Once the
device's entities report a value in Home Assistant, Zoey Baby can read
it.

The app lists `sensor.`, `binary_sensor.` and `camera.` entities.

### 3. A URL that works away from the house

On your home wifi a local address is fine, and the app will take one:
`http://homeassistant.local:8123` connects and reads sensors like any
other. It stops the moment you leave, because that address only
resolves on your own network, and the readings stop with it.

So if you want vitals and naps while you are out, which is most of the
point, give the app an address that reaches your instance from
anywhere. In practice that means an `https://` one:

* [Home Assistant Cloud](https://www.nabucasa.com/) hands you a
  `https://….ui.nabu.casa` address with nothing to configure.
* Or set up [remote access](https://www.home-assistant.io/docs/configuration/remote/)
  yourself, with your own domain and certificate.

Either one works at home too, so it goes in the app once and you can
forget about it.

### 4. A long-lived access token

In Home Assistant, open your user profile, go to the **Security** tab,
and create a long-lived access token at the bottom of the page. Copy it
while it's on screen, because Home Assistant won't show it again. The
[authentication docs](https://www.home-assistant.io/docs/authentication/)
walk through it, or go straight to
[your profile's Security tab](https://my.home-assistant.io/redirect/profile_security/).

The token is what the app authenticates with. Deleting it in Home
Assistant is how you revoke the app's access.

Zoey Baby keeps the token in the iOS keychain rather than in ordinary
settings, and an exported backup carries it encrypted: the ZIP holds
the URL and the token sealed under a key in your iCloud keychain, so
they open on your own devices and read as blank on anyone else's. Your
entity names go in as plain text, since they name sensors rather than
secrets.

## Setting it up in the app

1. Open **Settings**, then **Sensors**.
2. Turn **Enabled** on.
3. Paste your URL and your long-lived access token.
4. Tap **Connect**. The app checks the token, then loads your entities.
5. Pick the entity behind each reading.

| Slot | Entity | What it reads |
| --- | --- | --- |
| Heart rate | [`sensor`][sensor] | a number, in bpm |
| Oxygen | [`sensor`][sensor] | a number, in % |
| Sleep state | [`sensor`][sensor] | text: `awake`, `light_sleep`, `deep_sleep` |
| Charging | [`binary_sensor`][binary] | [on or off][binary], so time on the base doesn't read as the sensor dropping out |
| Battery % | [`sensor`][sensor] | a number, 0 to 100 |

[sensor]: https://www.home-assistant.io/integrations/sensor/
[binary]: https://www.home-assistant.io/integrations/binary_sensor/

Fill in only the slots you have a sensor for.

Sensor settings live on the family record, so a partner who joined your
iCloud share picks up the same URL, token and entity choices without
typing any of it again.

## Crib camera

Below the sock's slots, the **Crib** section under Sensors takes three
more:

| Slot | Entity | What it reads |
| --- | --- | --- |
| In crib | [`binary_sensor`][binary] | on while your baby is in the crib |
| Room temperature | [`sensor`][sensor] | a number, in °F or °C |
| Camera | [`camera`][camera] | a still from the crib camera |

[camera]: https://www.home-assistant.io/integrations/camera/

Many baby monitors expose an in-bed or in-crib sensor and a room
temperature alongside the camera itself. Any `binary_sensor` that is on
while your baby is in the crib will do, including one you build
yourself in Home Assistant.

Once you pick a camera, a still from it shows under the picker so you
can check it's the right one.

### On Home

Turn on **Show on Home** and, while the in-crib sensor is on, the
profile photo at the top of Home becomes the crib camera, refreshed
every ten seconds while the app is open. Tap it to see it full screen.
The room temperature sits in its corner, blue when the room is too cold
and red when it's too warm. **Too warm at** and **Too cold at** set
where those start, 73°F and 68°F unless you change them. When your baby
leaves the crib, Home goes back to the photo.

### The Crib camera widget

Add the **Crib camera** widget to your Home Screen. While your baby is
in the crib it shows the camera with the room temperature and how long
they have been asleep or awake. Out of the crib it shows today's totals
instead. The widget asks Home Assistant for a fresh frame about every
15 minutes, which is as often as iOS allows, and right away when you
tap its refresh button.

### Kept on each phone

Unlike the sock's slots, the crib settings stay on the phone you set
them on, and so does **Show on Home**, so each parent chooses whether
the camera takes over their Home screen. A partner picks the same
entities on their own phone. An exported backup carries them, so
restoring it on a new phone brings them back.

## Automatic nap creation

Pick a sleep sensor and an **Automatic nap creation** section appears
under Sensors. Switch it on and the app pulls the sensor's history and
keeps it up to date:

* Each stretch of sleep becomes a nap on the Home timeline, with its
  light and deep time.
* The naps count toward the day's sleep total, and night sleep toward
  the night's. Set the wake time and bedtime on the child's profile.
* A nap you log or end by hand stays exactly as you left it. The
  sensor pass won't move it or stretch it back out.
* Logging a bottle, a breast feed or a diaper ends the nap that's
  running, so a feed at 3am closes the night stretch for you.

**Reload sleep history** under Sensors rebuilds the last two weeks from
Home Assistant, which is the fix if a day looks wrong after the sensor
was offline.

## Alerts

Under **Settings**, then **Notifications**, the Sleep section can ping
you when the sensor reports your baby falling asleep, going into deep
sleep, coming back to light sleep, or waking up.

Nap prediction learns your baby's rhythm from the naps on record and
can warn you a set number of minutes before the next predicted sleep or
wake.

## If something isn't working

**"Home Assistant rejected the token (401)."** Long-lived tokens stop
working if they're deleted in Home Assistant, if the account's password
changes, or if Home Assistant is restored from a backup older than the
token. The expiry date shown in Home Assistant is not the problem.
Create a fresh token and paste it in.

**"Home Assistant is reachable and the token works, but it returned no
sensors."** The connection is fine and the device isn't in Home
Assistant. Check the integration for your sock is set up and
that its entities aren't disabled.

**The crib camera widget says to set up a camera.** It needs a camera
picked under Settings, then Sensors, then Crib, on this phone. Tap the
widget to go straight there, then open the app once so the widget
picks up the choice.

**The camera never replaces the photo on Home.** Check **Show on Home**
is on, and that the in-crib sensor reads on in Home Assistant while
your baby is in the crib.

**It works at home and not out.** Open the same URL in Safari on your
phone with wifi off. A local address won't load, by design, and that is
the thing to swap for a public one. If a public address doesn't load
either, fix it in Home Assistant before coming back to the app.

**Readings go blank or stale.** A sock on its base reports nothing
useful, and the app drops a zero heart rate rather than showing it.
Values come back when the sock is back on the baby.

Anything else, email
[zoey-baby-support@gxlabs.co](mailto:zoey-baby-support@gxlabs.co).

{% include app-cta.html app="zoey-baby" %}
