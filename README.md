# ISDT N8 Wi-Fi mod: ESP32 + ESPHome + Home Assistant

The [ISDT N8](https://www.isdt.co/) is a nice 8-slot AA/AAA charger with a tiny display and no wireless connection.
This mod puts a small ESP32 board **inside** the charger. It listens to the link between the two internal boards and
publishes all 8 slots to Home Assistant: state, progress, voltage, current, capacity, resistance and temperature.

![ISDT N8 opened, with the ESP32 in red heat-shrink next to the USB-C port](images/installed.jpg)

- **Nothing sticks out.** The charger keeps its single USB-C port and fast charging. The ESP is powered from the inside.
- **No extra converter.** The charger already has a 3.9 V rail that can power the ESP.
- **Three wires and one resistor.** They go into an unused connector. Nothing on the charger's boards is cut or soldered.
- **Listen only.** The ESP never transmits, so it cannot change how your batteries are charged.
- **Tells good cells from bad ones**, based on the capacity measured in the charger's *analyze* mode.

| Charging | Analyzing |
|---|---|
| ![Dashboard card while charging](images/card-charging.png) | ![Dashboard card after an analysis](images/card-analyze.png) |

<sub>The dashboard card that comes with this mod, shown with sample data.</sub>

> [!WARNING]
> You do this at your own risk. The charger handles lithium cells and there is up to 12 V on the connector you will be
> working with. Unplug it and take all batteries out before you open it.

## Contents

- [Is this your charger?](#is-this-your-charger)
- [What you need](#what-you-need)
- [Opening the charger](#opening-the-charger)
- [Inside the charger](#inside-the-charger)
- [Pinout](#pinout)
- [Wiring](#wiring)
- [Firmware](#firmware)
- [Dashboard card](#dashboard-card)
- [Is my battery still good?](#is-my-battery-still-good)
- [What we tested](#what-we-tested)
- [What went wrong along the way](#what-went-wrong-along-the-way)
- [Can it be controlled as well?](#can-it-be-controlled-as-well)

## Is this your charger?

![ISDT N8 battery charger, closed, front view](images/isdt-n8.jpg)

<sub>Product image: ISDT. It is not covered by the MIT license of this repository.</sub>

ISDT N8, eight AA/AAA slots in a row, color display on one end, one USB-C port, about 189 × 79 × 28 mm. More pictures are on the
[manufacturer's product page](https://isdtshop.com/en-au/products/isdt-n8) or in the
[lygte-info review](https://lygte-info.dk/review/Review%20Charger%20ISDT%20N8%20UK.html).

## What you need

| Part | Note |
|---|---|
| ISDT N8 | ours has boards **NxHost V1.0.0.6** and **NxSlave V1.0.0.4**, charger firmware 2.2.0.4 |
| LOLIN / Wemos **S2 mini** (ESP32-S2) | fits under the cover, above the NxHost board |
| **6.8 kΩ** resistor | in series with the data wire |
| three thin wires with female DuPont contacts | **without the plastic housings**, they do not fit into the connector |
| screwdriver, hair dryer, thin pry tool for phone displays | to [open the case](#opening-the-charger) |
| heat-shrink tubing | insulates each contact instead of the housing, and wraps the ESP |
| multimeter | check the voltages before you connect anything |

Other revisions may be wired differently. **Always measure first.**

## Opening the charger

Some of the screws are hidden, so do not force the case open after removing the ones you can see.

1. Unplug the charger and take all batteries out.
2. Remove the **8 screws on the bottom**.
3. Heat the plastic trim strip on the side with a hair dryer. It is glued on and needs **quite a lot of heat** before it lets go.
4. Lift the strip with a thin pry tool, the kind used for phone displays, and peel it off. If it resists, heat it some more.
5. Under it are **2 more screws**. Do the same on the other side, there are 2 on each side.
6. With all 12 screws out, open the case.

## Inside the charger

There are two boards. **NxHost** has the USB-C input, the display and the touch control. **NxSlave** does the charging. A 7-wire
cable connects them. NxSlave has a second, **unused** 7-pin connector right next to the one in use, with the same signals on it.
That is where the ESP connects.

| NxSlave, both 7-pin connectors in the middle | NxHost, cable side |
|---|---|
| ![NxSlave board](images/nxslave.jpg) | ![NxHost board, cable side](images/nxhost-back.jpg) |

<details>
<summary>NxHost, component side</summary>

![NxHost board, component side](images/nxhost-front.jpg)

</details>

## Pinout

Turn the board so that the **orange wire is on the right** and count the pins **from the right**.

![Pinout of the unused 7-pin connector](images/pinout.jpg)

| Pin | What is on it | Connect to |
|:-:|---|---|
| 1 | a signal, about 240 Ω source (orange wire) | leave open |
| **2** | **data**, 115200 8N1, both directions on one wire | **6.8 kΩ → GPIO5** |
| **3** | **3.9 V supply** | **VBUS** |
| **4** | **ground** | **GND** |
| 5 | ground | leave open |
| 6, 7 | charger input, 5 V or **up to 12 V** with fast charging | **do not touch** |

Pin 3 measured 3.940 V with no load and 3.908 V with a 100 Ω load. That is about 0.8 Ω of source resistance, so it is a real
supply and not a signal.

> [!CAUTION]
> Pin 3 goes to **VBUS**, not to 3V3. The ESP32-S2 is rated for 3.6 V at most. The regulator on the S2 mini takes care of the rest.

## Wiring

![Wiring diagram: S2 mini to the unused connector](images/wiring.jpg)

1. Unplug the charger, take all batteries out and [open it](#opening-the-charger).
2. **Flash the ESP first**, over its own USB port. See [Firmware](#firmware).
3. Solder the wires to the S2 mini: `VBUS`, `GND`, and `5` through the resistor.
4. Pull the plastic housings off the DuPont contacts and put **heat-shrink tubing on each contact** instead. With the housings on, they
   do not fit side by side into the connector. No bare metal may stay exposed, the neighbouring pins are close.
5. Push the contacts onto pins 3, 4 and 2 of the unused connector.
6. With a multimeter, check that pins 2–3 and 3–4 are not shorted. Pins 4 and 5 are both ground, so those do beep.
7. Power the charger and check that data arrives **before** you wrap the ESP in heat-shrink tubing.
8. Place the ESP so that its antenna is not covered by metal or wires, and close the case.

> [!IMPORTANT]
> Do not connect USB to the S2 mini while it is powered from the charger. Use OTA updates once it is installed.

![S2 mini wired up, before heat-shrink](images/s2-mini-wired.jpg)

In our build the data wire is brown, 3.9 V is red and ground is black. The resistor is inside the red sleeve on top of the S2 mini.

## Firmware

The firmware is an [ESPHome](https://esphome.io/) configuration with a small custom component that decodes the internal link.

```bash
git clone https://github.com/falsecz/isdt-n8-esp32-esphome
cd isdt-n8-esp32-esphome/esphome
cp secrets.example.yaml secrets.yaml      # Wi-Fi and keys
uvx esphome@2026.9.0 run isdt-n8.yaml     # first time over USB, later over Wi-Fi
```

Home Assistant discovers the device on its own and asks for the `n8_api_key` from your `secrets.yaml`.
There is also a web page on the device at `http://isdt-n8.local`.

If your Wi-Fi is not reachable, the ESP starts its own network, `ISDT N8 fallback`, with a page to set up a new one.

<details>
<summary>Entities</summary>

| For each of the 8 slots | For the charger |
|---|---|
| state, chemistry, verdict | mode, selected chemistry, selected current |
| voltage, current, progress, time | link status, frames received, bad frames, error rate |
| capacity, measured capacity, health | Wi-Fi signal, uptime |
| resistance, temperature | restart button |
| rated capacity (you set it) | |

</details>

Two settings in the YAML matter. Do not change them without a reason:

```yaml
wifi:
  output_power: 8.5dB   # at 19.5 dBm the supply dipped and the ESP browned out
uart:
  rx_pin:
    number: GPIO5
    mode:
      input: true
      pullup: false     # with the pull-up 4-13 % of the bytes were bad
```

## Dashboard card

`home-assistant/n8-card.js` is a card without any dependencies. While charging it shows the progress of each slot. In *analyze* and
*cycle* mode it shows how much capacity is left, with lines at 80 and 60 %. Tap a battery for the details.

1. Copy `n8-card.js` to `/config/www/` in Home Assistant.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/n8-card.js` as a *JavaScript module*. The menu item is only visible
   with advanced mode turned on in your user profile.
3. Add the card. It looks best in a view of the type *Panel (single card)*:

```yaml
type: custom:n8-card
# prefix: isdt_n8   # change it if your entities start with something else
```

To try it without Home Assistant, run `python3 -m http.server` in `home-assistant/` and open `http://localhost:8000/preview.html`.

## Is my battery still good?

1. Set the *rated capacity* of the slot to what is printed on the battery. The default is 2000 mAh.
2. Start the **analyze** mode on the charger. It charges, discharges and recharges the cell, which takes several hours.
3. Read the verdict **before you take the battery out**.

| Verdict | When |
|---|---|
| good | at least 80 % of the rated capacity |
| weak | 60–79 % |
| discard | below 60 %, or the charger itself rejected the cell |
| suspect | capacity not measured yet, but charging was stopped by temperature |

A normal charge cannot tell you the capacity, because a nearly full battery takes only a little.

**Ignore the resistance.** The charger reported 380 to 790 mΩ for every cell we tried, while a new AA cell has tens of mΩ. It is
published as a sensor, but the verdict does not use it.

## What we tested

| Test | Result |
|---|---|
| 3.9 V rail, no load / 100 Ω | 3.940 V / 3.908 V |
| ESP running from the charger on a 5 V adapter, no batteries | 28 minutes without a restart |
| Web page under load | 366 requests, 0 errors |
| Data link, pull-up off | 2266 frames in 54 s, 0 bad |
| Installed, wrapped, one NiMH cell in slot 1 | 16,378 frames in 6.5 minutes, 0 bad, no supply dips |
| Wi-Fi signal | about −36 dBm on the bench, about −64 dBm wrapped inside the charger |
| OTA updates from inside the charger | work |

**Not verified yet:**

- a long run on a 12 V fast charger
- all 8 slots charging at once
- the health verdict on a real *analyze* run; so far it is only covered by `tests/decoder_test.cpp`
- the English firmware and card in this repository on real hardware. The charger in the photos runs the same decoder logic and the
  same card with Czech names. The English firmware compiles and passes the tests, which include a capture from the real link.
  The English card was checked with sample data only.

```bash
g++ -std=c++17 -Wall tests/decoder_test.cpp -o tests/decoder_test && tests/decoder_test tests/capture.txt
```

## What went wrong along the way

- **Pin 1 looks like a supply, but it is not.** It reads 3.28 V with no load, but only 2.65 V with 1 kΩ. Pin 3 is the right one.
- **Brownouts.** At full Wi-Fi power 5 of 11 starts ended in a supply dip. At 8.5 dBm there have been none.
- **A constant trickle of bad frames.** It looked like a loose contact, but it was the ESP's internal pull-up.
- **A separate step-down converter is not needed.** Pins 6 and 7 switch between 5 V and 12 V, so a converter would have to handle
  both, and it would add heat inside a closed case.

This is what the first test looked like, with an M5Stack Atom listening on pin 2:

<img src="images/bench-test.jpg" alt="First test with jumper wires in the unused connector" width="320">

## Can it be controlled as well?

Not with this mod, and please do not try it by transmitting on pin 2. Mode, chemistry and current apply to all slots at once, and
the charging board **does not check them**. A wrong chemistry on the wrong cell is a fire hazard. The charger's own controller also
keeps talking on the same wire.

Over USB you can only read the slots, for example with [isdttool](https://github.com/pallemannen/isdttool). The safest idea
we have is to imitate the touch control, so that the charger keeps all its own checks. We have not built that.

The protocol is described in [PROTOCOL.md](PROTOCOL.md).

---

[MIT license](LICENSE), do whatever you like with it. This is a hobby project, not affiliated with or endorsed by ISDT.
