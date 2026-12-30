# Internal link of the ISDT N8

Between NxHost and NxSlave, on pin 2 of the 7-pin connectors. Worked out from captures of the live link and from static analysis of
the charger firmware. Rows marked † come only from the analysis and have not been seen on the wire.

## Framing

One wire, half duplex, 115200 8N1, about 41 frames per second.

```
AA | direction | length | payload (length bytes) | checksum
```

- direction: `23` host → slave, `32` slave → host
- checksum: sum of everything from the direction byte to the end of the payload, modulo 256
- `AA` inside a frame is sent twice; a single `AA` always starts a frame

All multi-byte values are little-endian.

## D4: request, host → slave (8 bytes)

| Offset | Meaning |
|:-:|---|
| 0 | `D4` |
| 1 | slot 0–7, only selects which slot answers |
| 2–3 | power limit, mW |
| 4 | mode: 0 charge, 1 discharge †, 2 cycle †, 3 analyze †, 4 activate †, 5 calibration † |
| 5 | chemistry: 0 auto, 1 LiHV, 2 Li-Ion, 3 LiFePO4, 5 NiZn, 7 Eneloop, 8 NiCd, 9 NiMH |
| 6–7 | current, mA |

Mode, chemistry and current apply to **all eight slots**. There is no stop command.

> [!CAUTION]
> Do not transmit D4 yourself. The slave does not validate the values, it writes every change to its flash, and the host is
> talking on the same wire.

## D5: slot status, slave → host (39 bytes)

| Offset | Meaning |
|:-:|---|
| 0, 1 | `D5`, slot 0–7 |
| 2 | state, see below |
| 3 | chemistry |
| 4 | 1 = cell present, 4 = empty |
| 5, 6 | temperatures, °C |
| 7 | progress in %; in state 4 the end reason instead |
| 8–9 | voltage, mV |
| 10–11, 12–13 | current, mA (sent twice) |
| 14–15 | resistance, mΩ |
| 16–17 | power, mW |
| 18–19, 20–21 | assigned and requested power, mW † |
| 22–23 | energy, mWh; the charger wrongly adds the mAh, so subtract them |
| 24–27 | capacity, mAh, signed; negative while discharging † |
| 28–31 | time, s |
| 32–38 | calibration flags and unknown fields † |

**States:** 0 idle, 3 charging, 4 charged, 5 discharging †, 6 discharged †, `0B`/`0C` analyzing / done †, `0D`/`0E` cycling / done †,
`0F`/`10` activating / done †

**End reasons:** 1 voltage, 2 −ΔV, 3 temperature, 4 capacity limit, 5 stagnation, 8 bad cell

The mAh counter is reset at the start of every phase †. In *analyze* mode, the final value is therefore the recharge and not the
capacity. The real capacity is the most negative value reached during the discharge.
