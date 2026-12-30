#pragma once
// Decoder for the internal host<->slave link of the ISDT N8 (115200 8N1, one shared wire).
// No ESPHome dependency, so it can be tested on a PC.
#include <cstddef>
#include <cstdint>

namespace n8link {

struct Slot {
  bool seen;
  uint8_t state, chemistry, cell, temp1, temp2, code;  // code: progress in %, or end reason when state == 4
  uint16_t mv, mohm;
  int16_t ma;
  int32_t mah, mwh;
  uint32_t time_s, received_ms;
  int32_t measured_mah;     // last full discharge that followed a charge (analyze, cycle); 0 = not measured
  int32_t discharging_mah;  // discharge in progress
  bool charged_before;
};

// The charger resets its mAh counter at the start of every phase: it counts up while charging and goes negative while
// discharging. Only a discharge that follows a charge tells the real capacity.
inline void track_capacity(Slot &s) {
  bool done = s.state == 0x0C || s.state == 0x0E;
  if (s.cell == 4 || !(done || s.state == 0x0B || s.state == 0x0D)) {
    s.measured_mah = s.discharging_mah = 0;
    s.charged_before = false;
    return;
  }
  if (s.mah < 0 && s.charged_before && -s.mah > s.discharging_mah) s.discharging_mah = -s.mah;
  if ((s.mah > 0 || done) && s.discharging_mah) {
    s.measured_mah = s.discharging_mah;
    s.discharging_mah = 0;
  }
  if (s.mah > 0) s.charged_before = true;
}

enum Verdict { EMPTY, NOT_MEASURED, MEASURING, SUSPECT, GOOD, WEAK, DISCARD };
// Resistance is not used: the N8 reported 380-790 mOhm for every cell we tried, so it does not tell good from bad.

inline int health(const Slot &s, float rated_mah) {
  return s.measured_mah && rated_mah > 0 ? (int) (100.0f * s.measured_mah / rated_mah + 0.5f) : -1;
}

inline Verdict verdict(const Slot &s, float rated_mah) {
  if (s.cell == 4) return EMPTY;
  if (s.state == 4 && s.code == 8) return DISCARD;  // the charger itself rejected the cell
  int h = health(s, rated_mah);
  if (h >= 0) return h >= 80 ? GOOD : h >= 60 ? WEAK : DISCARD;
  if (s.state == 0x0B || s.state == 0x0D) return MEASURING;
  if (s.state == 4 && s.code == 3) return SUSPECT;
  return NOT_MEASURED;
}

class Decoder {
 public:
  Slot slots[8]{};
  uint32_t bytes{0}, good_bytes{0}, frames{0}, bad_frames{0}, last_ms{0};
  bool has_settings{false};
  uint8_t mode{0}, chemistry{0};
  uint16_t current_ma{0};

  void feed(uint8_t b, uint32_t ms) {
    bytes++;
    raw_++;
    // A frame is always followed directly by the next AA. Anything else means the next frame lost its start.
    if (after_frame_) {
      after_frame_ = false;
      if (b != 0xAA) bad_frames++;
    }
    if (b == 0xAA && !esc_) { esc_ = true; return; }
    if (esc_) {
      esc_ = false;
      if (b != 0xAA) {  // a single AA starts a frame, a doubled one is data
        if (len_ > 0) bad_frames++;
        len_ = 0;
        raw_ = 2;
      }
    }
    if (len_ == 0 && b != 0x23 && b != 0x32) len_ = -1;
    if (len_ < 0) return;
    if (len_ >= (int) sizeof(buf_)) { len_ = -1; bad_frames++; return; }
    buf_[len_++] = b;
    if (len_ >= 2 && len_ == buf_[1] + 3) {
      uint8_t sum = 0;
      for (int i = 0; i < len_ - 1; i++) sum += buf_[i];
      if (sum == buf_[len_ - 1] && buf_[1] >= 2) {
        frames++; good_bytes += raw_; after_frame_ = true; last_ms = ms;
        frame_(buf_ + 2, buf_[1], ms);
      } else {
        bad_frames++;
      }
      len_ = -1;
    }
  }

 protected:
  uint8_t buf_[72];
  int len_{-1};
  bool esc_{false}, after_frame_{false};
  uint32_t raw_{0};
  static uint16_t u16_(const uint8_t *p) { return p[0] | p[1] << 8; }
  static uint32_t u32_(const uint8_t *p) { return u16_(p) | (uint32_t) u16_(p + 2) << 16; }

  void frame_(const uint8_t *p, int n, uint32_t ms) {
    if (p[0] == 0xD4 && n == 8) {
      mode = p[4]; chemistry = p[5]; current_ma = u16_(p + 6); has_settings = true;
    } else if (p[0] == 0xD5 && n == 39 && p[1] < 8) {
      Slot &s = slots[p[1]];
      s.seen = true; s.state = p[2]; s.chemistry = p[3]; s.cell = p[4]; s.temp1 = p[5]; s.temp2 = p[6]; s.code = p[7];
      s.mv = u16_(p + 8); s.ma = (int16_t) u16_(p + 10); s.mohm = u16_(p + 14);
      s.mah = (int32_t) u32_(p + 24);
      s.mwh = (int32_t) u16_(p + 22) - s.mah;  // charger bug: it adds the mAh to the mWh counter
      s.time_s = u32_(p + 28); s.received_ms = ms;
      track_capacity(s);
    }
  }
};

}  // namespace n8link
